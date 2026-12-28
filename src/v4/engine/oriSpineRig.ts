import * as THREE from 'three';
import type { V4ExplorationState, V4FormId } from '../domain/explorationTypes';
import type { SpinePartKey } from './spineManifest';
import {
  DeformableSpriteMesh,
  DynamicBladeRibbon,
  damp,
  getSpineSpec,
  loadSpineTextureMap
} from './spineRigUtils';

const HERO_PART_KEYS: SpinePartKey[] = [
  'a_ear_l', 'a_ear_r', 'a_head', 'a_torso',
  'a_uarm_l', 'a_farm_l', 'a_uarm_r', 'a_farm_r',
  'a_thigh_l', 'a_shin_l', 'a_thigh_r', 'a_shin_r',
  'a_tail_1', 'a_tail_2', 'a_tail_3',

  'b_ear_l', 'b_ear_r', 'b_head', 'b_scarf_neck', 'b_scarf_tail', 'b_torso',
  'b_uarm_l', 'b_farm_l', 'b_uarm_r', 'b_farm_r',
  'b_thigh_l', 'b_shin_l', 'b_thigh_r', 'b_shin_r',
  'b_tail_1', 'b_tail_2', 'b_tail_3',

  'c_ear_l', 'c_ear_r', 'c_head', 'c_cloak',
  'c_uarm_l', 'c_farm_l', 'c_uarm_r', 'c_farm_r',
  'c_thigh_l', 'c_shin_l', 'c_thigh_r', 'c_shin_r',
  'c_tail_1', 'c_tail_2', 'c_tail_3'
];

interface ArticulatedFormRig {
  group: THREE.Group;
  pelvis: THREE.Group;
  basePelvisY: number;
  head: DeformableSpriteMesh;
  earL: DeformableSpriteMesh;
  earR: DeformableSpriteMesh;
  body: DeformableSpriteMesh;
  scarfNeck?: DeformableSpriteMesh;
  scarfTail?: DeformableSpriteMesh;
  uarmL: DeformableSpriteMesh;
  farmL: DeformableSpriteMesh;
  uarmR: DeformableSpriteMesh;
  farmR: DeformableSpriteMesh;
  thighL: DeformableSpriteMesh;
  shinL: DeformableSpriteMesh;
  thighR: DeformableSpriteMesh;
  shinR: DeformableSpriteMesh;
  tail1: DeformableSpriteMesh;
  tail2: DeformableSpriteMesh;
  tail3: DeformableSpriteMesh;
  tailHiltAnchor: THREE.Object3D;
  tailTipAnchor: THREE.Object3D;
  farParts: Set<DeformableSpriteMesh>;
  parts: DeformableSpriteMesh[];
  glowHex: number;
  isCloak: boolean;
}

function mk(
  tex: Record<SpinePartKey, THREE.Texture>,
  key: SpinePartKey,
  px: number,
  order: number,
  sx = 2,
  sy = 2,
  tint = 0xffffff
): DeformableSpriteMesh {
  return new DeformableSpriteMesh(getSpineSpec(key), tex[key], px, order, sx, sy, tint);
}

/**
 * V4.6 GPU-native 2-bone Spine/Live2D Hero Rig:
 *  - Standing idle: upright 2-legged graceful spirit silhouette (NO swords!)
 *  - Running / Dashing: smooth blend (`quadBlend` 0 -> 1) into quadrupedal 4-legged Ori gallop
 *    with real elbow & knee bends!
 *  - Attacking: 3-segment articulated Tail-Whip combo + Skill 1 with stretching glowing tail
 *    & world-space DynamicBladeRibbon crescent trail!
 *  - Jumping / Double-Jumping: natural 5-phase airborne pose (ZERO sprite spinning!) + 3D air-kick ring!
 */
export class OriSpineRig {
  public readonly root = new THREE.Group();
  public readonly ribbonMain: DynamicBladeRibbon;
  public readonly ribbonOff: DynamicBladeRibbon;

  private readonly texMap: Record<SpinePartKey, THREE.Texture>;
  private readonly rigs: Record<V4FormId, ArticulatedFormRig>;
  private readonly wispMesh: THREE.Mesh;
  private readonly jumpRing: THREE.Mesh;
  private jumpRingAge = 99;

  private lastForm: V4FormId = 'moonlit';
  private lastX = 0;
  private wasDoubleJump = false;

