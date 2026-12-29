import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { V4ExplorationState, V4FormId, V4WolfEnemy } from '../domain/explorationTypes';
import { DynamicBladeRibbon } from './spineRigUtils';

/**
 * Adds a soft Ori-inspired Fresnel rim-glow onto a Three.js MeshStandardMaterial
 * so smooth-skinned Blender 3D characters blend magically into the 2D painted chiaroscuro forest!
 */
function enhancePainterlyMaterial(
  mat: THREE.MeshStandardMaterial,
  rimColorHex: number,
  rimStrength = 0.72
): void {
  const rimCol = new THREE.Color(rimColorHex);
  mat.userData.oriBaseEmissive = mat.emissive.clone();
  mat.userData.oriBaseEmissiveIntensity = mat.emissiveIntensity;
  mat.roughness = Math.min(0.78, Math.max(0.28, mat.roughness));
  mat.metalness = 0.04;
  mat.customProgramCacheKey = () => `ori_fresnel_${rimColorHex.toString(16)}_${rimStrength.toFixed(2)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = { value: rimCol };
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.fragmentShader =
      `uniform vec3 uRimColor;\nuniform float uRimStrength;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `
        #include <emissivemap_fragment>
        vec3 oriN = normalize( vNormal );
        vec3 oriV = normalize( vViewPosition );
        float oriRim = pow( 1.0 - clamp( abs( dot( oriN, oriV ) ), 0.0, 1.0 ), 2.2 );
        totalEmissiveRadiance += uRimColor * oriRim * uRimStrength;
        `
      );
  };
  mat.needsUpdate = true;
}

interface LoadedCharacterRig {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  currentActionName: string;
  materials: THREE.MeshStandardMaterial[];
  tailHiltBone: THREE.Object3D;
  tailTipBone: THREE.Object3D;
}

const FOX_GLB_FILES: Record<V4FormId, { file: string; rimHex: number; glowHex: number }> = {
  moonlit: { file: 'fox_moonlit.glb', rimHex: 0x7ef9ff, glowHex: 0x67e8f9 },
  fox: { file: 'fox_frost.glb', rimHex: 0x60c6ff, glowHex: 0x38bdf8 },
  knight: { file: 'fox_verdant.glb', rimHex: 0x6ee7b7, glowHex: 0x34d399 }
};

function crossFadeAction(rig: LoadedCharacterRig, targetName: string, fadeSec: number, loopOnce = false): void {
  const next = rig.actions[targetName];
  if (!next || rig.currentActionName === targetName) return;
  const prev = rig.actions[rig.currentActionName];

  next.reset();
  next.setEffectiveTimeScale(1);
  next.setEffectiveWeight(1);
  if (loopOnce) {
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
  } else {
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = false;
  }
  next.play();
  if (prev && prev !== next) {
    prev.crossFadeTo(next, fadeSec, false);
  }
  rig.currentActionName = targetName;
}

/**
 * V6.5 True 3D Skinned Blender Spirit Fox Rig (`fox_{moonlit,frost,verdant}.glb`):
 *  - Smooth Subsurf 3D mesh with 26-29 bones & 10 step=1 (30fps) 2-Bone IK NLA clips
 *  - Packed 512x512 silky fur brushstroke & Ori rune UV textures
 *  - Real-time `THREE.AnimationMixer` crossFadeTo blending + smooth damped 3D yaw turnaround
 *  - Inner `modelPivot` pitch/slope decoupling + Ori Fresnel rim-glow + real 3D tail-bone ribbon!
 */
export class FoxGlbRig {
  public readonly root = new THREE.Group();
  public readonly modelPivot = new THREE.Group();
  public readonly ribbonMain: DynamicBladeRibbon;
  public readonly ribbonOff: DynamicBladeRibbon;

  private readonly forms: Partial<Record<V4FormId, LoadedCharacterRig>> = {};
  private readonly wispMesh: THREE.Mesh;
  private readonly jumpRing: THREE.Mesh;
  private jumpRingAge = 99;
  private wasDoubleJump = false;
  private lastForm: V4FormId = 'moonlit';
  private lastX = 0;
  private loadedCount = 0;
  private currentYaw = 0;
  private currentPitch = 0;
  private yawInitialized = false;

