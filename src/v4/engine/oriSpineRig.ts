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
  'a_ear_l', 'a_ear_r', 'a_head', 'a_torso', 'a_arm_l', 'a_arm_r', 'a_leg_l', 'a_leg_r', 'a_tail', 'a_sword',
  'b_ear_l', 'b_ear_r', 'b_head', 'b_scarf_neck', 'b_scarf_tail', 'b_torso', 'b_arm_l', 'b_arm_r', 'b_leg_l', 'b_leg_r', 'b_tail', 'b_sword',
  'c_ear_l', 'c_ear_r', 'c_head', 'c_cloak', 'c_arm_l', 'c_arm_r', 'c_leg_l', 'c_leg_r', 'c_dagger_l', 'c_dagger_r'
];

interface FormARig {
  group: THREE.Group;
  pelvis: THREE.Group;
  basePelvisY: number;
  head: DeformableSpriteMesh;
  earL: DeformableSpriteMesh;
  earR: DeformableSpriteMesh;
  torso: DeformableSpriteMesh;
  armL: DeformableSpriteMesh;
  armR: DeformableSpriteMesh;
  legL: DeformableSpriteMesh;
  legR: DeformableSpriteMesh;
  tail: DeformableSpriteMesh;
  sword: DeformableSpriteMesh;
  wrist: THREE.Group;
  hiltAnchor: THREE.Object3D;
  tipAnchor: THREE.Object3D;
  parts: DeformableSpriteMesh[];
}

interface FormBRig {
  group: THREE.Group;
  pelvis: THREE.Group;
  basePelvisY: number;
  head: DeformableSpriteMesh;
  earL: DeformableSpriteMesh;
  earR: DeformableSpriteMesh;
  scarfNeck: DeformableSpriteMesh;
  scarfTail: DeformableSpriteMesh;
  torso: DeformableSpriteMesh;
  armL: DeformableSpriteMesh;
  armR: DeformableSpriteMesh;
  legL: DeformableSpriteMesh;
  legR: DeformableSpriteMesh;
  tail: DeformableSpriteMesh;
  sword: DeformableSpriteMesh;
  wrist: THREE.Group;
  hiltAnchor: THREE.Object3D;
  tipAnchor: THREE.Object3D;
  parts: DeformableSpriteMesh[];
}

interface FormCRig {
  group: THREE.Group;
  pelvis: THREE.Group;
  basePelvisY: number;
  head: DeformableSpriteMesh;
  earL: DeformableSpriteMesh;
  earR: DeformableSpriteMesh;
  cloak: DeformableSpriteMesh;
  armL: DeformableSpriteMesh;
  armR: DeformableSpriteMesh;
  legL: DeformableSpriteMesh;
  legR: DeformableSpriteMesh;
  daggerL: DeformableSpriteMesh;
  daggerR: DeformableSpriteMesh;
  wristL: THREE.Group;
  wristR: THREE.Group;
  hiltL: THREE.Object3D;
  tipL: THREE.Object3D;
  hiltR: THREE.Object3D;
  tipR: THREE.Object3D;
  parts: DeformableSpriteMesh[];
}

function makePart(
  tex: Record<SpinePartKey, THREE.Texture>,
  key: SpinePartKey,
  pxToWorld: number,
  renderOrder: number,
  segX = 2,
  segY = 2,
  tint = 0xffffff
): DeformableSpriteMesh {
  return new DeformableSpriteMesh(getSpineSpec(key), tex[key], pxToWorld, renderOrder, segX, segY, tint);
}

function makeSwordAnchors(bladeLenWorld: number): { hilt: THREE.Object3D; tip: THREE.Object3D } {
  const hilt = new THREE.Object3D();
  hilt.position.set(0, bladeLenWorld * 0.16, 0);
  const tip = new THREE.Object3D();
  tip.position.set(0, bladeLenWorld * 0.98, 0);
  return { hilt, tip };
}

