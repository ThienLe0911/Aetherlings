import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { V4_FORMS } from '../domain/explorationSim';
import type { V4ExplorationState, V4WolfEnemy } from '../domain/explorationTypes';
import {
  createFireflyTexture,
  createMoonbeamTexture,
  createWispTexture
} from '../../v3/engine/vfxTextures';
import { OriSpineRig } from './oriSpineRig';
import type { SpinePartKey } from './spineManifest';
import { WolfSpineRig, loadWolfSpineTextures } from './wolfSpineRig';

interface WolfVisualNode {
  rig: WolfSpineRig;
  shadow: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  group: THREE.Group;
}

interface SealNode {
  group: THREE.Group;
  orb: THREE.Mesh;
  ring: THREE.Mesh;
  beacon: THREE.Mesh;
  light: THREE.PointLight;
}

interface AfterimageGhost {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

function createTreeWindMaterial(tex: THREE.Texture, tint: THREE.Color, amp: number, speed: number, phase: number): THREE.ShaderMaterial {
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
      uPhase: { value: phase }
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
        float sway = sin(uTime * uSpeed + uPhase + p.x * 0.14) * uAmp * h * h;
        float rustle = sin(uTime * uSpeed * 2.2 + uv.x * 6.5 + uv.y * 4.0 + uPhase) * uAmp * 0.22 * h;
        p.x += sway + rustle;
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
  ctx.font = `900 ${crit ? 54 : 42}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(4, 12, 22, 0.9)';
  ctx.strokeText(`${amount}`, 128, 48);
  ctx.fillStyle = crit ? '#fde047' : '#e0faff';
  ctx.fillText(`${amount}`, 128, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
}

function createPaintedGateArchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 640;
  const ctx = c.getContext('2d')!;
  // Ornate ancient carved mossy stone archway with painterly chisel shading & hanging vines
  const sg = ctx.createLinearGradient(76, 20, 436, 640);
  sg.addColorStop(0, '#446a6d');
  sg.addColorStop(0.35, '#253c43');
  sg.addColorStop(0.75, '#15252c');
  sg.addColorStop(1, '#0b151a');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.moveTo(64, 640);
  ctx.lineTo(72, 230);
  ctx.quadraticCurveTo(72, 34, 256, 16);
  ctx.quadraticCurveTo(440, 34, 440, 230);
  ctx.lineTo(448, 640);
  ctx.lineTo(348, 640);
  ctx.lineTo(348, 242);
  ctx.quadraticCurveTo(348, 126, 256, 112);
  ctx.quadraticCurveTo(164, 126, 164, 242);
  ctx.lineTo(164, 640);
  ctx.closePath();
  ctx.fill();

  // Inner stone bevel highlight
  ctx.strokeStyle = 'rgba(148, 215, 224, 0.24)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(164, 640);
  ctx.lineTo(164, 242);
  ctx.quadraticCurveTo(164, 126, 256, 112);
  ctx.quadraticCurveTo(348, 126, 348, 242);
  ctx.lineTo(348, 640);
  ctx.stroke();

  // Subtle carved stone masonry joints
  ctx.strokeStyle = 'rgba(6, 16, 22, 0.5)';
  ctx.lineWidth = 3;
  for (const ry of [280, 360, 445, 535]) {
    ctx.beginPath();
    ctx.moveTo(72, ry);
    ctx.lineTo(164, ry);
    ctx.moveTo(348, ry);
    ctx.lineTo(440, ry);
    ctx.stroke();
  }

  // Lush moss cushions draping across arch crown & ledges
  for (const [mx, my, rx, ry] of [
    [168, 86, 56, 22], [256, 40, 74, 26], [344, 88, 52, 22],
    [118, 246, 48, 18], [394, 264, 48, 18], [116, 468, 42, 16], [404, 492, 42, 16]
  ]) {
    const mg = ctx.createRadialGradient(mx, my - 4, 4, mx, my, rx);
    mg.addColorStop(0, 'rgba(110, 188, 128, 0.85)');
    mg.addColorStop(0.6, 'rgba(48, 108, 76, 0.82)');
    mg.addColorStop(1, 'rgba(20, 46, 36, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.ellipse(mx, my, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hanging glowing cyan spirit vines
  ctx.lineCap = 'round';
  for (const [vx, vy, len] of [[126, 246, 95], [148, 198, 72], [362, 196, 86], [388, 266, 110]]) {
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.quadraticCurveTo(vx + 8, vy + len * 0.5, vx - 4, vy + len);
    ctx.stroke();
  }

  // Glowing cyan carved rune sigils
  ctx.strokeStyle = 'rgba(110, 238, 255, 0.84)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 68, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(256, 38);
  ctx.lineTo(256, 98);
  ctx.moveTo(120, 270);
  ctx.lineTo(120, 560);
  ctx.moveTo(392, 270);
  ctx.lineTo(392, 560);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPaintedLoreStoneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(28, 20, 132, 256);
  g.addColorStop(0, '#466a6d');
  g.addColorStop(0.55, '#20373f');
  g.addColorStop(1, '#0c171d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(24, 256);
  ctx.lineTo(34, 68);
  ctx.quadraticCurveTo(80, 12, 126, 68);
  ctx.lineTo(136, 256);
  ctx.closePath();
  ctx.fill();
  // Soft moss crown & base ferns
  const mg = ctx.createRadialGradient(80, 44, 6, 80, 54, 52);
  mg.addColorStop(0, 'rgba(112, 192, 128, 0.9)');
  mg.addColorStop(0.7, 'rgba(42, 98, 70, 0.78)');
  mg.addColorStop(1, 'rgba(18, 42, 34, 0)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.ellipse(80, 54, 50, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  // Delicate glowing cyan rune glyph
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(80, 92);
  ctx.lineTo(80, 212);
  ctx.moveTo(62, 122);
  ctx.lineTo(80, 102);
  ctx.lineTo(98, 122);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Solid painterly forest floor texture (1024x1024 -> matches ~13.3m x 14m tile aspect 1:1!):
 *  - y = 0..56px: delicate translucent grass tufts & mossy edge rising slightly above ground
 *  - y = 56px (~5.5% from top): organic undulating sunlit mossy walking rim matching all 14 platforms
 *  - y = 56..1024px: 100% opaque rich dark forest earth/roots (zero stretching, zero floating!)
 */
function createSolidForestFloorTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rimY = 56;

  // 100% opaque rich dark forest earth/roots from rimY -> bottom
  const earth = ctx.createLinearGradient(0, rimY, 0, h);
  earth.addColorStop(0, '#1e3a30');
  earth.addColorStop(0.06, '#142823');
  earth.addColorStop(0.22, '#0c1a1f');
  earth.addColorStop(0.55, '#071117');
  earth.addColorStop(1, '#050b10');
  ctx.fillStyle = earth;
  ctx.fillRect(0, rimY, w, h - rimY);

  // Seamless horizontal soil strata & root bands (properly 1:1 aspect — zero vertical stretch!)
  for (let i = 0; i < 48; i += 1) {
    const rx = (i * 97) % w;
    const ry = rimY + 34 + ((i * 89) % (h - rimY - 120));
    const rw = 58 + (i % 5) * 34;
    const rh = 12 + (i % 4) * 7;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 44, 38, 0.45)' : 'rgba(3, 8, 12, 0.52)';
    for (const ox of [-w, 0, w]) {
      ctx.beginPath();
      ctx.ellipse(rx + ox, ry, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Painted underground winding dark gnarled tree roots (seamless left/right wrap!)
  ctx.strokeStyle = 'rgba(28, 52, 42, 0.52)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i += 1) {
    const sx = (i * 73 + 22) % w;
    ctx.lineWidth = 7 + (i % 3) * 4;
    for (const ox of [-w, 0, w]) {
      ctx.beginPath();
      ctx.moveTo(sx + ox, rimY + 6);
      ctx.bezierCurveTo(
        sx + ox + 36,
        rimY + 110,
        sx + ox - 32,
        rimY + 260,
        sx + ox + 18,
        rimY + 460
      );
      ctx.stroke();
    }
  }

  // Subtle rounded mossy pebbles & delicate soft bioluminescent dust buried near surface
  for (let i = 0; i < 38; i += 1) {
    const px = (i * 131 + 17) % w;
    const py = rimY + 38 + (i % 7) * 28;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(110, 231, 183, 0.16)' : 'rgba(54, 96, 88, 0.25)';
    for (const ox of [-w, 0, w]) {
      ctx.beginPath();
      ctx.ellipse(px + ox, py, 9 + (i % 4) * 5, 5 + (i % 3) * 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Organic scalloped mossy cushion lip right at y = rimY (breaks up laser-straight edge!)
  for (let i = 0; i < 42; i += 1) {
    const mx = (i * (w / 42)) % w;
    const mr = 30 + (i % 4) * 9;
    const mh = 18 + (i % 3) * 5;
    for (const ox of [-w, 0, w]) {
      const mg = ctx.createRadialGradient(mx + ox, rimY + 4, 4, mx + ox, rimY + 8, mr);
      mg.addColorStop(0, i % 2 === 0 ? '#5bb688' : '#4a9f76');
      mg.addColorStop(0.55, '#2b6b51');
      mg.addColorStop(1, 'rgba(20, 40, 35, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(mx + ox, rimY + 8, mr, mh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft sunlit emerald moss highlight band seamlessly wrapping across rimY
  const lip = ctx.createLinearGradient(0, rimY - 4, 0, rimY + 26);
  lip.addColorStop(0, 'rgba(128, 224, 174, 0.72)');
  lip.addColorStop(0.24, 'rgba(66, 152, 114, 0.85)');
  lip.addColorStop(0.65, 'rgba(28, 72, 56, 0.52)');
  lip.addColorStop(1, 'rgba(20, 40, 35, 0)');
  ctx.fillStyle = lip;
  ctx.fillRect(0, rimY - 2, w, 28);

  // Varied painterly tufts of moss-grass rising 8..22px above rimY
  for (let i = 0; i < 190; i += 1) {
    const gx = (i * 19 + (i % 7) * 5) % w;
    const gh = 8 + (i % 6) * 2.6;
    const lean = ((i % 5) - 2) * 3.8;
    ctx.strokeStyle = i % 3 === 0 ? '#7ad9aa' : i % 2 === 0 ? '#449872' : '#266149';
    ctx.lineWidth = 2.0 + (i % 2) * 0.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, rimY + 6);
    ctx.quadraticCurveTo(gx + lean * 0.5, rimY - gh * 0.45, gx + lean, rimY - gh);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Bold dark radial contact shadow texture for side-scrolling vertical billboards.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 32, 6, 128, 32, 122);
  g.addColorStop(0, 'rgba(2, 8, 14, 0.92)');
  g.addColorStop(0.45, 'rgba(2, 8, 14, 0.68)');
  g.addColorStop(0.78, 'rgba(2, 8, 14, 0.24)');
  g.addColorStop(1, 'rgba(2, 8, 14, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 64);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function createBrambleWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  // Dense organic thorny bramble barrier with soft glowing teal spirit veins
  for (let i = 0; i < 32; i += 1) {
    const x0 = 128 + Math.sin(i * 1.4) * 64;
    const x1 = 128 + Math.cos(i * 1.9) * 64;
    ctx.strokeStyle = i % 3 === 0 ? '#2b4f3d' : '#24182d';
    ctx.lineWidth = 10 + (i % 4) * 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x0, 512 - i * 12);
    ctx.bezierCurveTo(x1 - 40, 400 - i * 14, x0 + 40, 260 - i * 10, x1, 20);
    ctx.stroke();

    if (i % 4 === 0) {
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.8)';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(x0, 460 - i * 12);
      ctx.quadraticCurveTo(128, 280 - i * 10, x1, 56);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class OriWorldRenderer {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private worldGroup = new THREE.Group();
  private fxGroup = new THREE.Group();

  private bgMesh!: THREE.Mesh;
  private swayMats: THREE.ShaderMaterial[] = [];
  private fireflies: THREE.Points | null = null;
  private fireflyBase: Float32Array | null = null;
  private particlePoints: THREE.Points | null = null;

  private heroRig: OriSpineRig;
  private heroShadow: THREE.Mesh;
  private heroLight: THREE.PointLight;
  private slashLight: THREE.PointLight;

  private wolfTexMap: Record<SpinePartKey, THREE.Texture>;
  private wolfNodes = new Map<string, WolfVisualNode>();
  private brambleMesh!: THREE.Mesh;
  private sealNodes = new Map<string, SealNode>();
  private loreGlowMeshes = new Map<string, THREE.Mesh>();
  private gateBarrierMesh!: THREE.Mesh;
  private gateLight!: THREE.PointLight;
  private gateBeams: THREE.Mesh[] = [];
  private pedestalOrb!: THREE.Mesh;
  private heartGroup = new THREE.Group();
  private heartLight!: THREE.PointLight;

  private projMeshes = new Map<string, THREE.Mesh>();
  private dmgSprites = new Map<string, THREE.Sprite>();
  private afterimages: AfterimageGhost[] = [];
  private afterimageTimer = 0;

  private wispTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private camZoomLevel: 0 | 1 | 2 = 0;
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement, initialState: V4ExplorationState) {
    this.canvas = canvas;
    const baseUrl = import.meta.env?.BASE_URL ?? './';
    const loader = new THREE.TextureLoader();

    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.5, 260);
    this.camera.position.set(initialState.hero.x, 9.2, 56.0);

    this.scene.background = new THREE.Color(0x050b10);
    this.scene.fog = new THREE.FogExp2(0x071824, 0.0085);
    this.scene.add(this.worldGroup);
    this.worldGroup.add(this.fxGroup);

    this.scene.add(new THREE.HemisphereLight(0x8be2ff, 0x102826, 1.05));
    const dir = new THREE.DirectionalLight(0xd4f2ff, 1.1);
    dir.position.set(8, 18, 12);
    this.scene.add(dir);

    this.wispTex = createWispTexture();
    this.shadowTex = createContactShadowTexture();

    // GPU-native 2-bone Spine/Live2D Multi-Part Painted Ori Hero Rig (4-leg rotary gallop + Tail-Whip!)
    this.heroRig = new OriSpineRig(loader, baseUrl, this.wispTex);
    this.worldGroup.add(this.heroRig.root);
    this.fxGroup.add(this.heroRig.ribbonMain.mesh, this.heroRig.ribbonOff.mesh, this.heroRig.getJumpRingMesh());

    // Preload shared 7-part painted Shadow Briar Wolf Spine textures
    this.wolfTexMap = loadWolfSpineTextures(loader, baseUrl);

    // Camera-facing vertical grounding shadow (NO rotateX!) so it stays crisp from side-scroll view
    this.heroShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 0.48),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.96, depthWrite: false })
    );
    this.heroShadow.renderOrder = 6;
    this.worldGroup.add(this.heroShadow);

    this.heroLight = new THREE.PointLight(0x7ef9ff, 3.8, 14, 1.45);
    this.worldGroup.add(this.heroLight);
    this.slashLight = new THREE.PointLight(0x67e8f9, 0, 16, 1.35);
    this.worldGroup.add(this.slashLight);

    this.buildValleyWorld(baseUrl, loader, initialState);
    this.initRenderer();
  }

  private buildValleyWorld(baseUrl: string, loader: THREE.TextureLoader, state: V4ExplorationState): void {
    // Vast Panoramic Forest Backdrop sized for ultra-wide Z=56.0 camera (zero black edges!)
    const bgTex = loader.load(`${baseUrl}assets/v3/bg_forest_wide.jpg`);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    this.bgMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(275, 140),
      new THREE.MeshBasicMaterial({ map: bgTex, depthWrite: false })
    );
    this.bgMesh.position.set(0, 22, -30);
    this.worldGroup.add(this.bgMesh);

    const treeTex = loader.load(`${baseUrl}assets/v3/tree_ancient.png`);
    treeTex.colorSpace = THREE.SRGBColorSpace;
    const fernTex = loader.load(`${baseUrl}assets/v3/prop_1.png`);
    fernTex.colorSpace = THREE.SRGBColorSpace;
    const shroomTex = loader.load(`${baseUrl}assets/v3/prop_2.png`);
    shroomTex.colorSpace = THREE.SRGBColorSpace;

    // Flat-topped high-readability mossy platforms (exact walkable top surface at topRatio = 0.15!)
    const platRootTex = loader.load(`${baseUrl}assets/v4/platforms/plat_root.png`);
    platRootTex.colorSpace = THREE.SRGBColorSpace;
    const platCanopyTex = loader.load(`${baseUrl}assets/v4/platforms/plat_canopy.png`);
    platCanopyTex.colorSpace = THREE.SRGBColorSpace;
    const platStoneTex = loader.load(`${baseUrl}assets/v4/platforms/plat_moss_stone.png`);
    platStoneTex.colorSpace = THREE.SRGBColorSpace;

    // Towering far misty ancient trees spanning 32-42m across entire ultra-wide vista
    for (let x = -80; x <= 84; x += 14) {
      const idx = Math.round((x + 80) / 14);
      const h = 32.0 + (idx % 3) * 5.0;
      const flip = idx % 2 === 0 ? 1 : -1;
      const mat = createTreeWindMaterial(treeTex, new THREE.Color(0.5, 0.68, 0.8), 0.3, 0.72, idx * 1.3);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.8 * flip, h), mat);
      mesh.position.set(x, h * 0.5 - 2.6, -14.0);
      this.worldGroup.add(mesh);
      this.swayMats.push(mat);
    }

    // Midground majestic framing ancient trees (26-34m cathedral canopy!)
    const midXs = [-76, -64, -52, -40, -28, -14, 0, 14, 28, 40, 52, 64, 78];
    midXs.forEach((x, i) => {
      const h = 26.0 + (i % 3) * 4.0;
      const flip = i % 2 === 0 ? 1 : -1;
      const tint = x > 32 ? new THREE.Color(0.95, 0.98, 0.88) : new THREE.Color(0.76, 0.84, 0.9);
      const mat = createTreeWindMaterial(treeTex, tint, 0.36, 0.9, i * 1.7);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.8 * flip, h), mat);
      mesh.position.set(x, h * 0.5 - 1.5, -4.8);
      this.worldGroup.add(mesh);
      this.swayMats.push(mat);
    });

    // Solid mossy forest floor (240x14m) with opaque earth rim seated EXACTLY at y = +0.02!
    const groundTex = createSolidForestFloorTexture();
    groundTex.repeat.set(18, 1);
    const groundH = 14.0;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(240, groundH),
      new THREE.MeshBasicMaterial({ map: groundTex, transparent: true, depthWrite: false })
    );
    ground.position.set(1, -groundH * (0.5 - 56 / 1024) + 0.02, 0.06);
    ground.renderOrder = 2;
    this.worldGroup.add(ground);

    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(242, 14.0),
      new THREE.MeshBasicMaterial({ color: 0x050b10, transparent: true, opacity: 0.98 })
    );
    water.position.set(1, -16.8, 0.5);
    this.worldGroup.add(water);

    // Subtle dark foreground swaying ferns lowered so hero paws remain unobstructed at Z=56
    for (let x = -72; x <= 74; x += 14.5) {
      const idx = Math.round((x + 72) / 14.5);
      const fw = 5.4 + (idx % 2) * 1.3;
      const mat = createTreeWindMaterial(fernTex, new THREE.Color(0.085, 0.165, 0.2), 0.2, 1.15, idx * 2.1);
      const fg = new THREE.Mesh(new THREE.PlaneGeometry(fw * (idx % 2 === 0 ? 1 : -1), fw * 0.68), mat);
      fg.position.set(x, -2.8, 3.2);
      fg.renderOrder = 40;
      this.worldGroup.add(fg);
      this.swayMats.push(mat);
    }

    // Lush ferns & glowing mushrooms lining the ground
    for (let x = -42; x <= 44; x += 6.8) {
      const i = Math.round((x + 42) / 6.8);
      if (i % 2 === 0) {
        const fw = 3.2 + (i % 3) * 0.45;
        const mat = createTreeWindMaterial(fernTex, new THREE.Color(0.92, 1.0, 1.0), 0.16, 1.4, i);
        const fm = new THREE.Mesh(new THREE.PlaneGeometry(fw * (i % 4 === 0 ? 1 : -1), fw * 0.7), mat);
        fm.position.set(x, 0.55, -0.55);
        this.worldGroup.add(fm);
        this.swayMats.push(mat);
      } else {
        const sw = 2.2 + (i % 2) * 0.4;
        const sm = new THREE.Mesh(
          new THREE.PlaneGeometry(sw, sw * 0.78),
          new THREE.MeshBasicMaterial({ map: shroomTex, transparent: true, depthWrite: false })
        );
        sm.position.set(x, 0.45, -0.35);
        this.worldGroup.add(sm);
      }
    }

    // 14 Crisp Flat-Topped Mossy Platforms aligned EXACTLY to p.y (topRatio = 24/160 = 0.15!)
    for (const p of state.platforms) {
      const tex =
        p.style === 'moss_stone' ? platStoneTex : p.style === 'canopy' ? platCanopyTex : platRootTex;
      const platH = 1.48;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(p.width * 1.02, platH),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      // Place center so exact walkable moss rim (0.15 from top) lands at y === p.y (0.00m hover gap!)
      m.position.set(p.x, p.y - platH * (0.5 - 0.15), -0.06);
      m.renderOrder = 3;
      this.worldGroup.add(m);
    }

    // Shatterable Bramble Wall (x = 4.5)
    this.brambleMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.8),
      new THREE.MeshBasicMaterial({ map: createBrambleWallTexture(), transparent: true, depthWrite: false })
    );
    this.brambleMesh.position.set(state.brambleWall.x, 2.55, 0.3);
    this.worldGroup.add(this.brambleMesh);

    // 3 Collectible Floating Spirit Seals with vertical beacon shafts
    const beamTex = createMoonbeamTexture();
    for (const seal of state.seals) {
      const group = new THREE.Group();
      group.position.set(seal.x, seal.y, 0.35);

      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshBasicMaterial({ color: 0xfde68a })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.05, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.9 })
      );
      const beacon = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 9.5),
        new THREE.MeshBasicMaterial({
          map: beamTex,
          color: 0x9ef7ff,
          transparent: true,
          opacity: 0.25,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      beacon.position.y = 3.2;
      const light = new THREE.PointLight(0xfde68a, 4.5, 9, 1.5);
      group.add(orb, ring, beacon, light);
      this.worldGroup.add(group);
      this.sealNodes.set(seal.id, { group, orb, ring, beacon, light });
    }

    // 3 Ancient Lore Stones (painted mossy carved monoliths)
    const loreTex = createPaintedLoreStoneTexture();
    for (const ls of state.loreStones) {
      const g = new THREE.Group();
      g.position.set(ls.x, 0, -0.35);
      const monolith = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 2.8),
        new THREE.MeshBasicMaterial({ map: loreTex, transparent: true, depthWrite: false })
      );
      monolith.position.y = 1.32;
      const rune = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({
          map: this.wispTex,
          color: 0x38bdf8,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      rune.position.set(0, 1.5, 0.12);
      g.add(monolith, rune);
      this.worldGroup.add(g);
      this.loreGlowMeshes.set(ls.id, rune);
    }

    // Runic Pedestal (x = 28.4)
    const ped = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 2.2),
      new THREE.MeshBasicMaterial({ map: loreTex, transparent: true, depthWrite: false })
    );
    ped.position.set(state.pedestalX, 1.0, -0.2);
    this.pedestalOrb = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({
        map: this.wispTex,
        color: 0x67e8f9,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.pedestalOrb.position.set(state.pedestalX, 2.15, 0.05);
    this.worldGroup.add(ped, this.pedestalOrb);

    // Towering Painted Sealed Spirit Gate (x = 32.0)
    const archMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 8.6),
      new THREE.MeshBasicMaterial({ map: createPaintedGateArchTexture(), transparent: true, depthWrite: false })
    );
    archMesh.position.set(state.gateX, 4.1, -0.45);

    this.gateBarrierMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 7.6),
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xc084fc,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.gateBarrierMesh.position.set(state.gateX, 3.6, 0.1);
    this.gateLight = new THREE.PointLight(0xc084fc, 5.5, 11, 1.5);
    this.gateLight.position.set(state.gateX, 3.6, 1.8);
    this.worldGroup.add(archMesh, this.gateBarrierMesh, this.gateLight);

    for (let i = 0; i < 3; i += 1) {
      const beam = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 11.5),
        new THREE.MeshBasicMaterial({
          map: beamTex,
          color: 0xfde68a,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      beam.position.set(state.gateX - 1.4 + i * 1.4, 4.6, 0.35);
      this.worldGroup.add(beam);
      this.gateBeams.push(beam);
    }

    // Hidden Sanctuary Memory Heart (x = 41.8, y = 6.2) — soft glowing spirit aura, no flat circle!
    this.heartGroup.position.set(state.heartX, state.heartY, 0.2);
    const heartHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 6.2),
      new THREE.MeshBasicMaterial({
        map: this.wispTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    const heartRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.35, 0.055, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.78 })
    );
    this.heartLight = new THREE.PointLight(0xfde68a, 9.5, 20, 1.3);
    this.heartGroup.add(heartHalo, heartRing, this.heartLight);
    this.worldGroup.add(this.heartGroup);

    // Subtle atmospheric moonbeam shafts spanning valley
    for (const bx of [-34, -18, -2, 14, 30, 41]) {
      const bm = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 24),
        new THREE.MeshBasicMaterial({
          map: beamTex,
          color: bx > 35 ? 0xfef3c7 : 0xc8f2ff,
          transparent: true,
          opacity: bx > 35 ? 0.22 : 0.12,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      bm.position.set(bx, 8.2, -6.2);
      bm.rotation.z = -0.24;
      this.worldGroup.add(bm);
    }

    // Floating firefly bokeh across 95m valley
    const fCount = 190;
    const fPos = new Float32Array(fCount * 3);
    for (let i = 0; i < fCount; i += 1) {
      fPos[i * 3] = -46 + Math.random() * 94;
      fPos[i * 3 + 1] = 0.6 + Math.random() * 12.5;
      fPos[i * 3 + 2] = -6 + Math.random() * 9;
    }
    this.fireflyBase = fPos.slice();
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    this.fireflies = new THREE.Points(
      fGeo,
      new THREE.PointsMaterial({
        map: createFireflyTexture(),
        color: 0x9ef7ff,
        size: 0.44,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.worldGroup.add(this.fireflies);

    // Dynamic sparks particle buffer
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(320 * 3), 3));
    this.particlePoints = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({
        map: createFireflyTexture(),
        color: 0xfff8dc,
        size: 0.42,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.particlePoints.frustumCulled = false;
    this.fxGroup.add(this.particlePoints);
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
        comp.addPass(new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.16, 0.34, 0.88));
        this.composer = comp;
      } catch {
        this.composer = null;
      }
    } catch {
      this.renderer = null;
    }
  }

  public setZoomLevel(level: 0 | 1 | 2): void {
    this.camZoomLevel = level;
  }

  public getZoomLevel(): 0 | 1 | 2 {
    return this.camZoomLevel;
  }

  public cycleZoom(): 0 | 1 | 2 {
    this.camZoomLevel = ((this.camZoomLevel + 1) % 3) as 0 | 1 | 2;
    return this.camZoomLevel;
  }

  public setWideMode(wide: boolean): void {
    this.camZoomLevel = wide ? 0 : 2;
  }

  public isWideMode(): boolean {
    return this.camZoomLevel === 0;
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

  private getOrCreateWolfNode(w: V4WolfEnemy): WolfVisualNode {
    const found = this.wolfNodes.get(w.id);
    if (found) return found;

    const rig = new WolfSpineRig(this.wolfTexMap, w.scale, this.wispTex);
    const group = new THREE.Group();
    group.add(rig.group);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0 * w.scale, 0.42 * w.scale),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.92, depthWrite: false })
    );
    shadow.renderOrder = 6;
    shadow.position.set(0, -0.02, 0.14);
    group.add(shadow);

    const hpBg = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1 * w.scale, 0.14),
      new THREE.MeshBasicMaterial({ color: 0x09131d, transparent: true, opacity: 0.78 })
    );
    hpBg.position.set(0, 2.55 * w.scale, 0.1);
    const hpFill = new THREE.Mesh(
      new THREE.PlaneGeometry(2.02 * w.scale, 0.09),
      new THREE.MeshBasicMaterial({ color: w.isAlpha ? 0xfb7185 : 0xc084fc })
    );
    hpFill.position.set(0, 2.55 * w.scale, 0.12);
    group.add(hpBg, hpFill);

    this.worldGroup.add(group);
    const node: WolfVisualNode = { rig, shadow, hpBg, hpFill, group };
    this.wolfNodes.set(w.id, node);
    return node;
  }

  public render(state: V4ExplorationState, dt: number, drawFrame = true): void {
    const t = state.time;

    for (const m of this.swayMats) m.uniforms.uTime.value = t;

    // Fireflies drift
    if (this.fireflies && this.fireflyBase) {
      const attr = this.fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = this.fireflyBase[i] + Math.sin(t * 0.6 + i) * 0.65;
        arr[i + 1] = this.fireflyBase[i + 1] + Math.sin(t * 1.1 + i * 0.4) * 0.35;
      }
      attr.needsUpdate = true;
    }

    // Hero GPU 2-bone Spine/Live2D multi-part rig (2-leg <-> 4-leg + Tail-Whip!)
    const h = state.hero;
    const fCfg = V4_FORMS[h.form];
    this.heroRig.update(state, dt);

    // Contact shadow hugs the ACTUAL platform directly beneath the hero (never stuck at y = 0!)
    let supportY = 0;
    for (const p of state.platforms) {
      if (Math.abs(h.x - p.x) <= p.width * 0.46 && p.y <= h.y + 0.08 && p.y > supportY) {
        supportY = p.y;
      }
    }
    const heightAbove = Math.max(0, h.y - supportY);
    this.heroShadow.position.set(h.x + h.facing * 0.14, supportY - 0.04, 0.14);
    this.heroShadow.scale.setScalar(Math.max(0.28, 1 - heightAbove * 0.14));

    this.heroLight.color.set(fCfg.glow);
    this.heroLight.position.set(h.x, h.y + 1.5, 2.5);
    this.slashLight.color.set(fCfg.glow);
    this.slashLight.position.set(h.x + h.facing * 1.9, h.y + 1.5, 2.2);
    this.slashLight.intensity =
      h.attackPhase === 'swing' ? (h.action === 'skill1' ? 12 : 7.5) : Math.max(0, this.slashLight.intensity - dt * 26);

    // Soft luminous dash echo rings (zero Canvas2D snapshot cost!)
    this.afterimageTimer -= dt;
    if ((h.action === 'dash' || (h.action === 'skill1' && h.attackPhase === 'swing')) && this.afterimageTimer <= 0) {
      this.afterimageTimer = 0.05;
      const gm = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 2.8),
        new THREE.MeshBasicMaterial({
          map: this.wispTex,
          color: fCfg.glow,
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      gm.position.set(h.x - h.facing * 0.3, h.y + 1.35, 0.12);
      gm.renderOrder = 8;
      this.fxGroup.add(gm);
      this.afterimages.push({ mesh: gm, age: 0, maxAge: 0.28 });
    }
    this.afterimages = this.afterimages.filter((a) => {
      a.age += dt;
      if (a.age >= a.maxAge) {
        this.fxGroup.remove(a.mesh);
        a.mesh.geometry.dispose();
        (a.mesh.material as THREE.Material).dispose();
        return false;
      }
      const p = a.age / a.maxAge;
      (a.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.45;
      a.mesh.scale.setScalar(1 + p * 0.35);
      return true;
    });

    // Update 7-Part Articulated Painted Shadow Wolves
    for (const w of state.wolves) {
      const node = this.getOrCreateWolfNode(w);
      node.group.visible = w.alive || w.dissolveTimer > 0;
      if (!node.group.visible) continue;

      node.rig.update(w, dt);
      node.group.position.set(w.x, w.y, 0.18);
      node.hpBg.visible = w.alive;
      node.hpFill.visible = w.alive;
      if (w.alive) {
        const r = Math.max(0.01, w.hp / w.maxHp);
        node.hpFill.scale.x = r;
        node.hpFill.position.x = -(2.02 * w.scale * (1 - r)) / 2;
      }
      node.shadow.position.y = -w.y - 0.02;
    }

    // Bramble Wall
    this.brambleMesh.visible = !state.brambleWall.broken;
    if (this.brambleMesh.visible) {
      const shake = state.brambleWall.hitFlashTimer > 0 ? Math.sin(t * 95) * 0.14 : 0;
      this.brambleMesh.position.x = state.brambleWall.x + shake;
      (this.brambleMesh.material as THREE.MeshBasicMaterial).color.setHex(
        state.brambleWall.hitFlashTimer > 0 ? 0xa7f3d0 : 0xffffff
      );
    }

    // Spirit Seals
    for (const seal of state.seals) {
      const sn = this.sealNodes.get(seal.id);
      if (!sn) continue;
      sn.group.visible = !seal.collected;
      if (!seal.collected) {
        sn.group.position.y = seal.y + Math.sin(t * 2.8 + seal.x) * 0.24;
        sn.orb.rotation.y = t * 2.4;
        sn.ring.rotation.z = t * 1.8;
        sn.ring.rotation.x = Math.sin(t * 1.6) * 0.55;
      }
    }

    // Lore Stones
    for (const ls of state.loreStones) {
      const rune = this.loreGlowMeshes.get(ls.id);
      if (rune) {
        rune.rotation.y = t * (ls.discovered ? 3.0 : 1.0);
        (rune.material as THREE.MeshBasicMaterial).color.setHex(ls.discovered ? 0xfde68a : 0x38bdf8);
      }
    }

    // Pedestal & Sealed Gate
    const collected = state.seals.filter((s) => s.collected).length;
    (this.pedestalOrb.material as THREE.MeshBasicMaterial).color.setHex(collected >= 3 ? 0xfde047 : 0x38bdf8);
    this.pedestalOrb.rotation.y = t * (collected >= 3 ? 3.5 : 1.2);
    this.pedestalOrb.position.y = 1.85 + Math.sin(t * 3.0) * 0.14;

    if (state.gateState === 'open') {
      this.gateBarrierMesh.visible = false;
      this.gateLight.intensity = 1.5;
      this.gateBeams.forEach((b) => ((b.material as THREE.MeshBasicMaterial).opacity = 0));
    } else if (state.gateState === 'opening') {
      this.gateBarrierMesh.visible = true;
      (this.gateBarrierMesh.material as THREE.MeshBasicMaterial).opacity = (1 - state.gateOpenProgress) * 0.85;
      this.gateLight.color.setHex(0xfde047);
      this.gateLight.intensity = 10;
      this.gateBeams.forEach((b, i) => {
        (b.material as THREE.MeshBasicMaterial).opacity = Math.sin(state.gateOpenProgress * Math.PI) * 0.85;
        b.position.y = 2.0 + state.gateOpenProgress * 5.0 + i * 0.4;
      });
    } else {
      this.gateBarrierMesh.visible = true;
      (this.gateBarrierMesh.material as THREE.MeshBasicMaterial).opacity = 0.62 + Math.sin(t * 4.2) * 0.15;
    }

    // Memory Heart
    this.heartGroup.rotation.y = t * 0.8;
    this.heartGroup.position.y = state.heartY + Math.sin(t * 2.2) * 0.28;
    this.heartLight.intensity = state.mysteryRevealed ? 14 : 7.5 + Math.sin(t * 3.4) * 1.5;

    // Projectiles
    const activeProj = new Set<string>();
    for (const pr of state.projectiles) {
      activeProj.add(pr.id);
      let m = this.projMeshes.get(pr.id);
      if (!m) {
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(pr.kind === 'crescent' ? 2.4 : 0.9, pr.kind === 'crescent' ? 2.4 : 0.9),
          new THREE.MeshBasicMaterial({
            map: this.wispTex,
            color: pr.color,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        this.fxGroup.add(m);
        this.projMeshes.set(pr.id, m);
      }
      m.position.set(pr.x, pr.y, 0.45);
    }
    for (const [id, m] of this.projMeshes.entries()) {
      if (!activeProj.has(id)) {
        this.fxGroup.remove(m);
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
        this.projMeshes.delete(id);
      }
    }

    // Particles
    if (this.particlePoints) {
      const attr = this.particlePoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const c = Math.min(320, state.particles.length);
      for (let i = 0; i < c; i += 1) {
        arr[i * 3] = state.particles[i].x;
        arr[i * 3 + 1] = state.particles[i].y;
        arr[i * 3 + 2] = 0.55;
      }
      for (let i = c; i < 320; i += 1) arr[i * 3] = -9999;
      attr.needsUpdate = true;
    }

    // Damage numbers
    const activeDmg = new Set<string>();
    for (const d of state.damages) {
      activeDmg.add(d.id);
      let sp = this.dmgSprites.get(d.id);
      if (!sp) {
        sp = createDamageSprite(d.amount, d.crit);
        sp.scale.set(d.crit ? 2.0 : 1.5, d.crit ? 0.78 : 0.58, 1);
        this.fxGroup.add(sp);
        this.dmgSprites.set(d.id, sp);
      }
      const p = d.age / d.duration;
      sp.position.set(d.x, d.y, 0.7);
      sp.material.opacity = Math.max(0, 1 - p * p);
    }
    for (const [id, sp] of this.dmgSprites.entries()) {
      if (!activeDmg.has(id)) {
        this.fxGroup.remove(sp);
        sp.material.map?.dispose();
        sp.material.dispose();
        this.dmgSprites.delete(id);
      }
    }

    // 3-level panoramic exploration camera: 0=Siêu Xa (Z=56), 1=Vừa (Z=34), 2=Cận Cảnh (Z=18.5)
    const targetZ = this.camZoomLevel === 0 ? 56.0 : this.camZoomLevel === 1 ? 34.0 : 18.5;
    const shakeX = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity : 0;
    const shakeY = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity * 0.6 : 0;
    const minCamX = this.camZoomLevel === 0 ? -20 : this.camZoomLevel === 1 ? -28 : -38;
    const maxCamX = this.camZoomLevel === 0 ? 22 : this.camZoomLevel === 1 ? 30 : 40;
    const camTargetX = Math.max(minCamX, Math.min(maxCamX, h.x + h.facing * 4.0)) + shakeX;
    const camTargetY =
      (this.camZoomLevel === 0
        ? Math.max(8.6, 9.4 + h.y * 0.35)
        : this.camZoomLevel === 1
          ? Math.max(5.8, 6.6 + h.y * 0.42)
          : Math.max(3.2, 3.6 + h.y * 0.46)) + shakeY;
    const lookOffset = this.camZoomLevel === 0 ? 2.1 : this.camZoomLevel === 1 ? 1.4 : 0.75;

    this.camera.position.x += (camTargetX - this.camera.position.x) * Math.min(1, dt * 3.8);
    this.camera.position.y += (camTargetY - this.camera.position.y) * Math.min(1, dt * 3.8);
    this.camera.position.z += (targetZ - this.camera.position.z) * Math.min(1, dt * 3.2);
    this.camera.lookAt(this.camera.position.x, this.camera.position.y - lookOffset, 0);

    // Subtle parallax background drift following camera
    this.bgMesh.position.x = this.camera.position.x * 0.8;

    if (drawFrame) {
      if (this.composer) this.composer.render();
      else if (this.renderer) this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.heroRig.dispose();
    this.wispTex.dispose();
    this.shadowTex.dispose();
    for (const wn of this.wolfNodes.values()) wn.rig.dispose();
    for (const t of Object.values(this.wolfTexMap)) t.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
