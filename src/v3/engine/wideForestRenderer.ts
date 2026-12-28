import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { V3EnemyState, V3SliceState } from '../domain/sliceTypes';
import { OriHeroRig } from './oriHeroRig';
import {
  createCrossSlashTexture,
  createFireflyTexture,
  createMoonbeamTexture,
  createMossGroundTexture,
  createSmearArcTexture,
  createSoftShadowTexture,
  createSpinRingTexture
} from './vfxTextures';

interface SwayMatRef {
  mat: THREE.ShaderMaterial;
  phase: number;
}

interface EnemyVisual {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  shadow: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  baseAspect: number;
}

function createTreeWindMaterial(tex: THREE.Texture, tint: THREE.Color, amp: number, speed: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: tex },
      uTime: { value: 0 },
      uAmp: { value: amp },
      uSpeed: { value: speed },
      uTint: { value: tint },
      uPhase: { value: 0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uAmp;
      uniform float uSpeed;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        // Gentle layered organic wind sway: roots planted solidly, top canopy & moss vines sway gracefully
        float gust = sin(uTime * uSpeed + uPhase + p.x * 0.15) * uAmp * h * h;
        float flutter = sin(uTime * uSpeed * 2.1 + uv.x * 7.0 + uv.y * 5.0 + uPhase) * uAmp * 0.25 * h;
        p.x += gust + flutter;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uTint;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(uMap, vUv);
        if (c.a < 0.04) discard;
        gl_FragColor = vec4(c.rgb * uTint, c.a);
      }
    `
  });
}

function createDamageSprite(amount: number, crit: boolean): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.font = `900 ${crit ? 54 : 44}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(4, 12, 22, 0.88)';
  ctx.strokeText(`${amount}`, 128, 48);
  ctx.fillStyle = crit ? '#fde047' : '#e0faff';
  ctx.fillText(`${amount}`, 128, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
}

export class WideForestRenderer {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private worldGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private heroRig: OriHeroRig;

  private swayMaterials: SwayMatRef[] = [];
  private fireflies: THREE.Points | null = null;
  private fireflyBase: Float32Array | null = null;
  private moonbeams: THREE.Mesh[] = [];
  private fgParallaxGroup = new THREE.Group();

  private enemyVisuals = new Map<string, EnemyVisual>();
  private slashMeshes = new Map<string, THREE.Mesh>();
  private projMeshes = new Map<string, THREE.Mesh>();
  private dmgSprites = new Map<string, THREE.Sprite>();
  private sparkPoints: THREE.Points | null = null;

  private smearTextures: Record<string, THREE.CanvasTexture>;
  private monsterTex: THREE.Texture;
  private monsterAspect = 1.77;
  private shadowTex: THREE.CanvasTexture;

  private wideMode = true;
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const baseUrl = import.meta.env?.BASE_URL ?? './';
    const loader = new THREE.TextureLoader();