/**
 * GPU-native Spine/Live2D hierarchical bone rig for all 3 approved Ori Hero forms:
 *   - Form A (Moonlit Spirit)
 *   - Form B (Spirit Fox with flowing Live2D scarf & tail)
 *   - Form C (Leaf Knight with fluttering cloak & dual glowing daggers)
 */
export class OriSpineRig {
  public readonly root = new THREE.Group();
  public readonly ribbonMain: DynamicBladeRibbon;
  public readonly ribbonOff: DynamicBladeRibbon;

  private readonly texMap: Record<SpinePartKey, THREE.Texture>;
  private readonly formA: FormARig;
  private readonly formB: FormBRig;
  private readonly formC: FormCRig;
  private readonly wispMesh: THREE.Mesh;

  private lastForm: V4FormId = 'moonlit';
  private lastX = 0;

  // Damped kinematic state for silky smooth transitions (zero snapping!)
  private bodyTilt = 0;
  private bodySquash = 1;
  private headRot = 0;
  private legLRot = 0;
  private legRRot = 0;
  private armLRot = 0;
  private armRRot = 0;
  private swordRot = 0;
  private offDaggerRot = 0;
  private earLag = 0;
  private tailLag = 0;
  private bobY = 0;
  private blinkTimer = 2.5;
  private isBlinking = false;

  private readonly blinkEyes: THREE.Mesh;

