import * as THREE from 'three';
import type { V4WolfEnemy } from '../domain/explorationTypes';
import type { SpinePartKey } from './spineManifest';
import {
  DeformableSpriteMesh,
  damp,
  getSpineSpec,
  loadSpineTextureMap
} from './spineRigUtils';

export const WOLF_PART_KEYS: SpinePartKey[] = [
  'w_tail', 'w_leg_br', 'w_leg_fr', 'w_torso', 'w_leg_bl', 'w_leg_fl', 'w_head'
];

export function loadWolfSpineTextures(loader: THREE.TextureLoader, baseUrl: string): Record<SpinePartKey, THREE.Texture> {
  return loadSpineTextureMap(loader, baseUrl, WOLF_PART_KEYS);
}

/**
 * 7-part articulated Spine/Live2D painted Shadow Briar Wolf rig.
 * Uses the Owner-approved hand-painted `monster_briar.png` sliced into:
 *   - 4 independent striding legs (far pair depth-shaded for true 3D layering)
 *   - Breathing/arching briar torso
 *   - Roaring/lunging horned head
 *   - Sinuous Live2D vertex-deforming briar tail
 */
export class WolfSpineRig {
  public readonly group = new THREE.Group();
  private readonly torsoPivot = new THREE.Group();
  private readonly baseTorsoY: number;

  private readonly tail: DeformableSpriteMesh;
  private readonly legBR: DeformableSpriteMesh;
  private readonly legFR: DeformableSpriteMesh;
  private readonly torso: DeformableSpriteMesh;
  private readonly legBL: DeformableSpriteMesh;
  private readonly legFL: DeformableSpriteMesh;
  private readonly head: DeformableSpriteMesh;
  private readonly eyeGlow: THREE.Mesh;
  private readonly parts: DeformableSpriteMesh[];

  private pitch = 0;
  private crouchY = 0;
  private headPitch = 0;
  private legFLRot = 0;
  private legFRRot = 0;
  private legBLRot = 0;
  private legBRRot = 0;