  // Damped continuous kinematics
  private quadBlend = 0;
  private pelvisYOff = 0;
  private bodyTilt = 0;
  private headRot = 0;
  private uarmLRot = 0;
  private farmLRot = 0;
  private uarmRRot = 0;
  private farmRRot = 0;
  private thighLRot = 0;
  private shinLRot = 0;
  private thighRRot = 0;
  private shinRRot = 0;
  private tail1Rot = 0;
  private tail2Rot = 0;
  private tail3Rot = 0;
  private tailStretch = 1;
  private earLag = 0;
  private breathPhase = 0;

  constructor(loader: THREE.TextureLoader, baseUrl: string, wispTex: THREE.Texture) {
    this.texMap = loadSpineTextureMap(loader, baseUrl, HERO_PART_KEYS);

    this.rigs = {
      moonlit: this.buildForm('a', 0.00395, 634, 0x67e8f9, false, false),
      fox: this.buildForm('b', 0.00392, 646, 0x38bdf8, true, false),
      knight: this.buildForm('c', 0.0039, 632, 0x34d399, false, true)
    };

    // Luminous Ori Companion Wisp orbiting behind Moonlit shoulder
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
    this.wispMesh.renderOrder = 25;

    // 3D expanding air-kick ring for natural Double Jump (replaces unnatural sprite spin!)
    const ringGeo = new THREE.RingGeometry(0.28, 0.44, 32);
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
    this.jumpRing.renderOrder = 19;
    this.jumpRing.visible = false;

    this.root.add(
      this.rigs.moonlit.group,
      this.rigs.fox.group,
      this.rigs.knight.group,
      this.wispMesh
    );
    this.rigs.moonlit.group.visible = true;
    this.rigs.fox.group.visible = false;
    this.rigs.knight.group.visible = false;

    this.ribbonMain = new DynamicBladeRibbon(16, 0x67e8f9);
    this.ribbonOff = new DynamicBladeRibbon(12, 0x6ee7b7);
  }

  public getJumpRingMesh(): THREE.Mesh {
    return this.jumpRing;
  }