  constructor(baseUrl: string, wispTex: THREE.CanvasTexture) {
    this.root.add(this.modelPivot);
    const loader = new GLTFLoader();

    (['moonlit', 'fox', 'knight'] as V4FormId[]).forEach((fid) => {
      const cfg = FOX_GLB_FILES[fid];
      loader.load(
        `${baseUrl}assets/v6/models/${cfg.file}`,
        (gltf: GLTF) => {
          const model = gltf.scene;
          model.scale.setScalar(1.16);
          model.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = false;
              obj.receiveShadow = false;
              obj.renderOrder = 16;
            }
          });

          const mats: THREE.MeshStandardMaterial[] = [];
          model.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              const list = Array.isArray(obj.material) ? obj.material : [obj.material];
              const cloned = list.map((m) => {
                if (m instanceof THREE.MeshStandardMaterial) {
                  const c = m.clone();
                  // Keep eyes/pupils/catchlights/nose crisp & preserve silky 512x512 fur UV brushstrokes!
                  const isDetail =
                    c.name.includes('eye') ||
                    c.name.includes('spec') ||
                    c.name.includes('pupil') ||
                    c.name.includes('dark');
                  enhancePainterlyMaterial(c, cfg.rimHex, isDetail ? 0.08 : 0.34);
                  mats.push(c);
                  return c;
                }
                return m;
              });
              obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
            }
          });

          const mixer = new THREE.AnimationMixer(model);
          const actions: Record<string, THREE.AnimationAction> = {};
          for (const clip of gltf.animations) {
            actions[clip.name] = mixer.clipAction(clip);
          }

          let tailHiltBone: THREE.Object3D = model;
          let tailTipBone: THREE.Object3D = model;
          model.traverse((obj) => {
            if (obj.name === 'Tail_03') tailHiltBone = obj;
            if (obj.name === 'Tail_05') tailTipBone = obj;
          });

          const rig: LoadedCharacterRig = {
            scene: model,
            mixer,
            actions,
            currentActionName: '',
            materials: mats,
            tailHiltBone,
            tailTipBone
          };
          crossFadeAction(rig, 'Idle', 0.01);
          mixer.update(0.016);

          model.visible = fid === this.lastForm;
          this.modelPivot.add(model);
          this.forms[fid] = rig;
          this.loadedCount += 1;
        },
        undefined,
        (err) => {
          console.error(`Failed loading ${cfg.file}:`, err);
        }
      );
    });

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

    this.modelPivot.add(this.wispMesh);
    this.ribbonMain = new DynamicBladeRibbon(16, 0x67e8f9);
    this.ribbonOff = new DynamicBladeRibbon(12, 0x6ee7b7);
  }

  public isReady(): boolean {
    return this.loadedCount === 3;
  }

  public getJumpRingMesh(): THREE.Mesh {
    return this.jumpRing;
  }

  public update(state: V4ExplorationState, dt: number): void {
    const h = state.hero;
    const t = state.time;

    const targetYaw = h.facing >= 0 ? 0 : Math.PI;
    const teleported = Math.abs(h.x - this.lastX) > 3.5;
    if (h.form !== this.lastForm || teleported) {
      this.ribbonMain.reset();
      this.ribbonOff.reset();
      this.lastForm = h.form;
    }
    this.lastX = h.x;

    if (!this.yawInitialized || teleported) {
      this.currentYaw = targetYaw;
      this.yawInitialized = true;
    } else {
      const yawAlpha = 1 - Math.exp(-16 * Math.min(dt, 0.05));
      this.currentYaw += (targetYaw - this.currentYaw) * yawAlpha;
    }

    // 3D double-jump expanding air-kick ring
    const isDouble = h.action === 'double_jump';
    if (isDouble && !this.wasDoubleJump) {
      this.jumpRingAge = 0;
      this.jumpRing.position.set(h.x, h.y + 0.18, 0.3);
      this.jumpRing.scale.setScalar(0.5);
      this.jumpRing.visible = true;
      (this.jumpRing.material as THREE.MeshBasicMaterial).color.setHex(FOX_GLB_FILES[h.form].glowHex);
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
    // Smooth 3D yaw turnaround (scale.x stays +1 so normals & Fresnel lighting never invert!)
    this.root.scale.x = 1;
    this.root.rotation.y = this.currentYaw;
    this.root.rotation.z = 0;

    // Inner modelPivot handles groundSlope, subtle run lean & airborne vy pitch without gimbal fight
    const slopePitch = h.grounded ? h.groundSlope * 0.65 * h.facing : Math.max(-0.22, Math.min(0.24, h.vy * 0.018));
    const speedLean = h.grounded && h.action === 'run' ? -0.045 * Math.min(1, Math.abs(h.vx) / 4.5) : 0;
    const targetPitch = slopePitch + speedLean;
    const pitchAlpha = 1 - Math.exp(-14 * Math.min(dt, 0.05));
    this.currentPitch += (targetPitch - this.currentPitch) * pitchAlpha;
    this.modelPivot.rotation.z = this.currentPitch;

    (['moonlit', 'fox', 'knight'] as V4FormId[]).forEach((fid) => {
      const rig = this.forms[fid];
      if (!rig) return;
      rig.scene.visible = fid === h.form;
    });

    const active = this.forms[h.form];
    if (!active) return;

    const isAtk = h.action === 'attack1' || h.action === 'attack2' || h.action === 'attack3' || h.action === 'skill1';
    let targetClip = 'Idle';
    let fadeSec = 0.14;
    let loopOnce = false;
    let speedMult = 1.0;

    if (isAtk) {
      targetClip = 'Attack';
      fadeSec = 0.06;
      loopOnce = true;
      speedMult = 1.25;
    } else if (h.action === 'dash') {
      targetClip = 'Dash';
      fadeSec = 0.06;
    } else if (h.action === 'wall_slide') {
      targetClip = 'WallSlide';
      fadeSec = 0.08;
    } else if (h.action === 'jump' || h.action === 'double_jump') {
      targetClip = 'Jump';
      fadeSec = 0.07;
      loopOnce = true;
    } else if (h.action === 'fall') {
      targetClip = 'Fall';
      fadeSec = 0.12;
    } else if (h.action === 'land') {
      targetClip = 'Land';
      fadeSec = 0.06;
      loopOnce = true;
    } else if (h.action === 'crouch') {
      targetClip = 'Crouch';
      fadeSec = 0.12;
    } else if (h.action === 'run') {
      targetClip = 'Run';
      fadeSec = 0.14;
      speedMult = Math.max(0.85, Math.min(1.70, Math.abs(h.vx) / 3.4));
    } else if (h.action === 'prowl') {
      targetClip = 'Prowl';
      fadeSec = 0.16;
      speedMult = Math.max(0.75, Math.min(1.65, Math.abs(h.vx) / 1.45));
    }

    crossFadeAction(active, targetClip, fadeSec, loopOnce);
    const curAct = active.actions[active.currentActionName];
    if (curAct) curAct.setEffectiveTimeScale(speedMult);
    active.mixer.update(dt);

    // Hit/form flash emissive feedback
    const hitFlash = h.hitFlashTimer > 0;
    const formFlash = h.formFlashTimer > 0;
    for (const mat of active.materials) {
      if (hitFlash) {
        mat.emissive.setHex(0xff7a7a);
        mat.emissiveIntensity = 0.9;
      } else if (formFlash) {
        mat.emissive.setHex(FOX_GLB_FILES[h.form].glowHex);
        mat.emissiveIntensity = 0.72;
      } else {
        mat.emissive.copy(mat.userData.oriBaseEmissive as THREE.Color);
        mat.emissiveIntensity = mat.userData.oriBaseEmissiveIntensity as number;
      }
    }

    // Companion wisp orbits smoothly above Moonlit Spirit Fox
    this.wispMesh.visible = h.form === 'moonlit';
    if (this.wispMesh.visible) {
      this.wispMesh.position.set(
        -0.48 + Math.sin(t * 2.1) * 0.22,
        2.05 + Math.cos(t * 2.9) * 0.16,
        0.16
      );
      this.wispMesh.scale.setScalar(0.84 + Math.sin(t * 4.8) * 0.1);
    }

    // Real 3D tail-bone glowing ribbon trail!
    const emitting = (isAtk && (h.attackPhase === 'swing' || h.attackProgress < 0.72)) || h.action === 'dash';
    this.ribbonMain.setColor(h.action === 'skill1' ? 0xfde047 : FOX_GLB_FILES[h.form].glowHex);
    this.ribbonMain.update(active.tailHiltBone, active.tailTipBone, emitting, dt);
    this.ribbonOff.update(active.tailHiltBone, active.tailTipBone, false, dt);
  }

  public dispose(): void {
    for (const rig of Object.values(this.forms)) {
      if (!rig) continue;
      rig.mixer.stopAllAction();
      for (const m of rig.materials) m.dispose();
    }
    this.ribbonMain.dispose();
    this.ribbonOff.dispose();
    this.jumpRing.geometry.dispose();
    (this.jumpRing.material as THREE.Material).dispose();
  }
}