    // Wide cinematic 2.5D perspective
    this.camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 120);
    this.camera.position.set(0, 4.2, 21.5);

    this.scene.background = new THREE.Color(0x06131c);
    this.scene.fog = new THREE.FogExp2(0x081a26, 0.015);
    this.scene.add(this.worldGroup);
    this.worldGroup.add(this.fxGroup);
    this.worldGroup.add(this.fgParallaxGroup);

    // Subtle balanced lighting
    this.scene.add(new THREE.HemisphereLight(0x88dfff, 0x102826, 1.0));
    const moonDir = new THREE.DirectionalLight(0xd4f2ff, 1.1);
    moonDir.position.set(6, 16, 10);
    this.scene.add(moonDir);

    // Pre-generate crisp painted VFX textures
    this.smearTextures = {
      cyan: createSmearArcTexture('#67e8f9', '#ffffff'),
      fox: createSmearArcTexture('#38bdf8', '#e0f7ff'),
      knight: createSmearArcTexture('#34d399', '#e6fffb'),
      spin: createSpinRingTexture('#67e8f9'),
      cross: createCrossSlashTexture('#34d399')
    };
    this.shadowTex = createSoftShadowTexture();

    this.monsterTex = loader.load(`${baseUrl}assets/v3/monster_briar.png`, (loaded) => {
      const img = loaded.image as { width?: number; height?: number };
      if (img.width && img.height) this.monsterAspect = img.width / img.height;
    });
    this.monsterTex.colorSpace = THREE.SRGBColorSpace;

    // Build Hero Rig
    this.heroRig = new OriHeroRig(baseUrl, this.fxGroup);
    this.worldGroup.add(this.heroRig.group);

    // Build Lush Painted Parallax Forest
    this.buildForestWorld(baseUrl, loader);
    this.initRenderer();
  }

  private buildForestWorld(baseUrl: string, loader: THREE.TextureLoader): void {
    // LAYER 0 (Z = -22): Deep panoramic moonlit forest backdrop
    const bgTex = loader.load(`${baseUrl}assets/v3/bg_forest_wide.jpg`);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    const bgMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(78, 42),
      new THREE.MeshBasicMaterial({ map: bgTex, depthWrite: false })
    );
    bgMesh.position.set(0, 7.2, -22);
    this.worldGroup.add(bgMesh);

    // Load ancient gnarled tree + props
    const treeTex = loader.load(`${baseUrl}assets/v3/tree_ancient.png`);
    treeTex.colorSpace = THREE.SRGBColorSpace;
    const fernTex = loader.load(`${baseUrl}assets/v3/prop_1.png`);
    fernTex.colorSpace = THREE.SRGBColorSpace;
    const shroomTex = loader.load(`${baseUrl}assets/v3/prop_2.png`);
    shroomTex.colorSpace = THREE.SRGBColorSpace;
    const rootTex = loader.load(`${baseUrl}assets/v3/prop_3.png`);
    rootTex.colorSpace = THREE.SRGBColorSpace;

    // LAYER 1 (Z = -9.8): Distant misty ancient trees (deep atmospheric tint)
    const farTrees: Array<[number, number, number, number]> = [
      [-23, -1.2, 16.5, 1],
      [-11.5, -1.5, 15.0, -1],
      [4.5, -1.4, 16.2, 1],
      [16.5, -1.0, 15.6, -1],
      [25, -1.2, 17.0, 1]
    ];
    farTrees.forEach(([x, y, h, flip], i) => {
      const mat = createTreeWindMaterial(treeTex, new THREE.Color(0.56, 0.74, 0.82), 0.22, 0.85);
      mat.uniforms.uPhase.value = i * 1.4;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.8 * flip, h), mat);
      mesh.position.set(x, y + h * 0.5, -9.8);
      this.worldGroup.add(mesh);
      this.swayMaterials.push({ mat, phase: i * 1.4 });
    });

    // LAYER 2 (Z = -3.8): Hero Midground majestic gnarled trees framing the clearing
    const midTrees: Array<[number, number, number, number]> = [
      [-19.5, -0.9, 15.5, 1],
      [-13.0, -0.6, 13.8, -1],
      [11.8, -0.7, 14.5, 1],
      [20.2, -0.9, 15.8, -1]
    ];
    midTrees.forEach(([x, y, h, flip], i) => {
      const mat = createTreeWindMaterial(treeTex, new THREE.Color(0.92, 0.98, 1.0), 0.28, 1.05);
      mat.uniforms.uPhase.value = i * 1.9 + 0.5;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.8 * flip, h), mat);
      mesh.position.set(x, y + h * 0.5, -3.8);
      this.worldGroup.add(mesh);
      this.swayMaterials.push({ mat, phase: i * 1.9 });
    });

    // LAYER 3 (Walkable mossy clearing floor & depth skirt — zero seams, deep moody grade)
    const groundTex = createMossGroundTexture();
    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(66, 7.6),
      new THREE.MeshBasicMaterial({ map: groundTex, transparent: true })
    );
    groundMesh.position.set(0, -3.55, 0.05);
    this.worldGroup.add(groundMesh);

    // Subtle mossy gnarled root accents nestled right along the ground lip
    const rimRoots: Array<[number, number, number]> = [
      [-16.5, 4.4, 1],
      [-8.5, 3.8, -1],
      [-0.2, 4.2, 1],
      [8.2, 3.9, -1],
      [16.5, 4.5, 1]
    ];
    for (const [rx, rw, flip] of rimRoots) {
      const rm = new THREE.Mesh(
        new THREE.PlaneGeometry(rw * flip, rw * 0.36),
        new THREE.MeshBasicMaterial({ map: rootTex, transparent: true, depthWrite: false, color: 0x8bb0ab })
      );
      rm.position.set(rx, -0.22, 0.14);
      this.worldGroup.add(rm);
    }

    // Subtle dark reflective forest water strip at bottom edge
    const waterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(66, 4.2),
      new THREE.MeshBasicMaterial({ color: 0x050e17, transparent: true, opacity: 0.9 })
    );
    waterMesh.position.set(0, -5.8, 0.6);
    this.worldGroup.add(waterMesh);

    // Elevated Mossy Fallen-Root Platforms matching sliceSim platforms 1:1
    const ledges: Array<[number, number, number]> = [
      [-8.2, 2.4, 5.8],
      [0.4, 4.2, 5.6],
      [9.8, 2.4, 5.8]
    ];
    for (const [lx, ly, lw] of ledges) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(lw, lw * 0.42),
        new THREE.MeshBasicMaterial({ map: rootTex, transparent: true, depthWrite: false })
      );
      m.position.set(lx, ly - 0.76, -0.15);
      this.worldGroup.add(m);
    }

    // Lush glowing Ferns & Bioluminescent Mushrooms framing the clearing
    const shroomPositions: Array<[number, number, number, number]> = [
      [-15.2, 0.55, 0.1, 2.5],
      [-5.6, 0.5, -0.45, 2.2],
      [3.8, 0.48, -0.4, 2.1],
      [15.8, 0.55, 0.05, 2.6]
    ];
    for (const [sx, sy, sz, sw] of shroomPositions) {
      const sm = new THREE.Mesh(
        new THREE.PlaneGeometry(sw, sw * 0.78),
        new THREE.MeshBasicMaterial({ map: shroomTex, transparent: true, depthWrite: false })
      );
      sm.position.set(sx, sy, sz);
      this.worldGroup.add(sm);
      const ml = new THREE.PointLight(0x67e8f9, 1.4, 6.2, 1.6);
      ml.position.set(sx, sy + 0.5, 1.2);
      this.worldGroup.add(ml);
    }

    const fernPositions: Array<[number, number, number, number, number]> = [
      [-17.2, 0.85, -0.7, 3.6, 1],
      [-10.2, 0.7, -0.8, 2.9, -1],
      [-1.5, 0.6, -1.0, 2.6, 1],
      [7.8, 0.7, -0.85, 3.1, -1],
      [17.5, 0.9, -0.65, 3.8, 1]
    ];
    fernPositions.forEach(([fx, fy, fz, fw, flip], i) => {
      const mat = createTreeWindMaterial(fernTex, new THREE.Color(0.95, 1.0, 1.0), 0.18, 1.5);
      mat.uniforms.uPhase.value = i * 1.1;
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(fw * flip, fw * 0.72), mat);
      fm.position.set(fx, fy, fz);
      this.worldGroup.add(fm);
      this.swayMaterials.push({ mat, phase: i * 1.1 });
    });

    // Subtle soft volumetric moonbeam shafts
    const beamTex = createMoonbeamTexture();
    const beamSpots = [-10, -1, 8.5, 16];
    beamSpots.forEach((bx, i) => {
      const bm = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 22),
        new THREE.MeshBasicMaterial({
          map: beamTex,
          color: 0xc8f2ff,
          transparent: true,
          opacity: 0.14,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      bm.position.set(bx, 7.6, -5.5 + (i % 2) * 1.4);
      bm.rotation.z = -0.26;
      this.worldGroup.add(bm);
      this.moonbeams.push(bm);
    });

    // Foreground parallax silhouettes (Z = +5.2) giving deep cinema depth
    const fgSpecs: Array<[number, number, number, number]> = [
      [-16.5, -0.8, 4.8, 1],
      [16.2, -0.9, 5.2, -1]
    ];
    fgSpecs.forEach(([x, y, size, flip], i) => {
      const mat = createTreeWindMaterial(fernTex, new THREE.Color(0.08, 0.16, 0.22), 0.22, 1.3);
      mat.uniforms.uPhase.value = i * 2.4;
      const fm = new THREE.Mesh(new THREE.PlaneGeometry(size * flip, size * 0.72), mat);
      fm.position.set(x, y, 5.2);
      this.fgParallaxGroup.add(fm);
      this.swayMaterials.push({ mat, phase: i * 2.4 });
    });

    // Drifting glowing bokeh fireflies
    const count = 115;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = 0.5 + Math.random() * 11.5;
      pos[i * 3 + 2] = -6 + Math.random() * 10;
    }
    this.fireflyBase = pos.slice();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pMat = new THREE.PointsMaterial({
      map: createFireflyTexture(),
      color: 0x9ef7ff,
      size: 0.42,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.fireflies = new THREE.Points(geo, pMat);
    this.worldGroup.add(this.fireflies);

    // Dynamic slash spark particles buffer
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(300 * 3), 3));
    this.sparkPoints = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({
        map: createFireflyTexture(),
        color: 0xfff8dc,
        size: 0.45,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.sparkPoints.frustumCulled = false;
    this.fxGroup.add(this.sparkPoints);
  }

  private initRenderer(): void {
    try {
      const r = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance'
      });
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.04;
      this.renderer = r;

      try {
        const comp = new EffectComposer(r);
        comp.addPass(new RenderPass(this.scene, this.camera));
        // Very subtle bloom so painted Ori sprites & trees stay razor-sharp & rich!
        const bloom = new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.18, 0.34, 0.88);
        comp.addPass(bloom);
        this.composer = comp;
      } catch {
        this.composer = null;
      }
    } catch {
      this.renderer = null;
    }
  }

  public setWideMode(wide: boolean): void {
    this.wideMode = wide;
  }

  public isWideMode(): boolean {
    return this.wideMode;
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    if (this.renderer) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(this.width, this.height, false);
      if (this.composer) {
        this.composer.setPixelRatio(dpr);
        this.composer.setSize(this.width, this.height);
      }
    }
  }

  private getOrCreateEnemyVisual(e: V3EnemyState): EnemyVisual {
    const found = this.enemyVisuals.get(e.id);
    if (found) return found;

    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      map: this.monsterTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const bodyMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    bodyMesh.position.y = 1.05;
    group.add(bodyMesh);

    const shGeo = new THREE.PlaneGeometry(3.2, 0.9);
    shGeo.rotateX(-Math.PI / 2);
    const shadow = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false })
    );
    shadow.position.y = 0.03;
    group.add(shadow);

    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x09131d, transparent: true, opacity: 0.78 })
    );
    hpBg.position.set(0, 2.55, 0.1);
    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(2.02, 0.09),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e })
    );
    hpFill.position.set(0, 2.55, 0.12);
    group.add(hpBg, hpFill);

    this.worldGroup.add(group);
    const ev: EnemyVisual = { group, bodyMesh, mat, shadow, hpBg, hpFill, baseAspect: this.monsterAspect };
    this.enemyVisuals.set(e.id, ev);
    return ev;
  }

  public render(state: V3SliceState, dt: number): void {
    const t = state.time;

    // Wind sway shader uniforms
    for (const sm of this.swayMaterials) {
      sm.mat.uniforms.uTime.value = t;
    }

    // Soft firefly bokeh drift
    if (this.fireflies && this.fireflyBase) {
      const attr = this.fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = this.fireflyBase[i] + Math.sin(t * 0.65 + i) * 0.6;
        arr[i + 1] = this.fireflyBase[i + 1] + Math.sin(t * 1.15 + i * 0.4) * 0.38;
      }
      attr.needsUpdate = true;
    }

    // Update Hero Rig
    this.heroRig.update(state, dt);

    // Sync Shadow Briar Wolves
    for (const e of state.enemies) {
      const ev = this.getOrCreateEnemyVisual(e);
      ev.group.visible = e.alive;
      if (!e.alive) continue;

      ev.group.position.set(e.x, e.y, 0.15);
      const hSize = 2.15;
      const breath = 1 + Math.sin(e.animTime * 4.2) * 0.035;
      let sx = 1;
      let sy = breath;
      let rz = 0;
      if (e.aiState === 'windup') {
        sx = 1.14;
        sy = 0.84;
        rz = 0.12 * e.facing;
      } else if (e.aiState === 'lunge') {
        sx = 1.2;
        sy = 0.94;
        rz = -0.18 * e.facing;
      } else if (e.aiState === 'stagger') {
        rz = 0.24 * e.facing;
      }
      ev.bodyMesh.scale.set(hSize * this.monsterAspect * e.facing * sx, hSize * sy, 1);
      ev.bodyMesh.rotation.z = rz;
      ev.bodyMesh.position.y = 1.02 * sy;

      if (e.hitFlashTimer > 0) ev.mat.color.setHex(0xffffff);
      else if (e.aiState === 'windup') ev.mat.color.setHex(0xffb4c8);
      else ev.mat.color.setHex(0xffffff);

      const hpRatio = Math.max(0.01, e.hp / e.maxHp);
      ev.hpFill.scale.x = hpRatio;
      ev.hpFill.position.x = -(2.02 * (1 - hpRatio)) / 2;
      ev.shadow.position.y = -e.y + 0.03;
    }

    // Sync fluid painted Slash Smear Arcs
    const activeSlashes = new Set<string>();
    for (const sl of state.slashes) {
      activeSlashes.add(sl.id);
      let m = this.slashMeshes.get(sl.id);
      if (!m) {
        const tex =
          sl.kind === 'spin360'
            ? this.smearTextures.spin
            : sl.kind === 'cross_x'
              ? this.smearTextures.cross
              : sl.color === '#38bdf8'
                ? this.smearTextures.fox
                : sl.color === '#34d399'
                  ? this.smearTextures.knight
                  : this.smearTextures.cyan;
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: 0.96,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          })
        );
        this.fxGroup.add(m);
        this.slashMeshes.set(sl.id, m);
      }
      const prog = sl.age / sl.duration;
      const scale = sl.radius * (0.76 + prog * 0.42);
      m.position.set(sl.x, sl.y, 0.45);
      m.scale.set(scale * sl.facing, sl.kind === 'attack2' ? -scale : scale, 1);
      m.rotation.z =
        sl.kind === 'spin360'
          ? prog * Math.PI * 2.2 * sl.facing
          : sl.kind === 'attack1'
            ? -0.25 * sl.facing + prog * 0.55 * sl.facing
            : sl.kind === 'attack2'
              ? 0.25 * sl.facing - prog * 0.4 * sl.facing
              : 0;
      (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - prog * prog) * 0.96);
    }
    for (const [id, m] of this.slashMeshes.entries()) {
      if (!activeSlashes.has(id)) {
        this.fxGroup.remove(m);
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
        this.slashMeshes.delete(id);
      }
    }

    // Sync Fox Crescent Wave Projectiles
    const activeProj = new Set<string>();
    for (const pr of state.projectiles) {
      activeProj.add(pr.id);
      let m = this.projMeshes.get(pr.id);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(2.8, 2.8),
          new THREE.MeshBasicMaterial({
            map: this.smearTextures.fox,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          })
        );
        this.fxGroup.add(m);
        this.projMeshes.set(pr.id, m);
      }
      m.position.set(pr.x, pr.y, 0.45);
      m.scale.set(pr.facing, 1, 1);
    }
    for (const [id, m] of this.projMeshes.entries()) {
      if (!activeProj.has(id)) {
        this.fxGroup.remove(m);
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
        this.projMeshes.delete(id);
      }
    }

    // Sync hit sparks
    if (this.sparkPoints) {
      const attr = this.sparkPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const count = Math.min(300, state.sparks.length);
      for (let i = 0; i < count; i += 1) {
        arr[i * 3] = state.sparks[i].x;
        arr[i * 3 + 1] = state.sparks[i].y;
        arr[i * 3 + 2] = 0.52;
      }
      for (let i = count; i < 300; i += 1) {
        arr[i * 3] = -9999;
      }
      attr.needsUpdate = true;
    }

    // Sync Damage Numbers
    const activeDmg = new Set<string>();
    for (const d of state.damages) {
      activeDmg.add(d.id);
      let sp = this.dmgSprites.get(d.id);
      if (!sp) {
        sp = createDamageSprite(d.amount, d.crit);
        sp.scale.set(d.crit ? 2.1 : 1.6, d.crit ? 0.8 : 0.6, 1);
        this.fxGroup.add(sp);
        this.dmgSprites.set(d.id, sp);
      }
      const prog = d.age / d.duration;
      sp.position.set(d.x, d.y, 0.7);
      sp.material.opacity = Math.max(0, 1 - prog * prog);
    }
    for (const [id, sp] of this.dmgSprites.entries()) {
      if (!activeDmg.has(id)) {
        this.fxGroup.remove(sp);
        sp.material.map?.dispose();
        sp.material.dispose();
        this.dmgSprites.delete(id);
      }
    }

    // Smooth WIDE panoramic camera follow with micro shake
    const targetZ = this.wideMode ? 21.5 : 15.0;
    const shakeX = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity : 0;
    const shakeY = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity * 0.7 : 0;
    const targetX = Math.max(-7.5, Math.min(7.5, state.hero.x * 0.55 + state.hero.facing * 1.4)) + shakeX;
    const targetY = (this.wideMode ? 4.3 : 3.2) + state.hero.y * 0.25 + shakeY;

    this.camera.position.x += (targetX - this.camera.position.x) * Math.min(1, dt * 4.2);
    this.camera.position.y += (targetY - this.camera.position.y) * Math.min(1, dt * 4.2);
    this.camera.position.z += (targetZ - this.camera.position.z) * Math.min(1, dt * 3.8);
    this.camera.lookAt(this.camera.position.x, this.camera.position.y - 0.7, 0);

    // Subtle foreground parallax drift opposite camera
    this.fgParallaxGroup.position.x = -this.camera.position.x * 0.14;

    if (this.composer) this.composer.render();
    else if (this.renderer) this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.heroRig.dispose();
    Object.values(this.smearTextures).forEach((t) => t.dispose());
    this.monsterTex.dispose();
    this.shadowTex.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