  private buildForm(
    prefix: 'a' | 'b' | 'c',
    px: number,
    footY: number,
    glowHex: number,
    hasScarf: boolean,
    isCloak: boolean
  ): ArticulatedFormRig {
    const bodyKey = (isCloak ? 'c_cloak' : `${prefix}_torso`) as SpinePartKey;
    const headKey = `${prefix}_head` as SpinePartKey;
    const bodySpec = getSpineSpec(bodyKey);
    const headSpec = getSpineSpec(headKey);
    const basePelvisY = (footY - bodySpec.pivotSrcY) * px;

    const group = new THREE.Group();
    const pelvis = new THREE.Group();
    pelvis.position.set(0, basePelvisY, 0);
    group.add(pelvis);

    const farTint = isCloak ? 0xd0e4da : 0xd2e2ef;

    // 3-segment articulated Tail-Whip chain (pointing horizontally LEFT -X at rest)
    const tail1 = mk(this.texMap, `${prefix}_tail_1` as SpinePartKey, px * 1.15, 10, 3, 2);
    const tail2 = mk(this.texMap, `${prefix}_tail_2` as SpinePartKey, px * 1.15, 10, 3, 2);
    const tail3 = mk(this.texMap, `${prefix}_tail_3` as SpinePartKey, px * 1.18, 10, 3, 2);

    const tail1Len = (tail1.spec.segLenPx ?? 96) * px * 1.15;
    const tail2Len = (tail2.spec.segLenPx ?? 96) * px * 1.15;
    const tail3Len = (tail3.spec.segLenPx ?? 116) * px * 1.18;

    // Attach tail root directly at rear hip of pelvis
    tail1.pivot.position.set(-0.14, isCloak ? -0.35 : 0.04, -0.04);
    tail2.pivot.position.set(-tail1Len, 0, 0.005);
    tail3.pivot.position.set(-tail2Len, 0, 0.005);
    tail1.pivot.add(tail2.pivot);
    tail2.pivot.add(tail3.pivot);

    // Ribbon anchors attached to the distal whip segment!
    const tailHiltAnchor = new THREE.Object3D();
    tailHiltAnchor.position.set(-tail3Len * 0.1, 0, 0);
    const tailTipAnchor = new THREE.Object3D();
    tailTipAnchor.position.set(-tail3Len * 1.05, 0, 0);
    tail3.pivot.add(tailHiltAnchor, tailTipAnchor);

    // 2-segment Legs (thigh -> shin)
    const thighR = mk(this.texMap, `${prefix}_thigh_r` as SpinePartKey, px, 11, 2, 2, farTint);
    const shinR = mk(this.texMap, `${prefix}_shin_r` as SpinePartKey, px, 11, 2, 2, farTint);
    thighR.attachAtSrcCoords(bodySpec.pivotSrcX, bodySpec.pivotSrcY, px, -0.03);
    shinR.pivot.position.set((thighR.spec.childDxPx ?? 0) * px, -(thighR.spec.childDyPx ?? 72) * px, 0.005);
    thighR.pivot.add(shinR.pivot);

    const thighL = mk(this.texMap, `${prefix}_thigh_l` as SpinePartKey, px, 15, 2, 2);
    const shinL = mk(this.texMap, `${prefix}_shin_l` as SpinePartKey, px, 15, 2, 2);
    thighL.attachAtSrcCoords(bodySpec.pivotSrcX, bodySpec.pivotSrcY, px, 0.02);
    shinL.pivot.position.set((thighL.spec.childDxPx ?? 0) * px, -(thighL.spec.childDyPx ?? 72) * px, 0.005);
    thighL.pivot.add(shinL.pivot);

    // 2-segment Arms / Forelegs (uarm -> farm)
    const uarmR = mk(this.texMap, `${prefix}_uarm_r` as SpinePartKey, px, 12, 2, 2, farTint);
    const farmR = mk(this.texMap, `${prefix}_farm_r` as SpinePartKey, px, 12, 2, 2, farTint);
    uarmR.attachAtSrcCoords(bodySpec.pivotSrcX, bodySpec.pivotSrcY, px, -0.02);
    farmR.pivot.position.set((uarmR.spec.childDxPx ?? 0) * px, -(uarmR.spec.childDyPx ?? 56) * px, 0.005);
    uarmR.pivot.add(farmR.pivot);

    const uarmL = mk(this.texMap, `${prefix}_uarm_l` as SpinePartKey, px, 20, 2, 2);
    const farmL = mk(this.texMap, `${prefix}_farm_l` as SpinePartKey, px, 20, 2, 2);
    uarmL.attachAtSrcCoords(bodySpec.pivotSrcX, bodySpec.pivotSrcY, px, 0.06);
    farmL.pivot.position.set((uarmL.spec.childDxPx ?? 0) * px, -(uarmL.spec.childDyPx ?? 56) * px, 0.005);
    uarmL.pivot.add(farmL.pivot);

    const body = mk(this.texMap, bodyKey, px, isCloak ? 15 : 14, isCloak ? 4 : 2, isCloak ? 5 : 2);
    body.pivot.position.set(0, 0, 0);

    const head = mk(this.texMap, headKey, px, 17, 2, 2);
    const earL = mk(this.texMap, `${prefix}_ear_l` as SpinePartKey, px, prefix === 'b' ? 17 : 16, 4, 2, prefix === 'b' ? farTint : 0xffffff);
    const earR = mk(this.texMap, `${prefix}_ear_r` as SpinePartKey, px, 18, 4, 2, prefix === 'a' ? farTint : 0xffffff);
    head.attachAtSrcCoords(bodySpec.pivotSrcX, bodySpec.pivotSrcY, px, 0.04);
    earL.attachAtSrcCoords(headSpec.pivotSrcX, headSpec.pivotSrcY, px, -0.01);
    earR.attachAtSrcCoords(headSpec.pivotSrcX, headSpec.pivotSrcY, px, 0.01);
    head.pivot.add(earL.pivot, earR.pivot);

    const parts: DeformableSpriteMesh[] = [
      tail1, tail2, tail3, thighR, shinR, uarmR, farmR, body, thighL, shinL, earL, head, earR, uarmL, farmL
    ];
    const farParts = new Set<DeformableSpriteMesh>([thighR, shinR, uarmR, farmR, prefix === 'b' ? earL : earR]);

    let scarfNeck: DeformableSpriteMesh | undefined;
    let scarfTail: DeformableSpriteMesh | undefined;
    if (hasScarf) {
      scarfNeck = mk(this.texMap, 'b_scarf_neck', px, 16, 2, 2);
      scarfTail = mk(this.texMap, 'b_scarf_tail', px, 11, 8, 3);
      scarfNeck.attachAtSrcCoords(bodySpec.pivotSrcX, bodySpec.pivotSrcY, px, 0.03);
      scarfTail.attachAtSrcCoords(bodySpec.pivotSrcX, bodySpec.pivotSrcY, px, -0.045);
      pelvis.add(scarfTail.pivot, scarfNeck.pivot);
      parts.push(scarfTail, scarfNeck);
    }

    pelvis.add(tail1.pivot, thighR.pivot, uarmR.pivot, body.pivot, thighL.pivot, head.pivot, uarmL.pivot);

    return {
      group,
      pelvis,
      basePelvisY,
      head,
      earL,
      earR,
      body,
      scarfNeck,
      scarfTail,
      uarmL,
      farmL,
      uarmR,
      farmR,
      thighL,
      shinL,
      thighR,
      shinR,
      tail1,
      tail2,
      tail3,
      tailHiltAnchor,
      tailTipAnchor,
      farParts,
      parts,
      glowHex,
      isCloak
    };
  }

