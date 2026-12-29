import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { V4ExplorationState, V4FormId, V4WolfEnemy } from '../domain/explorationTypes';
import { DynamicBladeRibbon } from './spineRigUtils';

/**
 * Adds a subtle Ori-inspired Fresnel rim-glow onto a Three.js MeshStandardMaterial
 * while keeping artist-sculpted Sketchfab textures sharp and rich (never washed out!).
 */
function enhancePainterlyMaterial(
  mat: THREE.MeshStandardMaterial,
  rimColorHex: number,
  rimStrength = 0.26
): void {
  const rimCol = new THREE.Color(rimColorHex);
  mat.userData.oriBaseEmissive = mat.emissive.clone();
  mat.userData.oriBaseEmissiveIntensity = mat.emissiveIntensity;
  mat.roughness = Math.min(0.82, Math.max(0.35, mat.roughness));
  mat.metalness = Math.min(0.18, mat.metalness);
  mat.customProgramCacheKey = () => `ori_v7_fresnel_${rimColorHex.toString(16)}_${rimStrength.toFixed(2)}`;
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
        float oriRim = pow( 1.0 - clamp( abs( dot( oriN, oriV ) ), 0.0, 1.0 ), 2.6 );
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
  ribbonHilt: THREE.Object3D;
  ribbonTip: THREE.Object3D;
  isPhoenix: boolean;
}

const HERO_GLB_FILES: Record<
  V4FormId,
  {
    file: string;
    rimHex: number;
    glowHex: number;
    baseEmissiveHex: number;
    baseEmissiveIntensity: number;
    rimStrength: number;
    isPhoenix: boolean;
    scale: number;
  }
> = {
  moonlit: {
    file: 'hero_kai_moonlit.glb',
    rimHex: 0x9ef7ff,
    glowHex: 0x67e8f9,
    baseEmissiveHex: 0x4594ad,
    baseEmissiveIntensity: 0.34,
    rimStrength: 0.56,
    isPhoenix: false,
    scale: 0.98
  },
  fox: {
    file: 'hero_phoenix_moonlit.glb',
    rimHex: 0xbef6ff,
    glowHex: 0x7dd3fc,
    baseEmissiveHex: 0x64b6cf,
    baseEmissiveIntensity: 0.42,
    rimStrength: 0.58,
    isPhoenix: true,
    scale: 1.04
  },
  knight: {
    file: 'hero_kai_verdant.glb',
    rimHex: 0x8ef5c8,
    glowHex: 0x34d399,
    baseEmissiveHex: 0x32a874,
    baseEmissiveIntensity: 0.30,
    rimStrength: 0.52,
    isPhoenix: false,
    scale: 0.98
  }
};

function findActionName(actions: Record<string, THREE.AnimationAction>, preferred: string[]): string | null {
  const keys = Object.keys(actions);
  for (const name of preferred) {
    if (actions[name]) return name;
  }
  for (const name of preferred) {
    const lower = name.toLowerCase();
    const match = keys.find((k) => k.toLowerCase().includes(lower));
    if (match) return match;
  }
  return keys[0] ?? null;
}