  constructor(loader: THREE.TextureLoader, baseUrl: string, wispTex: THREE.Texture) {
    this.texMap = loadSpineTextureMap(loader, baseUrl, HERO_PART_KEYS);

    this.formA = this.buildFormA();
    this.formB = this.buildFormB();
    this.formC = this.buildFormC();

    // Subtle soft glowing eyelid highlight flash (for natural blinking cadence)
    this.blinkEyes = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.045),
      new THREE.MeshBasicMaterial({ color: 0xe6f8ff, transparent: true, opacity: 0.0, depthWrite: false })
    );
    this.blinkEyes.renderOrder = 25;

    // Luminous Ori Companion Wisp hovering behind Form A's shoulder
    this.wispMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.76),
      new THREE.MeshBasicMaterial({
        map: wispTex,
        color: 0xfef3c7,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.wispMesh.renderOrder = 24;

    this.root.add(this.formA.group, this.formB.group, this.formC.group, this.wispMesh, this.blinkEyes);
    this.formA.group.visible = true;
    this.formB.group.visible = false;
    this.formC.group.visible = false;

    this.ribbonMain = new DynamicBladeRibbon(15, 0x67e8f9);
    this.ribbonOff = new DynamicBladeRibbon(12, 0x34d399);
  }

  private buildFormA(): FormARig {
    const px = 0.00445; // ~2.88m tall hero
    const torsoSpec = getSpineSpec('a_torso');
    const headSpec = getSpineSpec('a_head');
    const footY = 634;
    const basePelvisY = (footY - torsoSpec.pivotSrcY) * px;

    const group = new THREE.Group();
    const pelvis = new THREE.Group();
    pelvis.position.set(0, basePelvisY, 0);
    group.add(pelvis);

    const tail = makePart(this.texMap, 'a_tail', px, 10, 7, 3);
    const legR = makePart(this.texMap, 'a_leg_r', px, 11, 2, 5, 0xd4e2ee);
    const armR = makePart(this.texMap, 'a_arm_r', px, 12, 2, 4, 0xd7e6f0);
    const torso = makePart(this.texMap, 'a_torso', px, 14, 2, 3);
    const legL = makePart(this.texMap, 'a_leg_l', px, 15, 2, 5);
    const head = makePart(this.texMap, 'a_head', px, 17, 2, 2);
    const earL = makePart(this.texMap, 'a_ear_l', px, 16, 4, 2);
    const earR = makePart(this.texMap, 'a_ear_r', px, 18, 4, 2, 0xd8eaf2);
    const armL = makePart(this.texMap, 'a_arm_l', px, 20, 2, 4);
    const sword = makePart(this.texMap, 'a_sword', px * 0.92, 21, 1, 1);

    tail.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.05);
    legR.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.03);
    armR.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.02);
    torso.pivot.position.set(0, 0, 0);
    legL.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.02);
    head.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.04);
    earL.attachAtSrcCoords(headSpec.pivotSrcX, headSpec.pivotSrcY, px, -0.01);
    earR.attachAtSrcCoords(headSpec.pivotSrcX, headSpec.pivotSrcY, px, 0.01);
    armL.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.06);

    head.pivot.add(earL.pivot, earR.pivot);

    // Wrist socket on near sword arm (orig wrist (295, 434), shoulder (352, 318))
    const wrist = new THREE.Group();
    wrist.position.set((295 - 352) * px, (318 - 434) * px, 0.02);
    armL.pivot.add(wrist);
    wrist.add(sword.pivot);

    const bladeLenWorld = (sword.spec.bladeLenPx ?? 310) * px * 0.92;
    const { hilt, tip } = makeSwordAnchors(bladeLenWorld);
    sword.pivot.add(hilt, tip);

    pelvis.add(tail.pivot, legR.pivot, armR.pivot, torso.pivot, legL.pivot, head.pivot, armL.pivot);

    return {
      group,
      pelvis,
      basePelvisY,
      head,
      earL,
      earR,
      torso,
      armL,
      armR,
      legL,
      legR,
      tail,
      sword,
      wrist,
      hiltAnchor: hilt,
      tipAnchor: tip,
      parts: [tail, legR, armR, torso, legL, earL, head, earR, armL, sword]
    };
  }

  private buildFormB(): FormBRig {
    const px = 0.00442;
    const torsoSpec = getSpineSpec('b_torso');
    const headSpec = getSpineSpec('b_head');
    const footY = 646;
    const basePelvisY = (footY - torsoSpec.pivotSrcY) * px;

    const group = new THREE.Group();
    const pelvis = new THREE.Group();
    pelvis.position.set(0, basePelvisY, 0);
    group.add(pelvis);

    const tail = makePart(this.texMap, 'b_tail', px, 10, 8, 3);
    const scarfTail = makePart(this.texMap, 'b_scarf_tail', px, 11, 9, 3);
    const legR = makePart(this.texMap, 'b_leg_r', px, 12, 2, 5, 0xd4e2ee);
    const armR = makePart(this.texMap, 'b_arm_r', px, 13, 2, 4, 0xd6e6f0);
    const torso = makePart(this.texMap, 'b_torso', px, 14, 2, 3);
    const legL = makePart(this.texMap, 'b_leg_l', px, 15, 2, 5);
    const scarfNeck = makePart(this.texMap, 'b_scarf_neck', px, 16, 2, 2);
    const earL = makePart(this.texMap, 'b_ear_l', px, 17, 4, 2, 0xdcebf4);
    const head = makePart(this.texMap, 'b_head', px, 18, 2, 2);
    const earR = makePart(this.texMap, 'b_ear_r', px, 19, 4, 2);
    const armL = makePart(this.texMap, 'b_arm_l', px, 20, 2, 4);
    const sword = makePart(this.texMap, 'b_sword', px * 0.96, 21, 1, 1);

    tail.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.06);
    scarfTail.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.04);
    legR.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.03);
    armR.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.02);
    torso.pivot.position.set(0, 0, 0);
    legL.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.02);
    scarfNeck.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.03);
    head.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.04);
    earL.attachAtSrcCoords(headSpec.pivotSrcX, headSpec.pivotSrcY, px, -0.01);
    earR.attachAtSrcCoords(headSpec.pivotSrcX, headSpec.pivotSrcY, px, 0.01);
    armL.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.06);

    head.pivot.add(earL.pivot, earR.pivot);

    // Flipped sword arm wrist: orig (264,420) - (314,312) -> flipped x = +50
    const wrist = new THREE.Group();
    wrist.position.set(50 * px, (312 - 420) * px, 0.02);
    armL.pivot.add(wrist);
    wrist.add(sword.pivot);

    const bladeLenWorld = (sword.spec.bladeLenPx ?? 240) * px * 0.96;
    const { hilt, tip } = makeSwordAnchors(bladeLenWorld);
    sword.pivot.add(hilt, tip);

    pelvis.add(tail.pivot, scarfTail.pivot, legR.pivot, armR.pivot, torso.pivot, legL.pivot, scarfNeck.pivot, head.pivot, armL.pivot);

    return {
      group,
      pelvis,
      basePelvisY,
      head,
      earL,
      earR,
      scarfNeck,
      scarfTail,
      torso,
      armL,
      armR,
      legL,
      legR,
      tail,
      sword,
      wrist,
      hiltAnchor: hilt,
      tipAnchor: tip,
      parts: [tail, scarfTail, legR, armR, torso, legL, scarfNeck, earL, head, earR, armL, sword]
    };
  }

  private buildFormC(): FormCRig {
    const px = 0.00438;
    const cloakSpec = getSpineSpec('c_cloak');
    const headSpec = getSpineSpec('c_head');
    const footY = 632;
    const basePelvisY = (footY - cloakSpec.pivotSrcY) * px;

    const group = new THREE.Group();
    const pelvis = new THREE.Group();
    pelvis.position.set(0, basePelvisY, 0);
    group.add(pelvis);

    const legR = makePart(this.texMap, 'c_leg_r', px, 11, 2, 4, 0xd4e5dd);
    const armR = makePart(this.texMap, 'c_arm_r', px, 12, 2, 4, 0xd6eae2);
    const daggerR = makePart(this.texMap, 'c_dagger_r', px * 0.92, 13, 1, 1);
    const legL = makePart(this.texMap, 'c_leg_l', px, 14, 2, 4);
    const cloak = makePart(this.texMap, 'c_cloak', px, 15, 5, 6);
    const earL = makePart(this.texMap, 'c_ear_l', px, 17, 4, 2, 0xd6f0e4);
    const head = makePart(this.texMap, 'c_head', px, 18, 2, 2);
    const earR = makePart(this.texMap, 'c_ear_r', px, 19, 4, 2);
    const armL = makePart(this.texMap, 'c_arm_l', px, 20, 2, 4);
    const daggerL = makePart(this.texMap, 'c_dagger_l', px * 0.95, 21, 1, 1);

    legR.attachAtSrcCoords(cloakSpec.pivotSrcX, cloakSpec.pivotSrcY, px, -0.04);
    legL.attachAtSrcCoords(cloakSpec.pivotSrcX, cloakSpec.pivotSrcY, px, -0.03);
    armR.attachAtSrcCoords(cloakSpec.pivotSrcX, cloakSpec.pivotSrcY, px, -0.02);
    cloak.pivot.position.set(0, 0, 0);
    head.attachAtSrcCoords(cloakSpec.pivotSrcX, cloakSpec.pivotSrcY, px, 0.03);
    earL.attachAtSrcCoords(headSpec.pivotSrcX, headSpec.pivotSrcY, px, -0.01);
    earR.attachAtSrcCoords(headSpec.pivotSrcX, headSpec.pivotSrcY, px, 0.01);
    armL.attachAtSrcCoords(cloakSpec.pivotSrcX, cloakSpec.pivotSrcY, px, 0.05);

    head.pivot.add(earL.pivot, earR.pivot);

    const wristL = new THREE.Group();
    wristL.position.set((204 - 238) * px, (376 - 448) * px, 0.02);
    armL.pivot.add(wristL);
    wristL.add(daggerL.pivot);

    const wristR = new THREE.Group();
    wristR.position.set((456 - 424) * px, (376 - 448) * px, 0.02);
    armR.pivot.add(wristR);
    wristR.add(daggerR.pivot);

    const lenL = (daggerL.spec.bladeLenPx ?? 210) * px * 0.95;
    const lenR = (daggerR.spec.bladeLenPx ?? 210) * px * 0.92;
    const aL = makeSwordAnchors(lenL);
    const aR = makeSwordAnchors(lenR);
    daggerL.pivot.add(aL.hilt, aL.tip);
    daggerR.pivot.add(aR.hilt, aR.tip);

    pelvis.add(legR.pivot, legL.pivot, armR.pivot, cloak.pivot, head.pivot, armL.pivot);

    return {
      group,
      pelvis,
      basePelvisY,
      head,
      earL,
      earR,
      cloak,
      armL,
      armR,
      legL,
      legR,
      daggerL,
      daggerR,
      wristL,
      wristR,
      hiltL: aL.hilt,
      tipL: aL.tip,
      hiltR: aR.hilt,
      tipR: aR.tip,
      parts: [legR, legL, armR, daggerR, cloak, earL, head, earR, armL, daggerL]
    };
  }

  public update(state: V4ExplorationState, dt: number): void {
    const h = state.hero;
    const t = state.time;

    // Reset ribbon history cleanly on form change or teleport
    if (h.form !== this.lastForm || Math.abs(h.x - this.lastX) > 3.5) {
      this.ribbonMain.reset();
      this.ribbonOff.reset();
      this.lastForm = h.form;
    }
    this.lastX = h.x;

    this.root.position.set(h.x, h.y, 0.25);
    this.root.scale.x = h.facing;

    this.formA.group.visible = h.form === 'moonlit';
    this.formB.group.visible = h.form === 'fox';
    this.formC.group.visible = h.form === 'knight';

    const speedRatio = Math.min(1, Math.abs(h.vx) / 6.8);
    const cyc = h.runCycle;

    // --- Target Pose Kinematics (silky, expressive Ori animations!) ---
    let tTilt = 0;
    let tBob = Math.sin(t * 2.5) * 0.04;
    let tSquash = 1 + Math.sin(t * 2.5) * 0.025;
    let tHead = Math.sin(t * 1.9) * 0.04;
    let tLegL = 0;
    let tLegR = 0;
    let tArmL = 0.08 + Math.sin(t * 2.2) * 0.05;
    let tArmR = -0.06 - Math.sin(t * 2.2) * 0.04;
    // Rest diagonal blade carry angle (+Y straight up -> ~ -1.85 rad points gracefully forward-down)
    let tSword = h.form === 'fox' ? -1.45 : -2.05;
    let tOffDagger = -1.65;
    let emitMain = false;
    let emitOff = false;

    if (h.action === 'run') {
      tTilt = -0.17 * speedRatio;
      tBob = Math.abs(Math.sin(cyc)) * 0.14;
      tSquash = 1 + Math.sin(cyc * 2) * 0.045;
      tHead = 0.1 + Math.sin(cyc * 2) * 0.05;
      tLegL = Math.sin(cyc) * 0.62 * speedRatio;
      tLegR = -Math.sin(cyc) * 0.62 * speedRatio;
      tArmL = -Math.sin(cyc) * 0.44 * speedRatio + 0.15;
      tArmR = Math.sin(cyc) * 0.44 * speedRatio - 0.12;
      tSword = (h.form === 'fox' ? -1.75 : -2.45) + Math.sin(cyc) * 0.14;
      tOffDagger = -2.2 - Math.sin(cyc) * 0.16;
    } else if (h.action === 'jump' || h.action === 'double_jump') {
      tTilt = -0.18;
      tBob = 0.08;
      tSquash = 1.1;
      tHead = 0.12;
      tLegL = 0.48;
      tLegR = -0.34;
      tArmL = 0.45;
      tArmR = -0.52;
      tSword = -1.95;
      tOffDagger = -1.8;
    } else if (h.action === 'fall') {
      tTilt = 0.08;
      tBob = 0.04;
      tSquash = 0.96;
      tHead = -0.1;
      tLegL = -0.28;
      tLegR = 0.36;
      tArmL = 0.85;
      tArmR = -0.65;
      tSword = -2.35;
      tOffDagger = -2.0;
    } else if (h.action === 'land') {
      tTilt = -0.14;
      tBob = -0.12;
      tSquash = 0.84;
      tHead = -0.08;
      tLegL = 0.25;
      tLegR = -0.22;
      tArmL = -0.2;
      tArmR = 0.25;
      tSword = -2.2;
    } else if (h.action === 'dash') {
      tTilt = -0.44;
      tBob = -0.06;
      tSquash = 0.88;
      tHead = 0.28;
      tLegL = -0.78;
      tLegR = -0.48;
      tArmL = -0.72;
      tArmR = -0.85;
      tSword = -2.65;
      tOffDagger = -2.65;
      emitMain = true;
    } else if (h.action === 'attack1' || h.action === 'attack2' || h.action === 'attack3' || h.action === 'skill1') {
      const p = h.attackProgress;
      const isUp = h.action === 'attack2';
      const isHeavy = h.action === 'attack3' || h.action === 'skill1';
      if (h.attackPhase === 'anticipation') {
        const k = Math.min(1, p / 0.2);
        // Dramatic heroic wind-up pulling blade high behind shoulder
        tTilt = isUp ? 0.14 * k : 0.22 * k;
        tBob = -0.05 * k;
        tSquash = 0.92;
        tArmL = isUp ? -0.95 * k : 1.95 * k;
        tArmR = isUp ? 0.65 : -0.85;
        tSword = isUp ? -2.35 : 0.55;
        tOffDagger = isHeavy ? 1.05 : -1.25;
        tLegL = 0.35;
        tLegR = -0.42;
      } else if (h.attackPhase === 'swing') {
        const sp = Math.min(1, (p - 0.18) / 0.36);
        const ease = 1 - Math.pow(1 - sp, 3);
        // Whip sword forward-right in front of hero so blade & glowing crescent ribbon read vividly!
        tTilt = isUp ? -0.2 : -0.32;
        tBob = isUp ? 0.08 : -0.02;
        tSquash = 1.06;
        tArmL = isUp ? -0.95 + ease * 2.15 : 1.85 - ease * 1.95;
        tArmR = isUp ? -0.8 : 0.85 - ease * 1.95;
        tSword = isUp ? -2.3 + ease * 2.15 : 0.5 - ease * 2.05;
        tOffDagger = -0.35 - ease * 1.65;
        tLegL = -0.48;
        tLegR = 0.44;
        emitMain = true;
        emitOff = h.form === 'knight';
      } else {
        tTilt = -0.15;
        tBob = -0.02;
        tArmL = isUp ? 0.85 : -0.18;
        tSword = isUp ? 0.2 : -1.48;
        tOffDagger = -1.95;
        tLegL = -0.25;
        tLegR = 0.28;
      }
    }

    // Double-jump graceful 360° flip
    const spin = h.doubleJumpSpin > 0 ? h.doubleJumpSpin : 0;

    // Exponential damping (even snappier during active swings so blades whip!)
    const stiff = h.attackPhase === 'swing' ? 28 : h.attackPhase === 'anticipation' ? 18 : 13;
    this.bodyTilt = damp(this.bodyTilt, tTilt, stiff, dt);
    this.bodySquash = damp(this.bodySquash, tSquash, 12, dt);
    this.bobY = damp(this.bobY, tBob, 14, dt);
    this.headRot = damp(this.headRot, tHead, 11, dt);
    this.legLRot = damp(this.legLRot, tLegL, 16, dt);
    this.legRRot = damp(this.legRRot, tLegR, 16, dt);
    this.armLRot = damp(this.armLRot, tArmL, stiff, dt);
    this.armRRot = damp(this.armRRot, tArmR, stiff, dt);
    this.swordRot = damp(this.swordRot, tSword, stiff + 6, dt);
    this.offDaggerRot = damp(this.offDaggerRot, tOffDagger, stiff + 4, dt);

    // Secondary physics lag on ears & tail driven by real horizontal speed
    const targetLag = Math.max(-0.45, Math.min(0.45, -h.vx * h.facing * 0.045));
    this.earLag = damp(this.earLag, targetLag + Math.sin(t * 3.1) * 0.045, 7, dt);
    this.tailLag = damp(this.tailLag, targetLag * 1.4, 5.5, dt);

    // Gentle blinking cadence
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.isBlinking = !this.isBlinking;
      this.blinkTimer = this.isBlinking ? 0.11 : 2.6 + Math.sin(t * 1.7) * 1.1;
    }

    const hitTint = h.hitFlashTimer > 0 ? 0xffb4b4 : h.formFlashTimer > 0 ? 0xa5f3fc : 0xffffff;
    const isSwingGlow = h.attackPhase === 'swing';

    if (h.form === 'moonlit') {
      const r = this.formA;
      r.pelvis.position.y = r.basePelvisY + this.bobY;
      r.pelvis.rotation.z = this.bodyTilt - spin;
      r.torso.pivot.scale.set(1 / Math.sqrt(Math.max(0.75, this.bodySquash)), this.bodySquash, 1);
      r.head.pivot.rotation.z = this.headRot - this.bodyTilt * 0.35;
      r.earL.pivot.rotation.z = this.earLag;
      r.earR.pivot.rotation.z = this.earLag * 0.85;
      r.legL.pivot.rotation.z = this.legLRot;
      r.legR.pivot.rotation.z = this.legRRot;
      r.legL.applyLimbFlex(Math.sin(cyc) * 0.055 * speedRatio);
      r.legR.applyLimbFlex(-Math.sin(cyc) * 0.055 * speedRatio);
      r.armL.pivot.rotation.z = this.armLRot;
      r.armR.pivot.rotation.z = this.armRRot;
      r.sword.pivot.rotation.z = this.swordRot;
      r.tail.applyHorizontalWave(true, 0.095, 3.8, t * 4.2, 0.08 + h.vy * -0.012, this.tailLag * 0.45);

      for (const p of r.parts) {
        if (p === r.legR || p === r.armR || p === r.earR) p.setTintAndOpacity(hitTint === 0xffffff ? 0xd4e2ee : hitTint, 1);
        else p.setTintAndOpacity(hitTint, 1);
      }

      // Wisp companion orbits gracefully behind Moonlit shoulder
      this.wispMesh.visible = true;
      this.wispMesh.position.set(
        -0.95 + Math.sin(t * 2.1) * 0.22,
        2.35 + Math.cos(t * 3.0) * 0.22,
        0.15
      );
      this.wispMesh.scale.setScalar(0.9 + Math.sin(t * 5.2) * 0.14);

      this.ribbonMain.setColor(isSwingGlow && h.action === 'skill1' ? 0xfde047 : 0x67e8f9);
      this.ribbonMain.update(r.hiltAnchor, r.tipAnchor, emitMain, dt);
      this.ribbonOff.update(r.hiltAnchor, r.tipAnchor, false, dt);
    } else if (h.form === 'fox') {
      const r = this.formB;
      r.pelvis.position.y = r.basePelvisY + this.bobY;
      r.pelvis.rotation.z = this.bodyTilt - spin;
      r.torso.pivot.scale.set(1 / Math.sqrt(Math.max(0.75, this.bodySquash)), this.bodySquash, 1);
      r.head.pivot.rotation.z = this.headRot - this.bodyTilt * 0.35;
      r.earL.pivot.rotation.z = this.earLag * 1.1;
      r.earR.pivot.rotation.z = this.earLag;
      r.legL.pivot.rotation.z = this.legLRot;
      r.legR.pivot.rotation.z = this.legRRot;
      r.legL.applyLimbFlex(Math.sin(cyc) * 0.06 * speedRatio);
      r.legR.applyLimbFlex(-Math.sin(cyc) * 0.06 * speedRatio);
      r.armL.pivot.rotation.z = this.armLRot;
      r.armR.pivot.rotation.z = this.armRRot;
      r.sword.pivot.rotation.z = this.swordRot;
      // Billowing silky Live2D scarf & fluffy tail!
      r.scarfTail.applyHorizontalWave(true, 0.12 + speedRatio * 0.09, 5.2, t * 6.5, -0.04 + h.vy * -0.02, this.tailLag * 0.55);
      r.tail.applyHorizontalWave(true, 0.11 + speedRatio * 0.07, 4.0, t * 4.8, 0.05 + h.vy * -0.015, this.tailLag * 0.4);

      for (const p of r.parts) {
        if (p === r.legR || p === r.armR || p === r.earL) p.setTintAndOpacity(hitTint === 0xffffff ? 0xd4e2ee : hitTint, 1);
        else p.setTintAndOpacity(hitTint, 1);
      }

      this.wispMesh.visible = false;
      this.ribbonMain.setColor(0x38bdf8);
      this.ribbonMain.update(r.hiltAnchor, r.tipAnchor, emitMain, dt);
      this.ribbonOff.update(r.hiltAnchor, r.tipAnchor, false, dt);
    } else {
      const r = this.formC;
      r.pelvis.position.y = r.basePelvisY + this.bobY;
      r.pelvis.rotation.z = this.bodyTilt - spin;
      r.head.pivot.rotation.z = this.headRot - this.bodyTilt * 0.35;
      r.earL.pivot.rotation.z = this.earLag;
      r.earR.pivot.rotation.z = this.earLag * 0.9;
      r.legL.pivot.rotation.z = this.legLRot * 0.85;
      r.legR.pivot.rotation.z = this.legRRot * 0.85;
      r.armL.pivot.rotation.z = this.armLRot;
      r.armR.pivot.rotation.z = this.armRRot;
      r.daggerL.pivot.rotation.z = this.swordRot;
      r.daggerR.pivot.rotation.z = this.offDaggerRot;
      // Fluttering Live2D leaf cloak hem!
      r.cloak.applyVerticalWave(0.055 + speedRatio * 0.06, 4.2, t * 5.0, this.tailLag * 0.55, 0.04);

      for (const p of r.parts) {
        if (p === r.legR || p === r.armR) p.setTintAndOpacity(hitTint === 0xffffff ? 0xd6e8df : hitTint, 1);
        else p.setTintAndOpacity(hitTint, 1);
      }

      this.wispMesh.visible = false;
      this.ribbonMain.setColor(0x34d399);
      this.ribbonOff.setColor(0x6ee7b7);
      this.ribbonMain.update(r.hiltL, r.tipL, emitMain, dt);
      this.ribbonOff.update(r.hiltR, r.tipR, emitOff, dt);
    }

    // Subtle soft eyelid blink cue (zero harsh box)
    (this.blinkEyes.material as THREE.MeshBasicMaterial).opacity = this.isBlinking ? 0.55 : 0.0;
    this.blinkEyes.position.set(0.14, 2.02 + this.bobY, 0.14);
  }

  public dispose(): void {
    for (const p of this.formA.parts) p.dispose();
    for (const p of this.formB.parts) p.dispose();
    for (const p of this.formC.parts) p.dispose();
    for (const t of Object.values(this.texMap)) t.dispose();
    this.ribbonMain.dispose();
    this.ribbonOff.dispose();
  }
}
