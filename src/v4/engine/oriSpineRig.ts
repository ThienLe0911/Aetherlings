import * as THREE from 'three';
import type { V4ExplorationState, V4FormId } from '../domain/explorationTypes';
import { FELINE_MANIFEST, type FelinePartKey, type FelinePartSpec } from './felineManifest';
import { DynamicBladeRibbon, damp } from './spineRigUtils';

/**
 * Lightweight Live2D painted sprite part bound to FelineManifest (`public/assets/v5/spine/*.png`).
 */
class FelineSpritePart {
  public readonly pivot = new THREE.Group();
  public readonly mesh: THREE.Mesh;
  public readonly geometry: THREE.PlaneGeometry;
  public readonly material: THREE.MeshBasicMaterial;
  public readonly spec: FelinePartSpec;
  public readonly worldW: number;
  public readonly worldH: number;
  private readonly basePositions: Float32Array;

  constructor(
    spec: FelinePartSpec,
    texture: THREE.Texture,
    pxToWorld: number,
    renderOrder: number,
    segX = 2,
    segY = 2,
    baseTint = 0xffffff
  ) {
    this.spec = spec;
    this.worldW = spec.width * pxToWorld;
    this.worldH = spec.height * pxToWorld;
    this.geometry = new THREE.PlaneGeometry(this.worldW, this.worldH, segX, segY);
    this.geometry.translate((0.5 - spec.pivotU) * this.worldW, (0.5 - spec.pivotV) * this.worldH, 0);
    const pos = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.basePositions = new Float32Array(pos.array);

    this.material = new THREE.MeshBasicMaterial({
      map: texture,
      color: baseTint,
      transparent: true,
      alphaTest: 0.012,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.renderOrder = renderOrder;
    this.pivot.add(this.mesh);
  }

  public attachTo(parentSpec: FelinePartSpec, pxToWorld: number, zOffset = 0): void {
    this.pivot.position.set(
      (this.spec.pivotSrcX - parentSpec.pivotSrcX) * pxToWorld,
      (parentSpec.pivotSrcY - this.spec.pivotSrcY) * pxToWorld,
      zOffset
    );
  }

  /** Silky Live2D ribbon wave deformation for flowing fur tail tips & azure spirit scarf. */
  public applyHorizontalWave(ampY: number, freq: number, phase: number, bendY = 0): void {
    const attr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const invW = 1 / Math.max(0.001, this.worldW);
    for (let i = 0; i < arr.length; i += 3) {
      const bx = this.basePositions[i];
      const by = this.basePositions[i + 1];
      const t = Math.max(0, Math.min(1.15, -bx * invW));
      const flex = t * t;
      arr[i + 1] = by + Math.sin(phase - t * freq) * ampY * flex + bendY * flex;
    }
    attr.needsUpdate = true;
  }

  public setTintAndOpacity(hex: number, opacity = 1): void {
    this.material.color.setHex(hex);
    this.material.opacity = opacity;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

interface Limb3Rig {
  upper: FelineSpritePart;
  mid: FelineSpritePart;
  paw: FelineSpritePart;
  restAngle: number;
}

interface FelineFormRig {
  group: THREE.Group;
  rump: FelineSpritePart;
  waist: FelineSpritePart;
  chest: FelineSpritePart;
  neck: FelineSpritePart;
  head: FelineSpritePart;
  earL: FelineSpritePart;
  earR: FelineSpritePart;
  eyeBlink: FelineSpritePart;
  eyeFierce: FelineSpritePart;
  scarfTail?: FelineSpritePart;
  frontL: Limb3Rig;
  frontR: Limb3Rig;
  hindL: Limb3Rig;
  hindR: Limb3Rig;
  tails: [FelineSpritePart, FelineSpritePart, FelineSpritePart, FelineSpritePart];
  tailHiltAnchor: THREE.Object3D;
  tailTipAnchor: THREE.Object3D;
  baseRumpY: number;
  farParts: Set<FelineSpritePart>;
  parts: FelineSpritePart[];
  glowHex: number;
}

function loadFelineTextures(loader: THREE.TextureLoader, baseUrl: string): Record<FelinePartKey, THREE.Texture> {
  const out = {} as Record<FelinePartKey, THREE.Texture>;
  for (const key of Object.keys(FELINE_MANIFEST) as FelinePartKey[]) {
    const t = loader.load(`${baseUrl}assets/v5/spine/${key}.png`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    out[key] = t;
  }
  return out;
}

function calcRestAngle(spec: FelinePartSpec): number {
  return Math.atan2(spec.childDxPx ?? 0, Math.max(1, spec.childDyPx ?? 72));
}

interface LegPose {
  upper: number;
  mid: number;
  paw: number;
}

/**
 * 4-beat feline lateral-sequence walk (BL=0, FL=0.25, BR=0.50, FR=0.75):
 *  - Stance [0..0.62]: smooth grounded paw sweep backward (zero sliding!)
 *  - Swing  [0.62..1]: delicate elbow/hock lift + graceful cat wrist/paw curl!
 */
function evalFelineWalk(phase: number, isFront: boolean, amp: number): LegPose {
  const twoPi = Math.PI * 2;
  const u = (((phase % twoPi) + twoPi) % twoPi) / twoPi;
  const stanceEnd = 0.62;
  const fwd = (isFront ? 0.34 : 0.28) * amp;
  const back = (isFront ? -0.32 : -0.36) * amp;

  if (u < stanceEnd) {
    const s = u / stanceEnd;
    const upper = fwd + (back - fwd) * s;
    const mid = Math.sin(s * Math.PI) * (isFront ? 0.08 : -0.09) * amp;
    const paw = -upper * 0.42;
    return { upper, mid, paw };
  }
  const s = (u - stanceEnd) / (1 - stanceEnd);
  const ease = 0.5 - 0.5 * Math.cos(s * Math.PI);
  const upper = back + (fwd - back) * ease;
  const lift = Math.sin(s * Math.PI);
  // Front leg reaches gracefully with forearm forward & paw curled inward like a cat!
  const mid = (isFront ? 0.36 : -0.44) * lift * amp;
  const paw = (isFront ? -0.58 : -0.48) * lift * amp;
  return { upper, mid, paw };
}

/**
 * Supple feline rotary gallop with elastic lumbar spine wave:
 *  - Stance [0..0.46]: long elastic drive pushing smoothly against the moss
 *  - Swing  [0.46..1]: dramatic tucked reach + trailing paw curl!
 */
function evalFelineGallop(phase: number, isFront: boolean, amp: number): LegPose {
  const twoPi = Math.PI * 2;
  const u = (((phase % twoPi) + twoPi) % twoPi) / twoPi;
  const stanceEnd = 0.46;
  const fwd = (isFront ? 0.58 : 0.48) * amp;
  const back = (isFront ? -0.52 : -0.62) * amp;

  if (u < stanceEnd) {
    const s = u / stanceEnd;
    const upper = fwd + (back - fwd) * s;
    const mid = Math.sin(s * Math.PI) * (isFront ? 0.14 : -0.14) * amp;
    const paw = -upper * 0.45;
    return { upper, mid, paw };
  }
  const s = (u - stanceEnd) / (1 - stanceEnd);
  const ease = 0.5 - 0.5 * Math.cos(s * Math.PI);
  const upper = back + (fwd - back) * ease;
  const lift = Math.sin(s * Math.PI);
  const mid = (isFront ? 0.58 : -0.74) * lift * amp;
  const paw = (isFront ? -0.76 : -0.62) * lift * amp;
  return { upper, mid, paw };
}

function blendPose(a: LegPose, b: LegPose, t: number): LegPose {
  return {
    upper: a.upper + (b.upper - a.upper) * t,
    mid: a.mid + (b.mid - a.mid) * t,
    paw: a.paw + (b.paw - a.paw) * t
  };
}

/**
 * V5.0 True Quadrupedal Feline Live2D Rig (22–23 parts per form × 3 forms = 76 parts!):
 *  - 3-segment flexible spine: rump -> waist -> chest -> neck -> head
 *  - 3-segment feline legs: uarm -> farm -> paw, thigh -> shin -> hpaw
 *  - 4-segment lush fluffy tail + DynamicBladeRibbon trail during Tail-Whip attacks
 *  - Periodic calm eye blink + glowing fierce eye overlay during attacks/skill1
 *  - Smooth 4-beat feline cat walk (prowl) <-> supple rotary gallop (run)!
 */
export class OriSpineRig {
  public readonly root = new THREE.Group();
  public readonly ribbonMain: DynamicBladeRibbon;
  public readonly ribbonOff: DynamicBladeRibbon;

  private readonly texMap: Record<FelinePartKey, THREE.Texture>;
  private readonly rigs: Record<V4FormId, FelineFormRig>;
  private readonly wispMesh: THREE.Mesh;
  private readonly jumpRing: THREE.Mesh;
  private jumpRingAge = 99;

  private lastForm: V4FormId = 'moonlit';
  private lastX = 0;
  private wasDoubleJump = false;

  // Damped continuous kinematics (deltas around each fox's exact painted rest pose!)
  private bodyYOff = 0;
  private rumpRot = 0;
  private waistRot = 0;
  private chestRot = 0;
  private neckRot = 0;
  private headRot = 0;
  private earLag = 0;
  private fL: LegPose = { upper: 0, mid: 0, paw: 0 };
  private fR: LegPose = { upper: 0, mid: 0, paw: 0 };
  private hL: LegPose = { upper: 0, mid: 0, paw: 0 };
  private hR: LegPose = { upper: 0, mid: 0, paw: 0 };
  private tRots = [0, 0, 0, 0];
  private tailStretch = 1;
  private breathPhase = 0;
  private blinkTimer = 2.6;

  constructor(loader: THREE.TextureLoader, baseUrl: string, wispTex: THREE.Texture) {
    this.texMap = loadFelineTextures(loader, baseUrl);

    this.rigs = {
      moonlit: this.buildForm('a', 0.0044, 588, 0x67e8f9, false),
      fox: this.buildForm('b', 0.0044, 588, 0x38bdf8, true),
      knight: this.buildForm('c', 0.0044, 594, 0x34d399, false)
    };

    // Luminous Ori Companion Wisp floating softly near Moonlit Spirit Fox shoulder
    this.wispMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.68),
      new THREE.MeshBasicMaterial({
        map: wispTex,
        color: 0xfef3c7,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.wispMesh.renderOrder = 28;

    // 3D expanding air-kick ring for natural double jump
    const ringGeo = new THREE.RingGeometry(0.32, 0.5, 32);
    ringGeo.rotateX(Math.PI * 0.44);
    this.jumpRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color: 0x9ef7ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    this.jumpRing.renderOrder = 20;
    this.jumpRing.visible = false;

    this.root.add(this.rigs.moonlit.group, this.rigs.fox.group, this.rigs.knight.group, this.wispMesh);
    this.rigs.moonlit.group.visible = true;
    this.rigs.fox.group.visible = false;
    this.rigs.knight.group.visible = false;

    this.ribbonMain = new DynamicBladeRibbon(16, 0x67e8f9);
    this.ribbonOff = new DynamicBladeRibbon(12, 0x6ee7b7);
  }

  public getJumpRingMesh(): THREE.Mesh {
    return this.jumpRing;
  }

  private mk(key: FelinePartKey, px: number, order: number, sx = 2, sy = 2, tint = 0xffffff): FelineSpritePart {
    return new FelineSpritePart(FELINE_MANIFEST[key], this.texMap[key], px, order, sx, sy, tint);
  }

  private buildLimb3(
    prefix: 'a' | 'b' | 'c',
    kind: 'front' | 'hind',
    side: 'l' | 'r',
    parentSpec: FelinePartSpec,
    px: number,
    order: number,
    zOff: number,
    tint: number
  ): Limb3Rig {
    const kUpper = `${prefix}_${kind === 'front' ? 'uarm' : 'thigh'}_${side}` as FelinePartKey;
    const kMid = `${prefix}_${kind === 'front' ? 'farm' : 'shin'}_${side}` as FelinePartKey;
    const kPaw = `${prefix}_${kind === 'front' ? 'paw' : 'hpaw'}_${side}` as FelinePartKey;
    const upper = this.mk(kUpper, px, order, 2, 2, tint);
    const mid = this.mk(kMid, px, order, 2, 2, tint);
    const paw = this.mk(kPaw, px, order, 2, 2, tint);

    upper.attachTo(parentSpec, px, zOff);
    mid.attachTo(upper.spec, px, 0.004);
    paw.attachTo(mid.spec, px, 0.004);
    upper.pivot.add(mid.pivot);
    mid.pivot.add(paw.pivot);

    return { upper, mid, paw, restAngle: calcRestAngle(upper.spec) };
  }

  private buildForm(
    p: 'a' | 'b' | 'c',
    px: number,
    footY: number,
    glowHex: number,
    hasScarf: boolean
  ): FelineFormRig {
    const group = new THREE.Group();
    const farTint = p === 'c' ? 0xcfdcd0 : 0xd0e2f0;

    // 3-segment flexible spine (rump -> waist -> chest)
    const rump = this.mk(`${p}_rump` as FelinePartKey, px, 14, 2, 2);
    const waist = this.mk(`${p}_waist` as FelinePartKey, px, 15, 2, 2);
    const chest = this.mk(`${p}_chest` as FelinePartKey, px, 16, 2, 2);
    const neck = this.mk(`${p}_neck` as FelinePartKey, px, 17, 2, 2);
    const head = this.mk(`${p}_head` as FelinePartKey, px, 19, 2, 2);
    const earR = this.mk(`${p}_ear_r` as FelinePartKey, px, 18, 3, 2, farTint);
    const earL = this.mk(`${p}_ear_l` as FelinePartKey, px, 20, 3, 2);
    const eyeBlink = this.mk(`${p}_eye_blink` as FelinePartKey, px, 22, 1, 1);
    const eyeFierce = this.mk(`${p}_eye_fierce` as FelinePartKey, px, 22, 1, 1);

    const baseRumpY = (footY - rump.spec.pivotSrcY) * px;
    rump.pivot.position.set(0, baseRumpY, 0);
    waist.attachTo(rump.spec, px, 0.008);
    chest.attachTo(waist.spec, px, 0.008);
    neck.attachTo(chest.spec, px, 0.01);
    head.attachTo(neck.spec, px, 0.018);
    earR.attachTo(head.spec, px, -0.008);
    earL.attachTo(head.spec, px, 0.008);
    eyeBlink.attachTo(head.spec, px, 0.018);
    eyeFierce.attachTo(head.spec, px, 0.02);
    eyeBlink.mesh.visible = false;
    eyeFierce.mesh.visible = false;

    head.pivot.add(earR.pivot, earL.pivot, eyeBlink.pivot, eyeFierce.pivot);
    neck.pivot.add(head.pivot);
    chest.pivot.add(neck.pivot);
    waist.pivot.add(chest.pivot);
    rump.pivot.add(waist.pivot);

    // Optional azure spirit scarf floating behind Frost Fox neck
    let scarfTail: FelineSpritePart | undefined;
    if (hasScarf) {
      scarfTail = this.mk('b_scarf_tail', px, 11, 8, 2);
      scarfTail.attachTo(neck.spec, px, -0.035);
      neck.pivot.add(scarfTail.pivot);
    }

    // 3-segment feline legs attached directly to rump (hind) and chest (front)!
    const hindR = this.buildLimb3(p, 'hind', 'r', rump.spec, px, 11, -0.035, farTint);
    const hindL = this.buildLimb3(p, 'hind', 'l', rump.spec, px, 20, 0.045, 0xffffff);
    const frontR = this.buildLimb3(p, 'front', 'r', chest.spec, px, 12, -0.032, farTint);
    const frontL = this.buildLimb3(p, 'front', 'l', chest.spec, px, 21, 0.048, 0xffffff);
    rump.pivot.add(hindR.upper.pivot, hindL.upper.pivot);
    chest.pivot.add(frontR.upper.pivot, frontL.upper.pivot);

    // 4-segment fluffy flowing tail attached directly to rump!
    const t1 = this.mk(`${p}_tail_1` as FelinePartKey, px, 10, 3, 2);
    const t2 = this.mk(`${p}_tail_2` as FelinePartKey, px, 10, 3, 2);
    const t3 = this.mk(`${p}_tail_3` as FelinePartKey, px, 10, 3, 2);
    const t4 = this.mk(`${p}_tail_4` as FelinePartKey, px, 10, 4, 2);
    t1.attachTo(rump.spec, px, -0.038);
    t2.attachTo(t1.spec, px, 0.002);
    t3.attachTo(t2.spec, px, 0.002);
    t4.attachTo(t3.spec, px, 0.002);
    t1.pivot.add(t2.pivot);
    t2.pivot.add(t3.pivot);
    t3.pivot.add(t4.pivot);
    rump.pivot.add(t1.pivot);

    const tailHiltAnchor = new THREE.Object3D();
    tailHiltAnchor.position.set(-t4.worldW * 0.15, 0, 0);
    const tailTipAnchor = new THREE.Object3D();
    tailTipAnchor.position.set(-t4.worldW * 0.95, 0, 0);
    t4.pivot.add(tailHiltAnchor, tailTipAnchor);

    group.add(rump.pivot);

    const parts: FelineSpritePart[] = [
      rump, waist, chest, neck, head, earL, earR, eyeBlink, eyeFierce,
      frontL.upper, frontL.mid, frontL.paw,
      frontR.upper, frontR.mid, frontR.paw,
      hindL.upper, hindL.mid, hindL.paw,
      hindR.upper, hindR.mid, hindR.paw,
      t1, t2, t3, t4
    ];
    if (scarfTail) parts.push(scarfTail);

    const farParts = new Set<FelineSpritePart>([
      earR,
      frontR.upper, frontR.mid, frontR.paw,
      hindR.upper, hindR.mid, hindR.paw
    ]);

    return {
      group,
      rump,
      waist,
      chest,
      neck,
      head,
      earL,
      earR,
      eyeBlink,
      eyeFierce,
      scarfTail,
      frontL,
      frontR,
      hindL,
      hindR,
      tails: [t1, t2, t3, t4],
      tailHiltAnchor,
      tailTipAnchor,
      baseRumpY,
      farParts,
      parts,
      glowHex
    };
  }

  public update(state: V4ExplorationState, dt: number): void {
    const h = state.hero;
    const t = state.time;
    this.breathPhase += dt * 2.2;

    if (h.form !== this.lastForm || Math.abs(h.x - this.lastX) > 3.5) {
      this.ribbonMain.reset();
      this.ribbonOff.reset();
      this.lastForm = h.form;
    }
    this.lastX = h.x;

    // Trigger natural expanding 3D air-kick ring on Double Jump!
    const isDouble = h.action === 'double_jump';
    if (isDouble && !this.wasDoubleJump) {
      this.jumpRingAge = 0;
      this.jumpRing.position.set(h.x, h.y + 0.16, 0.3);
      this.jumpRing.scale.setScalar(0.5);
      this.jumpRing.visible = true;
      (this.jumpRing.material as THREE.MeshBasicMaterial).color.setHex(this.rigs[h.form].glowHex);
    }
    this.wasDoubleJump = isDouble;

    if (this.jumpRingAge < 0.42) {
      this.jumpRingAge += dt;
      const u = this.jumpRingAge / 0.42;
      this.jumpRing.scale.setScalar(0.5 + u * 2.9);
      (this.jumpRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - u) * 0.9);
      this.jumpRing.visible = true;
    } else {
      this.jumpRing.visible = false;
    }

    this.root.position.set(h.x, h.y, 0.25);
    this.root.scale.x = h.facing;

    (['moonlit', 'fox', 'knight'] as V4FormId[]).forEach((fid) => {
      this.rigs[fid].group.visible = fid === h.form;
    });
    const r = this.rigs[h.form];
    const speedRatio = Math.min(1, Math.abs(h.vx) / 4.8);
    const isAtk = h.action === 'attack1' || h.action === 'attack2' || h.action === 'attack3' || h.action === 'skill1';
    const cyc = h.runCycle;

    // Default graceful cat-poised idle around exact painted rest silhouette!
    let tBodyY = Math.sin(this.breathPhase) * 0.014 - 0.025;
    let tRump = h.grounded ? h.groundSlope * 0.65 * h.facing : 0;
    let tWaist = Math.sin(this.breathPhase - 0.5) * 0.018;
    let tChest = Math.sin(this.breathPhase) * 0.024;
    let tNeck = -Math.sin(this.breathPhase) * 0.018;
    let tHead = Math.sin(this.breathPhase * 0.85) * 0.028;
    let tFL: LegPose = { upper: 0.0, mid: 0.0, paw: 0.0 };
    let tFR: LegPose = { upper: 0.0, mid: 0.0, paw: 0.0 };
    let tHL: LegPose = { upper: 0.0, mid: 0.0, paw: 0.0 };
    let tHR: LegPose = { upper: 0.0, mid: 0.0, paw: 0.0 };
    let tTails = [
      Math.sin(t * 1.9) * 0.08,
      Math.sin(t * 1.9 - 0.65) * 0.13,
      Math.sin(t * 1.9 - 1.3) * 0.18,
      Math.sin(t * 1.9 - 1.95) * 0.22
    ];
    let tTailStretch = 1.0;
    let emitRibbon = false;

    // --- True Feline Movement: smooth blend 4-beat cat walk (prowl) <-> rotary gallop (run)! ---
    if (!isAtk && h.grounded && (h.action === 'prowl' || h.action === 'run')) {
      const gb = h.gaitBlend;
      const amp = Math.max(0.35, speedRatio);
      const bob = Math.sin(cyc * 2) * (0.024 + gb * 0.036) * amp - 0.03;
      tBodyY = bob;

      // Elastic lumbar S-curve wave: gentle sway on prowl, full feline arch/extend on gallop!
      const spineAmp = 0.032 + gb * 0.085;
      tRump = h.groundSlope * 0.5 * h.facing + Math.sin(cyc) * spineAmp * amp;
      tWaist = -Math.sin(cyc - 0.35) * spineAmp * 1.35 * amp;
      tChest = Math.sin(cyc - 0.7) * spineAmp * 1.1 * amp;
      // Counter-stabilize head like a stalking cat so eyes stay locked smoothly ahead!
      tNeck = -tChest * 0.55 - 0.04 * gb;
      tHead = -tRump * 0.45 - tWaist * 0.4 - tNeck * 0.2 + Math.sin(cyc * 2) * 0.02;

      // 4-beat feline lateral sequence (BL=0, FL=0.25, BR=0.50, FR=0.75)
      const wHL = evalFelineWalk(cyc, false, amp);
      const wFL = evalFelineWalk(cyc + Math.PI * 0.5, true, amp);
      const wHR = evalFelineWalk(cyc + Math.PI, false, amp);
      const wFR = evalFelineWalk(cyc + Math.PI * 1.5, true, amp);

      // Supple rotary gallop (front pair slightly staggered, hind pair staggered +PI)
      const gFL = evalFelineGallop(cyc, true, amp);
      const gFR = evalFelineGallop(cyc - 0.55, true, amp);
      const gHL = evalFelineGallop(cyc + Math.PI, false, amp);
      const gHR = evalFelineGallop(cyc + Math.PI - 0.55, false, amp);

      tFL = blendPose(wFL, gFL, gb);
      tFR = blendPose(wFR, gFR, gb);
      tHL = blendPose(wHL, gHL, gb);
      tHR = blendPose(wHR, gHR, gb);

      tTails = [
        0.12 + Math.sin(cyc) * 0.12,
        Math.sin(cyc - 0.6) * 0.18,
        Math.sin(cyc - 1.2) * 0.24,
        Math.sin(cyc - 1.8) * 0.28
      ];
    } else if (h.action === 'crouch') {
      // Sleek low hunting-cat stalk crouch!
      tBodyY = -0.24;
      tRump = -0.06;
      tWaist = 0.08;
      tChest = -0.14;
      tNeck = 0.08;
      tHead = 0.06;
      tFL = { upper: 0.42, mid: -0.24, paw: -0.16 };
      tFR = { upper: 0.28, mid: -0.2, paw: -0.1 };
      tHL = { upper: -0.45, mid: 0.52, paw: -0.1 };
      tHR = { upper: -0.35, mid: 0.46, paw: -0.1 };
      tTails = [-0.24, -0.08, 0.16, 0.22];
    } else if (h.action === 'wall_slide') {
      // Clinging agilely to vertical mossy tree trunk!
      tBodyY = 0.05;
      tRump = -0.82;
      tWaist = 0.18;
      tChest = 0.22;
      tNeck = 0.28;
      tHead = 0.14;
      tFL = { upper: 0.65, mid: 0.2, paw: -0.2 };
      tFR = { upper: 0.5, mid: 0.14, paw: -0.16 };
      tHL = { upper: 0.35, mid: -0.45, paw: 0.18 };
      tHR = { upper: 0.22, mid: -0.38, paw: 0.14 };
      tTails = [-0.35, -0.2, 0.12, 0.16];
    } else if (h.action === 'dash') {
      // Streaking low feline pounce dash!
      tBodyY = -0.08;
      tRump = 0.08;
      tWaist = -0.06;
      tChest = -0.12;
      tNeck = 0.08;
      tHead = 0.06;
      tFL = { upper: 0.72, mid: 0.22, paw: -0.28 };
      tFR = { upper: 0.56, mid: 0.18, paw: -0.24 };
      tHL = { upper: -0.78, mid: 0.12, paw: 0.22 };
      tHR = { upper: -0.66, mid: 0.16, paw: 0.18 };
      tTails = [-0.08, -0.04, 0.02, 0.04];
      tTailStretch = 1.1;
      emitRibbon = true;
    } else if (!h.grounded && !isAtk) {
      if (isDouble) {
        tRump = 0.22;
        tWaist = -0.14;
        tChest = 0.12;
        tNeck = -0.08;
        tHead = -0.06;
        tFL = { upper: 0.52, mid: 0.36, paw: -0.46 };
        tFR = { upper: 0.32, mid: 0.24, paw: -0.4 };
        tHL = { upper: -0.58, mid: -0.35, paw: -0.3 };
        tHR = { upper: -0.4, mid: -0.42, paw: -0.25 };
        tTails = [-0.25, -0.15, 0.1, 0.15];
      } else if (h.vy > 2.2) {
        // Rising leap — front paws reach skyward, hind legs push long!
        tRump = 0.32;
        tWaist = -0.1;
        tChest = 0.08;
        tNeck = -0.12;
        tHead = -0.1;
        tFL = { upper: 0.55, mid: 0.34, paw: -0.4 };
        tFR = { upper: 0.38, mid: 0.26, paw: -0.35 };
        tHL = { upper: -0.62, mid: 0.14, paw: 0.18 };
        tHR = { upper: -0.48, mid: 0.06, paw: 0.14 };
        tTails = [-0.3, -0.18, -0.08, 0.06];
      } else if (h.vy < -2.2) {
        // Descending cat drop — spine arches slightly, paws reach softly toward moss!
        tRump = -0.22;
        tWaist = 0.12;
        tChest = -0.06;
        tNeck = 0.08;
        tHead = 0.08;
        tFL = { upper: 0.36, mid: 0.08, paw: -0.18 };
        tFR = { upper: 0.22, mid: 0.04, paw: -0.14 };
        tHL = { upper: 0.18, mid: -0.24, paw: -0.1 };
        tHR = { upper: 0.06, mid: -0.2, paw: -0.1 };
        tTails = [0.24, 0.22, 0.18, 0.14];
      } else {
        // Floating apex arch
        tRump = 0.05;
        tWaist = -0.08;
        tChest = -0.04;
        tFL = { upper: 0.34, mid: 0.34, paw: -0.52 };
        tFR = { upper: 0.2, mid: 0.26, paw: -0.46 };
        tHL = { upper: -0.34, mid: -0.32, paw: -0.28 };
        tHR = { upper: -0.2, mid: -0.24, paw: -0.24 };
      }
    } else if (h.action === 'land') {
      // Soft feline shock-absorb landing dip!
      tBodyY = -0.14;
      tRump = -0.04;
      tWaist = 0.06;
      tChest = -0.08;
      tFL = { upper: 0.24, mid: -0.2, paw: -0.06 };
      tFR = { upper: 0.16, mid: -0.16, paw: -0.04 };
      tHL = { upper: -0.28, mid: 0.36, paw: -0.08 };
      tHR = { upper: -0.2, mid: 0.3, paw: -0.06 };
    }

    // --- 4-Segment Flowing Tail-Whip Combo & Skill 1 ---
    if (isAtk) {
      const p = h.attackProgress;
      const isUp = h.action === 'attack2';
      const isHeavy = h.action === 'attack3' || h.action === 'skill1';
      if (h.attackPhase === 'anticipation') {
        const k = Math.min(1, p / 0.22);
        tBodyY = -0.12 * k;
        tRump = 0.14 * k;
        tWaist = -0.1 * k;
        tChest = -0.12 * k;
        tTails = [(isUp ? -0.45 : 0.48) * k, 0.35 * k, 0.45 * k, 0.55 * k];
        tTailStretch = 1.06;
      } else if (h.attackPhase === 'swing') {
        const sp = Math.min(1, (p - 0.18) / 0.36);
        const ease = 1 - Math.pow(1 - sp, 3);
        tBodyY = isUp ? 0.06 : -0.04;
        tRump = -0.14;
        tWaist = 0.08;
        tChest = 0.06;
        const arc = isHeavy ? -2.45 : -2.1;
        tTails = [
          (isUp ? 0.35 + ease * 1.4 : 0.4 + ease * arc),
          -0.25 * ease,
          -0.18 * ease,
          -0.14 * ease
        ];
        tTailStretch = isHeavy ? 1.18 : 1.12;
        emitRibbon = true;
      } else {
        tTails = [isUp ? 1.25 : -1.55, 0.08, 0.06, 0.06];
        tTailStretch = 1.04;
        emitRibbon = p < 0.72;
      }
    }

    // Damped silky joint blending
    const limbStiff = h.action === 'run' || h.action === 'prowl' ? 24 : 16;
    const tailStiff = h.attackPhase === 'swing' ? 28 : isAtk ? 18 : 14;
    this.bodyYOff = damp(this.bodyYOff, tBodyY, 16, dt);
    this.rumpRot = damp(this.rumpRot, tRump, 15, dt);
    this.waistRot = damp(this.waistRot, tWaist, 15, dt);
    this.chestRot = damp(this.chestRot, tChest, 15, dt);
    this.neckRot = damp(this.neckRot, tNeck, 14, dt);
    this.headRot = damp(this.headRot, tHead, 14, dt);

    const dampLeg = (cur: LegPose, tgt: LegPose): LegPose => ({
      upper: damp(cur.upper, tgt.upper, limbStiff, dt),
      mid: damp(cur.mid, tgt.mid, limbStiff, dt),
      paw: damp(cur.paw, tgt.paw, limbStiff, dt)
    });
    this.fL = dampLeg(this.fL, tFL);
    this.fR = dampLeg(this.fR, tFR);
    this.hL = dampLeg(this.hL, tHL);
    this.hR = dampLeg(this.hR, tHR);

    for (let i = 0; i < 4; i += 1) {
      this.tRots[i] = damp(this.tRots[i], tTails[i], tailStiff, dt);
    }
    this.tailStretch = damp(this.tailStretch, tTailStretch, tailStiff, dt);
    this.earLag = damp(this.earLag, Math.max(-0.34, Math.min(0.34, -h.vx * h.facing * 0.05)) + Math.sin(t * 2.8) * 0.035, 8, dt);

    // Apply hierarchical Live2D spine & limbs!
    r.rump.pivot.position.y = r.baseRumpY + this.bodyYOff;
    r.rump.pivot.rotation.z = this.rumpRot;
    r.waist.pivot.rotation.z = this.waistRot;
    r.chest.pivot.rotation.z = this.chestRot;
    r.neck.pivot.rotation.z = this.neckRot;
    r.head.pivot.rotation.z = this.headRot;
    r.earL.pivot.rotation.z = this.earLag;
    r.earR.pivot.rotation.z = this.earLag * 0.82;

    const applyLimb = (rig: Limb3Rig, pose: LegPose) => {
      rig.upper.pivot.rotation.z = pose.upper;
      rig.mid.pivot.rotation.z = pose.mid;
      rig.paw.pivot.rotation.z = pose.paw;
    };
    applyLimb(r.frontL, this.fL);
    applyLimb(r.frontR, this.fR);
    applyLimb(r.hindL, this.hL);
    applyLimb(r.hindR, this.hR);

    for (let i = 0; i < 4; i += 1) {
      r.tails[i].pivot.rotation.z = this.tRots[i];
    }
    // Gentle scale ONLY on tail[0] to keep lush fur volume!
    r.tails[0].pivot.scale.set(this.tailStretch, 1 / Math.sqrt(this.tailStretch), 1);
    r.tails[1].pivot.scale.set(1, 1, 1);
    r.tails[2].pivot.scale.set(1, 1, 1);
    r.tails[3].pivot.scale.set(1, 1, 1);

    // Continuous silky fur wave along the distal tail tip & Frost Fox scarf!
    r.tails[3].applyHorizontalWave(0.06 + speedRatio * 0.05, 4.2, t * 5.2, 0);
    if (r.scarfTail) {
      r.scarfTail.applyHorizontalWave(0.09 + speedRatio * 0.1, 5.2, t * 6.0, h.vy * -0.01);
    }

    // Periodic calm eye blink & fierce glowing combat eyes!
    this.blinkTimer -= dt;
    if (this.blinkTimer < -0.14) this.blinkTimer = 2.8 + (Math.sin(t * 7.1) + 1) * 0.9;
    const isFierce = isAtk || h.action === 'dash';
    r.eyeFierce.mesh.visible = isFierce;
    r.eyeBlink.mesh.visible = !isFierce && this.blinkTimer <= 0;

    // Hit/form flash tinting (subtle moonlight base tint keeps Form A brushstrokes razor-sharp!)
    const hitTint = h.hitFlashTimer > 0 ? 0xffb4b4 : h.formFlashTimer > 0 ? 0xa5f3fc : 0xffffff;
    const nearDefault = h.form === 'moonlit' ? 0xd8ebf2 : 0xf4f8fa;
    const farDefault = h.form === 'knight' ? 0xc2d4c5 : h.form === 'moonlit' ? 0xb4cfd9 : 0xc6dae8;
    for (const part of r.parts) {
      const tint = hitTint !== 0xffffff ? hitTint : r.farParts.has(part) ? farDefault : nearDefault;
      part.setTintAndOpacity(tint, 1);
    }

    // Companion wisp orbits gracefully behind Moonlit Spirit Fox
    this.wispMesh.visible = h.form === 'moonlit';
    if (this.wispMesh.visible) {
      this.wispMesh.position.set(
        -0.55 + Math.sin(t * 2.1) * 0.22,
        1.98 + Math.cos(t * 2.9) * 0.16,
        0.16
      );
      this.wispMesh.scale.setScalar(0.84 + Math.sin(t * 4.8) * 0.1);
    }

    // Dynamic glowing tail-whip crescent trail!
    this.ribbonMain.setColor(h.action === 'skill1' ? 0xfde047 : r.glowHex);
    this.ribbonMain.update(r.tailHiltAnchor, r.tailTipAnchor, emitRibbon, dt);
    this.ribbonOff.update(r.tailHiltAnchor, r.tailTipAnchor, false, dt);
  }

  public dispose(): void {
    for (const rig of Object.values(this.rigs)) {
      for (const p of rig.parts) p.dispose();
    }
    for (const tex of Object.values(this.texMap)) tex.dispose();
    this.ribbonMain.dispose();
    this.ribbonOff.dispose();
    this.jumpRing.geometry.dispose();
    (this.jumpRing.material as THREE.Material).dispose();
  }
}