function crossFadeAction(
  rig: LoadedCharacterRig,
  targetName: string | null,
  fadeSec: number,
  loopOnce = false
): void {
  if (!targetName) return;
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
 * V7.0 Artist-Sculpted Sketchfab 3D Hero Rigs:
 *  - Form [1] Nguyệt Linh: KAI Moonlit Spirit (41 Mixamo bones, 8 clips)
 *  - Form [2] Phượng Linh: Recolored Moonlit Silver Phoenix (89 bones, continuous wing-flap flight)
 *  - Form [3] Hộ Vệ Rừng: KAI Verdant Guardian (emerald armor variant, 8 clips)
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
      const cfg = HERO_GLB_FILES[fid];
      loader.load(
        `${baseUrl}assets/v7/models/${cfg.file}`,
        (gltf: GLTF) => {
          const model = gltf.scene;
          model.scale.setScalar(cfg.scale);

          const mats: THREE.MeshStandardMaterial[] = [];
          model.traverse((obj) => {
            if (obj instanceof THREE.Mesh) {
              obj.castShadow = false;
              obj.receiveShadow = false;
              obj.renderOrder = 16;
              const list = Array.isArray(obj.material) ? obj.material : [obj.material];
              const cloned = list.map((m) => {
                if (m instanceof THREE.MeshStandardMaterial) {
                  const c = m.clone();
                  if (cfg.isPhoenix) {
                    c.side = THREE.DoubleSide;
                    c.transparent = true;
                    c.alphaTest = 0.22;
                    c.depthWrite = true;
                  } else {
                    c.emissive.setHex(cfg.baseEmissiveHex);
                    c.emissiveMap = c.map;
                    c.emissiveIntensity = cfg.baseEmissiveIntensity;
                  }
                  enhancePainterlyMaterial(c, cfg.rimHex, cfg.rimStrength);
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

          // Locate expressive attachment bones for glowing action ribbons
          let ribbonHilt: THREE.Object3D | null = null;
          let ribbonTip: THREE.Object3D | null = null;
          model.traverse((obj) => {
            if (cfg.isPhoenix) {
              if (obj.name.includes('B_Tail_3')) ribbonHilt = obj;
              if (obj.name.includes('B_Tail_5')) ribbonTip = obj;
            } else {
              if (obj.name.includes('RightForeArm')) ribbonHilt = obj;
              if (obj.name.includes('RightHandIndex') || obj.name === 'mixamorigRightHand') ribbonTip = obj;
            }
          });

          if (!ribbonHilt || !ribbonTip) {
            const fallbackHilt = new THREE.Object3D();
            fallbackHilt.position.set(0.35, 0.95, 0.15);
            const fallbackTip = new THREE.Object3D();
            fallbackTip.position.set(0.95, 1.15, 0.25);
            model.add(fallbackHilt, fallbackTip);
            ribbonHilt = fallbackHilt;
            ribbonTip = fallbackTip;
          }

          const rig: LoadedCharacterRig = {
            scene: model,
            mixer,
            actions,
            currentActionName: '',
            materials: mats,
            ribbonHilt,
            ribbonTip,
            isPhoenix: cfg.isPhoenix
          };

          const initialClip = cfg.isPhoenix
            ? findActionName(actions, ['Take 001', 'Take'])
            : findActionName(actions, ['Idle']);
          crossFadeAction(rig, initialClip, 0.01);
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
    const cfg = HERO_GLB_FILES[h.form];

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
      this.jumpRing.position.set(h.x, h.y + 0.25, 0.3);
      this.jumpRing.scale.setScalar(0.5);
      this.jumpRing.visible = true;
      (this.jumpRing.material as THREE.MeshBasicMaterial).color.setHex(cfg.glowHex);
    }
    this.wasDoubleJump = isDouble;

    if (this.jumpRingAge < 0.42) {
      this.jumpRingAge += dt;
      const u = this.jumpRingAge / 0.42;
      this.jumpRing.scale.setScalar(0.5 + u * 3.0);
      (this.jumpRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - u) * 0.9);
      this.jumpRing.visible = true;
    } else {
      this.jumpRing.visible = false;
    }

    this.root.position.set(h.x, h.y, 0.25);
    this.root.scale.x = 1;
    this.root.rotation.y = this.currentYaw;
    this.root.rotation.z = 0;

    const isAtk = h.action === 'attack1' || h.action === 'attack2' || h.action === 'attack3' || h.action === 'skill1';
    const slopePitch = h.grounded
      ? cfg.isPhoenix
        ? Math.sin(t * 2.2) * 0.04
        : h.groundSlope * 0.55 * h.facing
      : Math.max(-0.24, Math.min(0.28, h.vy * 0.022));
    const speedLean =
      h.action === 'dash'
        ? -0.22
        : h.action === 'run'
          ? cfg.isPhoenix
            ? -0.10
            : -0.05 * Math.min(1, Math.abs(h.vx) / 4.5)
          : 0;
    const targetPitch = slopePitch + speedLean;
    const pitchAlpha = 1 - Math.exp(-13 * Math.min(dt, 0.05));
    this.currentPitch += (targetPitch - this.currentPitch) * pitchAlpha;
    this.modelPivot.rotation.z = this.currentPitch;

    (['moonlit', 'fox', 'knight'] as V4FormId[]).forEach((fid) => {
      const rig = this.forms[fid];
      if (!rig) return;
      rig.scene.visible = fid === h.form;
    });

    const active = this.forms[h.form];
    if (!active) return;

    let speedMult = 1.0;
    if (active.isPhoenix) {
      // Serene hovering float above forest floor; energetic flap on run/jump/attack, graceful glide on fall!
      const hoverY = h.grounded ? 0.34 + Math.sin(t * 2.8) * 0.14 : 0.18;
      active.scene.position.y = hoverY;
      const take = findActionName(active.actions, ['Take 001', 'Take']);
      crossFadeAction(active, take, 0.08, false);
      if (isAtk || h.action === 'dash') speedMult = 1.95;
      else if (h.action === 'jump' || h.action === 'double_jump') speedMult = 1.65;
      else if (h.action === 'fall') speedMult = 0.45;
      else if (h.action === 'run') speedMult = 1.32;
      else if (h.action === 'prowl') speedMult = 1.02;
      else speedMult = 0.85;
    } else {
      active.scene.position.y = 0;
      let target: string | null = findActionName(active.actions, ['Idle']);
      let fadeSec = 0.15;
      let loopOnce = false;

      if (h.action === 'attack1') {
        target = findActionName(active.actions, ['Punch', 'Kick']);
        fadeSec = 0.05;
        loopOnce = true;
        speedMult = 1.75;
      } else if (h.action === 'attack2' || h.action === 'attack3' || h.action === 'skill1') {
        target = findActionName(active.actions, ['Kick', 'Punch']);
        fadeSec = 0.05;
        loopOnce = true;
        speedMult = 1.65;
      } else if (h.action === 'dash') {
        target = findActionName(active.actions, ['Run']);
        fadeSec = 0.05;
        speedMult = 1.85;
      } else if (h.action === 'jump' || h.action === 'double_jump' || h.action === 'fall' || h.action === 'wall_slide') {
        target = findActionName(active.actions, ['Run']);
        fadeSec = 0.08;
        speedMult = 0.42;
      } else if (h.action === 'crouch') {
        target = findActionName(active.actions, ['Pray', 'Idle']);
        fadeSec = 0.14;
        speedMult = 0.9;
      } else if (h.action === 'run') {
        target = findActionName(active.actions, ['Run']);
        fadeSec = 0.14;
        speedMult = Math.max(0.85, Math.min(1.65, Math.abs(h.vx) / 3.8));
      } else if (h.action === 'prowl') {
        target = findActionName(active.actions, ['Walk', 'Run']);
        fadeSec = 0.16;
        speedMult = Math.max(0.75, Math.min(1.6, Math.abs(h.vx) / 1.8));
      } else if (h.action === 'land') {
        target = findActionName(active.actions, ['Idle']);
        fadeSec = 0.08;
      }

      crossFadeAction(active, target, fadeSec, loopOnce);
    }

    const curAct = active.actions[active.currentActionName];
    if (curAct) curAct.setEffectiveTimeScale(speedMult);
    active.mixer.update(dt);

    // Hit/form flash emissive feedback
    const hitFlash = h.hitFlashTimer > 0;
    const formFlash = h.formFlashTimer > 0;
    for (const mat of active.materials) {
      if (hitFlash) {
        mat.emissive.setHex(0xff7a7a);
        mat.emissiveIntensity = 0.85;
      } else if (formFlash) {
        mat.emissive.setHex(cfg.glowHex);
        mat.emissiveIntensity = 0.65;
      } else {
        mat.emissive.copy(mat.userData.oriBaseEmissive as THREE.Color);
        mat.emissiveIntensity = mat.userData.oriBaseEmissiveIntensity as number;
      }
    }

    // Companion wisp orbits smoothly above Moonlit KAI
    this.wispMesh.visible = h.form === 'moonlit';
    if (this.wispMesh.visible) {
      this.wispMesh.position.set(
        -0.56 + Math.sin(t * 2.1) * 0.18,
        1.78 + Math.cos(t * 2.9) * 0.14,
        0.18
      );
      this.wispMesh.scale.setScalar(0.76 + Math.sin(t * 4.8) * 0.09);
    }

    const emitting = (isAtk && (h.attackPhase === 'swing' || h.attackProgress < 0.72)) || h.action === 'dash';
    this.ribbonMain.setColor(h.action === 'skill1' ? 0xfde047 : cfg.glowHex);
    this.ribbonMain.update(active.ribbonHilt, active.ribbonTip, emitting, dt);
    this.ribbonOff.update(active.ribbonHilt, active.ribbonTip, false, dt);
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
 * Shared loader & factory for Sketchfab Hell Wolf GLB (`wolf_hell_briar.glb`),
 * normalized directly in Three.js so untouched Bip01 bone scales stay 100% pristine!
 */
export class WolfGlbLibrary {
  private gltf: GLTF | null = null;
  private ready = false;

  constructor(baseUrl: string) {
    const loader = new GLTFLoader();
    loader.load(
      `${baseUrl}assets/v7/models/wolf_hell_briar.glb`,
      (gltf) => {
        this.gltf = gltf;
        this.ready = true;
      },
      undefined,
      (err) => {
        console.error('Failed loading wolf_hell_briar.glb:', err);
      }
    );
  }

  public isReady(): boolean {
    return this.ready;
  }

  public createInstance(scale: number): WolfGlbRig | null {
    if (!this.gltf) return null;
    const clonedScene = SkeletonUtils.clone(this.gltf.scene) as THREE.Group;
    const pivot = new THREE.Group();
    const normWrapper = new THREE.Group();
    normWrapper.add(clonedScene);
    pivot.add(normWrapper);

    // Hell Wolf's raw FBX head points along +Z in glTF Y-up -> rotate +90deg around Y to face +X right!
    normWrapper.rotation.y = Math.PI * 0.5;

    const mats: THREE.MeshStandardMaterial[] = [];
    clonedScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.renderOrder = 15;
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        const cloned = list.map((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            const c = m.clone();
            c.transparent = true;
            c.opacity = 1;
            enhancePainterlyMaterial(c, 0xb975ff, 0.62);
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

    const runClipName = findActionName(actions, ['Take 001', 'Take']);
    if (runClipName) {
      const act = actions[runClipName];
      act.setLoop(THREE.LoopRepeat, Infinity);
      act.play();
    }
    mixer.update(0.05);

    // Auto-normalize height to ~1.48m * scale & ground paws at y = 0 cleanly!
    normWrapper.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clonedScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const rawH = size.y > 0.05 ? size.y : 1.0;
    const normS = (1.48 * scale) / rawH;
    // Also guard against overly wide/tiny meshes if SkinnedMesh bounding box falls back to rest pose
    const safeS = Math.max(0.0005, Math.min(8.0, normS));
    normWrapper.scale.setScalar(safeS);
    normWrapper.position.set(
      -center.z * safeS,
      -box.min.y * safeS,
      center.x * safeS
    );

    const loaded: LoadedCharacterRig = {
      scene: pivot,
      mixer,
      actions,
      currentActionName: runClipName ?? '',
      materials: mats,
      ribbonHilt: pivot,
      ribbonTip: pivot,
      isPhoenix: false
    };
    return new WolfGlbRig(loaded);
  }
}

export class WolfGlbRig {
  public readonly group = new THREE.Group();
  private readonly rig: LoadedCharacterRig;
  private currentYaw = 0;
  private yawInitialized = false;
  private currentPitch = 0;
  private timeAcc = 0;

  constructor(rig: LoadedCharacterRig) {
    this.rig = rig;
    this.group.add(rig.scene);
  }

  public update(w: V4WolfEnemy, dt: number): void {
    this.timeAcc += dt;
    const targetYaw = w.facing >= 0 ? 0 : Math.PI;
    if (!this.yawInitialized) {
      this.currentYaw = targetYaw;
      this.yawInitialized = true;
    } else {
      const alpha = 1 - Math.exp(-14 * Math.min(dt, 0.05));
      this.currentYaw += (targetYaw - this.currentYaw) * alpha;
    }
    this.group.rotation.y = this.currentYaw;

    // Expressive animation pacing + crouch/lunge/recoil body language from Hell Wolf's crisp Run cycle
    let speed = 0.14;
    let targetPitch = 0;
    let squashY = 1 + Math.sin(this.timeAcc * 3.0) * 0.025;

    if (w.aiState === 'stagger') {
      speed = 0.08;
      targetPitch = 0.24;
      squashY = 0.94;
    } else if (w.aiState === 'windup') {
      speed = 0.22;
      targetPitch = -0.16;
      squashY = 0.84;
    } else if (w.aiState === 'lunge') {
      speed = 1.55;
      targetPitch = 0.10;
      squashY = 0.98;
    } else if (w.aiState === 'chase') {
      speed = 1.18;
      targetPitch = -0.04;
      squashY = 1.0;
    } else if (w.aiState === 'patrol' && Math.abs(w.vx) > 0.25) {
      speed = 0.56;
      squashY = 1.0;
    }

    const pAlpha = 1 - Math.exp(-12 * Math.min(dt, 0.05));
    this.currentPitch += (targetPitch - this.currentPitch) * pAlpha;
    this.rig.scene.rotation.z = this.currentPitch;
    this.rig.scene.scale.y += (squashY - this.rig.scene.scale.y) * pAlpha;

    const act = this.rig.actions[this.rig.currentActionName];
    if (act) act.setEffectiveTimeScale(speed);
    this.rig.mixer.update(dt);

    const alpha = w.alive ? 1 : Math.max(0, w.dissolveTimer);
    for (const mat of this.rig.materials) {
      mat.opacity = alpha;
      if (w.hitFlashTimer > 0) {
        mat.emissive.setHex(0xff9494);
        mat.emissiveIntensity = 1.05;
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