/**
 * Shared loader & factory for Shadow Briar Wolf GLB instances (clones via `SkeletonUtils.clone`!).
 */
export class WolfGlbLibrary {
  private gltf: GLTF | null = null;
  private ready = false;

  constructor(baseUrl: string) {
    const loader = new GLTFLoader();
    loader.load(
      `${baseUrl}assets/v6/models/wolf_briar.glb`,
      (gltf) => {
        this.gltf = gltf;
        this.ready = true;
      },
      undefined,
      (err) => {
        console.error('Failed loading wolf_briar.glb:', err);
      }
    );
  }

  public isReady(): boolean {
    return this.ready;
  }

  public createInstance(scale: number): WolfGlbRig | null {
    if (!this.gltf) return null;
    const clonedScene = SkeletonUtils.clone(this.gltf.scene) as THREE.Group;
    clonedScene.scale.setScalar(0.96 * scale);
    const mats: THREE.MeshStandardMaterial[] = [];

    clonedScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.renderOrder = 15;
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        const cloned = list.map((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            const c = m.clone();
            const isDetail = c.name.includes('eye') || c.name.includes('pupil') || c.name.includes('fang');
            c.transparent = true;
            c.opacity = 1;
            enhancePainterlyMaterial(
              c,
              c.name.includes('eye') ? 0xe879f9 : 0x8b5cf6,
              isDetail ? 0.16 : 0.50
            );
            mats.push(c);
            return c;
          }
          return m;
        });
        obj.material = Array.isArray(obj.material) ? cloned : cloned[0];
      }
    });

    const mixer = new THREE.AnimationMixer(clonedScene);
    const actions: Record<string, THREE.AnimationAction> = {};
    for (const clip of this.gltf.animations) {
      actions[clip.name] = mixer.clipAction(clip);
    }

    const loaded: LoadedCharacterRig = {
      scene: clonedScene,
      mixer,
      actions,
      currentActionName: '',
      materials: mats,
      tailHiltBone: clonedScene,
      tailTipBone: clonedScene
    };
    crossFadeAction(loaded, 'Idle', 0.01);
    mixer.update(0.016);
    return new WolfGlbRig(loaded);
  }
}