  public update(state: V4ExplorationState, dt: number): void {
    const h = state.hero;
    const t = state.time;
    this.breathPhase += dt * 2.4;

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
      this.jumpRing.scale.setScalar(0.5 + u * 2.8);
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
    const speedRatio = Math.min(1, Math.abs(h.vx) / 4.6);
    const isAtk = h.action === 'attack1' || h.action === 'attack2' || h.action === 'attack3' || h.action === 'skill1';
    const cyc = h.runCycle;

    // Smooth blend: 0 = upright 2-legged idle, 1 = quadrupedal 4-legged gallop!
    const targetQuad =
      (h.grounded && h.action === 'run' && speedRatio > 0.12) || h.action === 'dash'
        ? 1
        : isAtk
          ? 0.22
          : 0;
    this.quadBlend = damp(this.quadBlend, targetQuad, targetQuad > this.quadBlend ? 12 : 8.5, dt);
    const q = this.quadBlend;

    // Base upright 2-legged breathing pose
    let tPelvisY = Math.sin(this.breathPhase) * 0.032;
    let tTilt = Math.sin(this.breathPhase * 0.7) * 0.02;
    let tHead = Math.sin(this.breathPhase * 0.85) * 0.04;
    let tUarmL = 0.06 + Math.sin(this.breathPhase) * 0.05;
    let tFarmL = 0.08;
    let tUarmR = -0.06 - Math.sin(this.breathPhase) * 0.04;
    let tFarmR = 0.06;
    let tThighL = 0;
    let tShinL = 0;
    let tThighR = 0;
    let tShinR = 0;
    let tTail1 = 0.18 + Math.sin(t * 2.3) * 0.12;
    let tTail2 = 0.24 + Math.sin(t * 2.3 - 0.8) * 0.18;
    let tTail3 = 0.28 + Math.sin(t * 2.3 - 1.5) * 0.22;
    let tTailStretch = 1.0;
    let emitRibbon = false;

    // Blend smoothly toward quadrupedal 4-legged Ori gallop!
    if (q > 0.01 && !isAtk && h.grounded) {
      const gallopBob = Math.abs(Math.sin(cyc)) * 0.14 * speedRatio;
      const gTilt = -1.08; // agile horizontal animal sprint (~62 deg)!
      const gPelvisY = -r.basePelvisY * 0.42 + gallopBob;
      const gHead = 0.96 + Math.sin(cyc * 2) * 0.05; // counter-pitch head so eyes look forward!

      // Front pair (arms reaching forward + elbow bending) & Rear pair (legs pushing back + knee bending)
      const fPhaseL = cyc;
      const fPhaseR = cyc + 0.72;
      const bPhaseL = cyc + Math.PI;
      const bPhaseR = cyc + Math.PI + 0.72;

      const gUarmL = 1.05 + Math.sin(fPhaseL) * 0.62 * speedRatio;
      const gFarmL = 0.22 + Math.max(0, -Math.sin(fPhaseL + 0.35)) * 0.85 * speedRatio;
      const gUarmR = 1.05 + Math.sin(fPhaseR) * 0.62 * speedRatio;
      const gFarmR = 0.22 + Math.max(0, -Math.sin(fPhaseR + 0.35)) * 0.85 * speedRatio;

      const gThighL = 0.76 + Math.sin(bPhaseL) * 0.64 * speedRatio;
      const gShinL = -0.42 - Math.max(0, Math.sin(bPhaseL + 0.3)) * 0.82 * speedRatio;
      const gThighR = 0.76 + Math.sin(bPhaseR) * 0.64 * speedRatio;
      const gShinR = -0.42 - Math.max(0, Math.sin(bPhaseR + 0.3)) * 0.82 * speedRatio;

      const gTail1 = 1.02 + Math.sin(cyc * 1.0) * 0.14;
      const gTail2 = 0.04 + Math.sin(cyc - 0.7) * 0.2;
      const gTail3 = -0.04 + Math.sin(cyc - 1.4) * 0.26;

      tPelvisY = tPelvisY * (1 - q) + gPelvisY * q;
      tTilt = tTilt * (1 - q) + gTilt * q;
      tHead = tHead * (1 - q) + gHead * q;
      tUarmL = tUarmL * (1 - q) + gUarmL * q;
      tFarmL = tFarmL * (1 - q) + gFarmL * q;
      tUarmR = tUarmR * (1 - q) + gUarmR * q;
      tFarmR = tFarmR * (1 - q) + gFarmR * q;
      tThighL = tThighL * (1 - q) + gThighL * q;
      tShinL = tShinL * (1 - q) + gShinL * q;
      tThighR = tThighR * (1 - q) + gThighR * q;
      tShinR = tShinR * (1 - q) + gShinR * q;
      tTail1 = tTail1 * (1 - q) + gTail1 * q;
      tTail2 = tTail2 * (1 - q) + gTail2 * q;
      tTail3 = tTail3 * (1 - q) + gTail3 * q;
    }

    // Agile Dash (stretched horizontal leap)
    if (h.action === 'dash') {
      tPelvisY = -r.basePelvisY * 0.25;
      tTilt = -1.08;
      tHead = 0.92;
      tUarmL = 1.45;
      tFarmL = 0.15;
      tUarmR = 1.1;
      tFarmR = 0.25;
      tThighL = 0.25;
      tShinL = -0.35;
      tThighR = 0.05;
      tShinR = -0.25;
      tTail1 = 1.05;
      tTail2 = 0.05;
      tTail3 = -0.05;
      tTailStretch = 1.18;
      emitRibbon = true;
    } else if (!h.grounded && !isAtk) {
      // Natural 5-phase Airborne Animation (ZERO sprite spin!)
      if (isDouble) {
        // Air-kick push straight up! Legs kick downward, chest arches gracefully
        tTilt = -0.18;
        tHead = 0.18;
        tPelvisY = 0.05;
        tUarmL = 0.72;
        tFarmL = 0.35;
        tUarmR = -0.58;
        tFarmR = 0.45;
        tThighL = -0.32;
        tShinL = -0.15;
        tThighR = 0.44;
        tShinR = -0.78;
        tTail1 = -0.42;
        tTail2 = -0.28;
        tTail3 = -0.18;
      } else if (h.vy > 1.8) {
        // Rising leap (tucked knees, ears back, tail trailing S-curve)
        tTilt = -0.28;
        tHead = 0.22;
        tUarmL = 0.52;
        tFarmL = 0.35;
        tUarmR = -0.42;
        tFarmR = 0.28;
        tThighL = 0.58;
        tShinL = -0.88;
        tThighR = 0.32;
        tShinR = -0.68;
        tTail1 = -0.25;
        tTail2 = 0.24;
        tTail3 = 0.18;
      } else if (h.vy < -1.8) {
        // Falling descent (feet reach down to meet ground, tail streams upward)
        tTilt = 0.08;
        tHead = -0.08;
        tUarmL = 0.88;
        tFarmL = 0.22;
        tUarmR = -0.74;
        tFarmR = 0.22;
        tThighL = 0.16;
        tShinL = -0.28;
        tThighR = -0.24;
        tShinR = -0.22;
        tTail1 = 0.65;
        tTail2 = 0.35;
        tTail3 = 0.25;
      } else {
        // Weightless apex
        tTilt = -0.1;
        tHead = 0.08;
        tUarmL = 0.44;
        tFarmL = 0.25;
        tUarmR = -0.36;
        tFarmR = 0.25;
        tThighL = 0.34;
        tShinL = -0.58;
        tThighR = -0.12;
        tShinR = -0.36;
        tTail1 = 0.28;
        tTail2 = 0.14;
        tTail3 = 0.08;
      }
    } else if (h.action === 'land') {
      // Soft knee-bend cushion on landing!
      tPelvisY = -0.18;
      tTilt = -0.22;
      tHead = 0.12;
      tThighL = 0.52;
      tShinL = -0.86;
      tThighR = 0.42;
      tShinR = -0.74;
      tUarmL = 0.35;
      tFarmL = 0.45;
      tUarmR = -0.25;
      tFarmR = 0.35;
    }

    // --- 3-Segment Articulated Tail-Whip Attacks! ---
    if (isAtk) {
      const p = h.attackProgress;
      const isUp = h.action === 'attack2';
      const isHeavy = h.action === 'attack3' || h.action === 'skill1';
      if (h.attackPhase === 'anticipation') {
        const k = Math.min(1, p / 0.22);
        // Coil tail tight behind back, twist body ready to snap forward!
        tTilt = 0.28 * k;
        tHead = -0.22 * k;
        tPelvisY = -0.1 * k;
        tUarmL = -0.65;
        tUarmR = 0.55;
        tThighL = 0.38;
        tShinL = -0.55;
        tThighR = -0.28;
        tShinR = -0.35;
        tTail1 = (isUp ? 0.55 : -0.45) * k;
        tTail2 = (isUp ? -0.75 : 0.85) * k;
        tTail3 = (isUp ? -0.95 : 1.05) * k;
        tTailStretch = 1.08;
      } else if (h.attackPhase === 'swing') {
        const sp = Math.min(1, (p - 0.18) / 0.36);
        const ease = 1 - Math.pow(1 - sp, 3);
        // SNAP entire 3-segment glowing tail forward across front of hero (+X)!
        // Tail starts pointing LEFT (-X), so rotating ~ -PI (-3.14 rad) sweeps it overhead -> RIGHT (+X)!
        tTilt = isUp ? -0.34 : -0.42;
        tHead = 0.26;
        tPelvisY = isUp ? 0.12 : -0.04;
        tUarmL = -0.82;
        tUarmR = 0.65;
        tThighL = -0.44;
        tShinL = -0.2;
        tThighR = 0.42;
        tShinR = -0.38;
        if (isUp) {
          // Rising tail-uppercut sweeping under -> straight up-front!
          tTail1 = 0.55 + ease * 2.35;
          tTail2 = -0.35 + ease * 0.45;
          tTail3 = -0.2 + ease * 0.35;
        } else {
          // Sweeping overhead lash -> smashing straight forward in front of hero!
          tTail1 = -0.5 - ease * (isHeavy ? 3.2 : 2.95);
          tTail2 = 0.45 - ease * 0.55;
          tTail3 = 0.3 - ease * 0.4;
        }
        tTailStretch = isHeavy ? 1.24 : 1.15;
        emitRibbon = true;
      } else {
        // Elastic follow-through settling back gracefully
        tTilt = -0.18;
        tHead = 0.12;
        tTail1 = isUp ? 2.45 : -2.85;
        tTail2 = 0.1;
        tTail3 = 0.06;
        tTailStretch = 1.06;
        emitRibbon = p < 0.72;
      }
    }

    // Damped joint transitions (snappier on tail whip!)
    const stiff = h.attackPhase === 'swing' ? 28 : isAtk ? 18 : 13;
    this.pelvisYOff = damp(this.pelvisYOff, tPelvisY, 13, dt);
    this.bodyTilt = damp(this.bodyTilt, tTilt, 13, dt);
    this.headRot = damp(this.headRot, tHead, 12, dt);
    this.uarmLRot = damp(this.uarmLRot, tUarmL, 14, dt);
    this.farmLRot = damp(this.farmLRot, tFarmL, 14, dt);
    this.uarmRRot = damp(this.uarmRRot, tUarmR, 14, dt);
    this.farmRRot = damp(this.farmRRot, tFarmR, 14, dt);
    this.thighLRot = damp(this.thighLRot, tThighL, 15, dt);
    this.shinLRot = damp(this.shinLRot, tShinL, 15, dt);
    this.thighRRot = damp(this.thighRRot, tThighR, 15, dt);
    this.shinRRot = damp(this.shinRRot, tShinR, 15, dt);
    this.tail1Rot = damp(this.tail1Rot, tTail1, stiff, dt);
    this.tail2Rot = damp(this.tail2Rot, tTail2, stiff, dt);
    this.tail3Rot = damp(this.tail3Rot, tTail3, stiff + 2, dt);
    this.tailStretch = damp(this.tailStretch, tTailStretch, stiff, dt);

    const targetLag = Math.max(-0.48, Math.min(0.48, -h.vx * h.facing * 0.07));
    this.earLag = damp(this.earLag, targetLag + Math.sin(t * 3.0) * 0.04, 7.5, dt);

    r.pelvis.position.y = r.basePelvisY + this.pelvisYOff;
    r.pelvis.rotation.z = this.bodyTilt;
    r.head.pivot.rotation.z = this.headRot;
    r.earL.pivot.rotation.z = this.earLag;
    r.earR.pivot.rotation.z = this.earLag * 0.85;

    r.uarmL.pivot.rotation.z = this.uarmLRot;
    r.farmL.pivot.rotation.z = this.farmLRot;
    r.uarmR.pivot.rotation.z = this.uarmRRot;
    r.farmR.pivot.rotation.z = this.farmRRot;

    r.thighL.pivot.rotation.z = this.thighLRot;
    r.shinL.pivot.rotation.z = this.shinLRot;
    r.thighR.pivot.rotation.z = this.thighRRot;
    r.shinR.pivot.rotation.z = this.shinRRot;

    r.tail1.pivot.rotation.z = this.tail1Rot;
    r.tail2.pivot.rotation.z = this.tail2Rot;
    r.tail3.pivot.rotation.z = this.tail3Rot;
    // Scale ONLY tail1 gently (never compound child scale -> preserves lush painted tail thickness!)
    r.tail1.pivot.scale.set(this.tailStretch, 1 / Math.sqrt(this.tailStretch), 1);
    r.tail2.pivot.scale.set(1, 1, 1);
    r.tail3.pivot.scale.set(1, 1, 1);

    if (r.scarfTail) {
      r.scarfTail.applyHorizontalWave(true, 0.1 + speedRatio * 0.1, 5.2, t * 6.0, -0.02 + q * 0.12 + h.vy * -0.015, targetLag * 0.65);
    }
    if (r.isCloak) {
      r.body.applyVerticalWave(0.05 + speedRatio * 0.06, 4.0, t * 4.8, targetLag * 0.7, 0.04);
    }

    const hitTint = h.hitFlashTimer > 0 ? 0xffb4b4 : h.formFlashTimer > 0 ? 0xa5f3fc : 0xffffff;
    const farDefault = r.isCloak ? 0xd0e4da : 0xd2e2ef;
    for (const p of r.parts) {
      const tint = hitTint !== 0xffffff ? hitTint : r.farParts.has(p) ? farDefault : 0xffffff;
      p.setTintAndOpacity(tint, 1);
    }

    // Companion wisp orbits softly behind Moonlit hero
    this.wispMesh.visible = h.form === 'moonlit';
    if (this.wispMesh.visible) {
      this.wispMesh.position.set(
        -0.88 - q * 0.4 + Math.sin(t * 2.1) * 0.2,
        2.05 - q * 0.45 + Math.cos(t * 3.0) * 0.2,
        0.15
      );
      this.wispMesh.scale.setScalar(0.88 + Math.sin(t * 4.8) * 0.12);
    }

    // Dynamic world-space glowing tail-whip ribbon trail!
    this.ribbonMain.setColor(h.action === 'skill1' ? 0xfde047 : r.glowHex);
    this.ribbonMain.update(r.tailHiltAnchor, r.tailTipAnchor, emitRibbon, dt);
    this.ribbonOff.update(r.tailHiltAnchor, r.tailTipAnchor, false, dt);
  }

  public dispose(): void {
    for (const rig of Object.values(this.rigs)) {
      for (const p of rig.parts) p.dispose();
    }
    for (const t of Object.values(this.texMap)) t.dispose();
    this.ribbonMain.dispose();
    this.ribbonOff.dispose();
    this.jumpRing.geometry.dispose();
    (this.jumpRing.material as THREE.Material).dispose();
  }
}