  constructor(
    texMap: Record<SpinePartKey, THREE.Texture>,
    scale: number,
    wispTex: THREE.Texture
  ) {
    const px = 0.006 * scale; // ~3.8m long wolf, Alpha 1.32x larger!
    const torsoSpec = getSpineSpec('w_torso');
    const footY = 350;
    this.baseTorsoY = (footY - torsoSpec.pivotSrcY) * px;

    this.torsoPivot.position.set(0, this.baseTorsoY, 0);
    this.group.add(this.torsoPivot);

    const mk = (k: SpinePartKey, order: number, sx = 2, sy = 2, tint = 0xffffff) =>
      new DeformableSpriteMesh(getSpineSpec(k), texMap[k], px, order, sx, sy, tint);

    this.tail = mk('w_tail', 5, 7, 3);
    this.legBR = mk('w_leg_br', 6, 2, 4, 0xb8c2d8);
    this.legFR = mk('w_leg_fr', 7, 2, 4, 0xb8c2d8);
    this.torso = mk('w_torso', 8, 3, 2);
    this.legBL = mk('w_leg_bl', 9, 2, 4);
    this.legFL = mk('w_leg_fl', 10, 2, 4);
    this.head = mk('w_head', 11, 2, 2);

    this.tail.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.05);
    this.legBR.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.04);
    this.legFR.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, -0.03);
    this.torso.pivot.position.set(0, 0, 0);
    this.legBL.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.02);
    this.legFL.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.03);
    this.head.attachAtSrcCoords(torsoSpec.pivotSrcX, torsoSpec.pivotSrcY, px, 0.05);

    // Subtle luminous violet eye telegraph flare when winding up to lunge!
    this.eyeGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.65 * scale, 0.65 * scale),
      new THREE.MeshBasicMaterial({
        map: wispTex,
        color: 0xe879f9,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.eyeGlow.position.set((570 - 484) * px, (148 - 166) * px, 0.08);
    this.eyeGlow.renderOrder = 14;
    this.head.pivot.add(this.eyeGlow);

    this.torsoPivot.add(
      this.tail.pivot,
      this.legBR.pivot,
      this.legFR.pivot,
      this.torso.pivot,
      this.legBL.pivot,
      this.legFL.pivot,
      this.head.pivot
    );

    this.parts = [this.tail, this.legBR, this.legFR, this.torso, this.legBL, this.legFL, this.head];
  }

  public update(w: V4WolfEnemy, dt: number): void {
    const t = w.animTime;
    const cyc = w.walkCycle;
    const moveRatio = Math.min(1, Math.abs(w.vx) / 3.0);

    let tPitch = Math.sin(t * 2.2) * 0.015;
    let tCrouch = Math.sin(t * 2.2) * 0.03;
    let tHead = Math.sin(t * 2.4) * 0.04;
    let tFL = 0;
    let tFR = 0;
    let tBL = 0;
    let tBR = 0;
    let flare = 0.28 + Math.sin(t * 4.5) * 0.08;

    if (w.aiState === 'windup') {
      // Clear menacing telegraph crouch before lunging!
      tPitch = 0.14;
      tCrouch = -0.22;
      tHead = -0.26;
      tFL = -0.35;
      tFR = -0.22;
      tBL = 0.34;
      tBR = 0.26;
      flare = 1.0;
    } else if (w.aiState === 'lunge') {
      tPitch = -0.16;
      tCrouch = 0.12;
      tHead = 0.18;
      tFL = 0.72;
      tFR = 0.52;
      tBL = -0.78;
      tBR = -0.58;
      flare = 0.85;
    } else if (w.aiState === 'stagger') {
      tPitch = 0.2;
      tCrouch = -0.05;
      tHead = 0.32;
      tFL = -0.28;
      tBL = 0.2;
    } else if (moveRatio > 0.1) {
      // Genuine quadrupedal gait cycle!
      const amp = 0.42 * moveRatio;
      tFL = Math.sin(cyc) * amp;
      tBR = Math.sin(cyc + 0.38) * amp * 0.9;
      tFR = Math.sin(cyc + Math.PI) * amp;
      tBL = Math.sin(cyc + Math.PI + 0.38) * amp * 0.9;
      tCrouch = Math.abs(Math.sin(cyc * 2)) * 0.09 * moveRatio;
      tPitch = Math.sin(cyc) * 0.045 * moveRatio;
      tHead = -Math.sin(cyc * 2) * 0.05 * moveRatio;
    }

    this.pitch = damp(this.pitch, tPitch, 11, dt);
    this.crouchY = damp(this.crouchY, tCrouch, 12, dt);
    this.headPitch = damp(this.headPitch, tHead, 12, dt);
    this.legFLRot = damp(this.legFLRot, tFL, 14, dt);
    this.legFRRot = damp(this.legFRRot, tFR, 14, dt);
    this.legBLRot = damp(this.legBLRot, tBL, 14, dt);
    this.legBRRot = damp(this.legBRRot, tBR, 14, dt);

    this.group.scale.x = w.facing;
    this.torsoPivot.position.y = this.baseTorsoY + this.crouchY;
    this.torsoPivot.rotation.z = this.pitch;
    this.head.pivot.rotation.z = this.headPitch;

    this.legFL.pivot.rotation.z = this.legFLRot;
    this.legFR.pivot.rotation.z = this.legFRRot;
    this.legBL.pivot.rotation.z = this.legBLRot;
    this.legBR.pivot.rotation.z = this.legBRRot;

    // Live2D sinuous briar tail wave!
    this.tail.applyHorizontalWave(true, 0.14 + moveRatio * 0.08, 3.8, t * 4.2, -0.05 + (w.aiState === 'windup' ? -0.14 : 0));

    const alpha = w.alive ? 1 : Math.max(0, w.dissolveTimer);
    const hitTint = w.hitFlashTimer > 0 ? 0xf5d0fe : w.isAlpha ? 0xf5effa : 0xffffff;
    for (const p of this.parts) {
      const isFar = p === this.legBR || p === this.legFR;
      const tint = hitTint === 0xffffff && isFar ? 0xb4bdd2 : hitTint;
      p.setTintAndOpacity(tint, alpha);
    }
    (this.eyeGlow.material as THREE.MeshBasicMaterial).opacity = flare * alpha;
  }

  public dispose(): void {
    for (const p of this.parts) p.dispose();
    (this.eyeGlow.material as THREE.Material).dispose();
    this.eyeGlow.geometry.dispose();
  }
}