export class WolfGlbRig {
  public readonly group = new THREE.Group();
  private readonly rig: LoadedCharacterRig;
  private currentYaw = 0;
  private yawInitialized = false;

  constructor(rig: LoadedCharacterRig) {
    this.rig = rig;
    this.group.add(rig.scene);
  }

  public update(w: V4WolfEnemy, dt: number): void {
    const targetYaw = w.facing >= 0 ? 0 : Math.PI;
    if (!this.yawInitialized) {
      this.currentYaw = targetYaw;
      this.yawInitialized = true;
    } else {
      const alpha = 1 - Math.exp(-14 * Math.min(dt, 0.05));
      this.currentYaw += (targetYaw - this.currentYaw) * alpha;
    }
    this.rig.scene.scale.x = Math.abs(this.rig.scene.scale.x);
    this.group.rotation.y = this.currentYaw;

    let clip = 'Idle';
    let fade = 0.14;
    let speed = 1.0;

    if (w.aiState === 'stagger') {
      clip = 'Stagger';
      fade = 0.05;
    } else if (w.aiState === 'windup') {
      clip = 'Windup';
      fade = 0.08;
    } else if (w.aiState === 'lunge') {
      clip = 'Lunge';
      fade = 0.06;
    } else if (w.aiState === 'chase') {
      clip = 'Chase';
      fade = 0.12;
      speed = 1.15;
    } else if (w.aiState === 'patrol' && Math.abs(w.vx) > 0.25) {
      clip = 'Patrol';
      fade = 0.16;
      speed = 0.9;
    }

    crossFadeAction(this.rig, clip, fade, clip === 'Stagger' || clip === 'Windup');
    const act = this.rig.actions[this.rig.currentActionName];
    if (act) act.setEffectiveTimeScale(speed);
    this.rig.mixer.update(dt);

    const alpha = w.alive ? 1 : Math.max(0, w.dissolveTimer);
    for (const mat of this.rig.materials) {
      mat.opacity = alpha;
      if (w.hitFlashTimer > 0) {
        mat.emissive.setHex(0xff9494);
        mat.emissiveIntensity = 1.1;
      } else {
        mat.emissive.copy(mat.userData.oriBaseEmissive as THREE.Color);
        mat.emissiveIntensity = mat.userData.oriBaseEmissiveIntensity as number;
      }
    }
  }

  public dispose(): void {
    this.rig.mixer.stopAllAction();
    for (const m of this.rig.materials) m.dispose();
  }
}
