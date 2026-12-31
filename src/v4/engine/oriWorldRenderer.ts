import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { V4_ATTACK_SPECS, V4_FORMS, getV4TerrainY } from '../domain/explorationSim';
import { getRegionChasmBounds } from '../domain/regionCatalog';
import type { V4ExplorationState, V4WolfEnemy, V7RegionId } from '../domain/explorationTypes';
import {
  createFireflyTexture,
  createMoonbeamTexture,
  createWispTexture
} from '../../v3/engine/vfxTextures';
import {
  createForestLitMaterial,
  createForestUniformBundle,
  createInteractiveGrassMaterial
} from './forestShaders';
import { FoxGlbRig, WolfGlbLibrary, WolfGlbRig } from './glbCharacterRigs';
import {
  createBashLanternTexture,
  createBiomeBackdropTexture,
  createChestTexture,
  createEclipseBeamTexture,
  createEclipseBossTexture,
  createMushroomBossTexture,
  createOwlNpcTexture,
  createRootSpikeTexture,
  createSecretWallTexture,
  createShieldBeetleTexture
} from './v8ArtPainter';

interface WolfVisualNode {
  kind:
    | 'briar_wolf'
    | 'spore_stalker'
    | 'cavern_bat'
    | 'mist_wraith'
    | 'shield_beetle'
    | 'boss_root_warden'
    | 'boss_primal_wolf'
    | 'boss_elder_shade';
  rig?: WolfGlbRig;
  customBody?: THREE.Group;
  wingL?: THREE.Mesh;
  wingR?: THREE.Mesh;
  bossRingInner?: THREE.Mesh;
  bossRingOuter?: THREE.Mesh;
  telegraphPip: THREE.Mesh;
  shadow: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  rangePip: THREE.Mesh;
  group: THREE.Group;
}

interface PortalVisualNode {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerDisc: THREE.Mesh;
  light: THREE.PointLight;
}

interface RegionVisualTheme {
  bgHex: number;
  fogHex: number;
  fogDensity: number;
  bgTint: [number, number, number];
  farTreeTint: [number, number, number];
  midTreeTint: [number, number, number];
  floorTint: [number, number, number];
  shaftCols: number[];
  fireflyHex: number;
  leafHex: number;
  hemiSky: number;
  hemiGround: number;
}

const REGION_VISUAL_THEMES: Record<
  'ancient_canopy' | 'fungal_caverns' | 'misty_marsh' | 'skyroot_spire' | 'elderwood_sanctum',
  RegionVisualTheme
> = {
  ancient_canopy: {
    bgHex: 0x040d14,
    fogHex: 0x040e16,
    fogDensity: 0.0095,
    bgTint: [0.55, 0.72, 0.8],
    farTreeTint: [0.46, 0.68, 0.76],
    midTreeTint: [0.76, 0.88, 0.86],
    floorTint: [0.95, 1.0, 0.96],
    shaftCols: [0xaef6ff, 0xc2f8ff, 0x9ef2dd, 0x6ee7b7, 0xbaf6ff, 0xfde68a],
    fireflyHex: 0xaef7ea,
    leafHex: 0x86efac,
    hemiSky: 0x88d4ee,
    hemiGround: 0x0f2a2a
  },
  fungal_caverns: {
    bgHex: 0x060718,
    fogHex: 0x090822,
    fogDensity: 0.012,
    bgTint: [0.46, 0.36, 0.82],
    farTreeTint: [0.34, 0.28, 0.66],
    midTreeTint: [0.52, 0.44, 0.92],
    floorTint: [0.78, 0.74, 1.08],
    shaftCols: [0xc084fc, 0x67e8f9, 0xe879f9, 0x38bdf8, 0xa855f7, 0x5eead4],
    fireflyHex: 0xe879f9,
    leafHex: 0x67e8f9,
    hemiSky: 0xa78bfa,
    hemiGround: 0x16133a
  },
  misty_marsh: {
    bgHex: 0x061412,
    fogHex: 0x081a15,
    fogDensity: 0.0135,
    bgTint: [0.46, 0.74, 0.56],
    farTreeTint: [0.32, 0.56, 0.42],
    midTreeTint: [0.56, 0.84, 0.58],
    floorTint: [0.78, 0.96, 0.76],
    shaftCols: [0xa3e635, 0x5eead4, 0xfbbf24, 0x4ade80, 0x6ee7b7, 0xfde047],
    fireflyHex: 0xa3e635,
    leafHex: 0xfde047,
    hemiSky: 0x99f6e4,
    hemiGround: 0x142b1c
  },
  skyroot_spire: {
    bgHex: 0x070b22,
    fogHex: 0x0c1434,
    fogDensity: 0.0085,
    bgTint: [0.58, 0.68, 1.15],
    farTreeTint: [0.46, 0.56, 0.98],
    midTreeTint: [0.72, 0.82, 1.18],
    floorTint: [0.92, 0.96, 1.24],
    shaftCols: [0xfde68a, 0x93c5fd, 0xfef08a, 0x7dd3fc, 0xc4b5fd, 0xfde047],
    fireflyHex: 0xfde68a,
    leafHex: 0x93c5fd,
    hemiSky: 0xbfdbfe,
    hemiGround: 0x1e1b4b
  },
  elderwood_sanctum: {
    bgHex: 0x0c0614,
    fogHex: 0x160a1e,
    fogDensity: 0.01,
    bgTint: [0.68, 0.44, 0.72],
    farTreeTint: [0.46, 0.28, 0.54],
    midTreeTint: [0.78, 0.52, 0.76],
    floorTint: [0.95, 0.82, 0.96],
    shaftCols: [0xfde047, 0xfb7185, 0xf59e0b, 0xc084fc, 0xfef08a, 0xfde68a],
    fireflyHex: 0xfde047,
    leafHex: 0xfb7185,
    hemiSky: 0xfde68a,
    hemiGround: 0x2e1065
  }
};

interface SlashArcVfx {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
  isNova: boolean;
  startScale: number;
  endScale: number;
  driftX: number;
}

interface SealNode {
  group: THREE.Group;
  orb: THREE.Mesh;
  ring: THREE.Mesh;
  beacon: THREE.Mesh;
  light: THREE.PointLight;
}

interface BounceVisualNode {
  mesh: THREE.Mesh;
  glow: THREE.PointLight;
  baseY: number;
}

interface AfterimageGhost {
  mesh: THREE.Mesh;
  age: number;
  maxAge: number;
}

function createSolidForestFloorTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rimY = 56;

  const earth = ctx.createLinearGradient(0, rimY, 0, h);
  earth.addColorStop(0, '#1e3a30');
  earth.addColorStop(0.06, '#142823');
  earth.addColorStop(0.22, '#0c1a1f');
  earth.addColorStop(0.55, '#071117');
  earth.addColorStop(1, '#050b10');
  ctx.fillStyle = earth;
  ctx.fillRect(0, rimY, w, h - rimY);

  for (let i = 0; i < 48; i += 1) {
    const rx = (i * 97) % w;
    const ry = rimY + 34 + ((i * 89) % (h - rimY - 120));
    const rw = 58 + (i % 5) * 34;
    const rh = 12 + (i % 4) * 7;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(18, 44, 38, 0.48)' : 'rgba(3, 8, 12, 0.56)';
    for (const ox of [-w, 0, w]) {
      ctx.beginPath();
      ctx.ellipse(rx + ox, ry, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = 'rgba(30, 56, 44, 0.58)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i += 1) {
    const sx = (i * 73 + 22) % w;
    ctx.lineWidth = 7 + (i % 3) * 4;
    for (const ox of [-w, 0, w]) {
      ctx.beginPath();
      ctx.moveTo(sx + ox, rimY + 6);
      ctx.bezierCurveTo(sx + ox + 36, rimY + 110, sx + ox - 32, rimY + 260, sx + ox + 18, rimY + 460);
      ctx.stroke();
    }
  }

  // Organic scalloped mossy rim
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

  const lip = ctx.createLinearGradient(0, rimY - 4, 0, rimY + 26);
  lip.addColorStop(0, 'rgba(136, 228, 178, 0.78)');
  lip.addColorStop(0.24, 'rgba(66, 152, 114, 0.85)');
  lip.addColorStop(0.65, 'rgba(28, 72, 56, 0.52)');
  lip.addColorStop(1, 'rgba(20, 40, 35, 0)');
  ctx.fillStyle = lip;
  ctx.fillRect(0, rimY - 2, w, 28);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Builds a continuous sculpted terrain mesh matching `getV4TerrainY(x)` across the valley
 * AND cleanly carving out the two Tier 0 Sunken Root Hollows!
 */
function buildSculptedTerrainGeometry(
  regionId: V7RegionId,
  minX: number,
  maxX: number,
  step: number,
  bottomY: number
): THREE.BufferGeometry {
  const xs: number[] = [];
  for (let x = minX; x <= maxX + 0.001; x += step) xs.push(Math.min(maxX, x));
  const segs = xs.length - 1;
  const positions = new Float32Array(xs.length * 2 * 3);
  const uvs = new Float32Array(xs.length * 2 * 2);
  const indices: number[] = [];
  const uvOffsetTop = 56 / 1024; // Align mossy rim directly to terrainY!

  for (let i = 0; i < xs.length; i += 1) {
    const x = xs[i];
    const yTop = getV4TerrainY(x, regionId) + 0.78; // Top texture grass margin sits above surface
    const vi = i * 2;
    positions[vi * 3] = x;
    positions[vi * 3 + 1] = yTop;
    positions[vi * 3 + 2] = 0;
    positions[(vi + 1) * 3] = x;
    positions[(vi + 1) * 3 + 1] = bottomY;
    positions[(vi + 1) * 3 + 2] = 0;

    const u = (x - minX) / 14.0;
    uvs[vi * 2] = u;
    uvs[vi * 2 + 1] = 1.0 - uvOffsetTop + 0.055;
    uvs[(vi + 1) * 2] = u;
    uvs[(vi + 1) * 2 + 1] = 0.0;
  }

  for (let i = 0; i < segs; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 32, 6, 128, 32, 122);
  g.addColorStop(0, 'rgba(2, 8, 14, 0.92)');
  g.addColorStop(0.48, 'rgba(2, 8, 14, 0.65)');
  g.addColorStop(0.8, 'rgba(2, 8, 14, 0.2)');
  g.addColorStop(1, 'rgba(2, 8, 14, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 64);
  return new THREE.CanvasTexture(c);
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
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.72)';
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

function createBrambleWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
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
      ctx.strokeStyle = 'rgba(110, 231, 183, 0.85)';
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

function createSlashArcTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Luminous Hollow Knight / Ori style tapered crescent slash sweeping toward RIGHT (+X)
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(28, 22);
  ctx.quadraticCurveTo(476, 48, 496, 128);
  ctx.quadraticCurveTo(476, 208, 28, 234);
  ctx.quadraticCurveTo(352, 168, 358, 128);
  ctx.quadraticCurveTo(352, 88, 28, 22);
  ctx.closePath();

  const grad = ctx.createLinearGradient(40, 128, 496, 128);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.36)');
  grad.addColorStop(0.78, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 1.0)');
  ctx.fillStyle = grad;
  ctx.fill();

  // Soft outer rim glow defining exact maximum attack reach edge!
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = 7;
  ctx.shadowColor = 'rgba(255, 255, 255, 0.95)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(76, 28);
  ctx.quadraticCurveTo(476, 50, 495, 128);
  ctx.quadraticCurveTo(476, 206, 76, 228);
  ctx.stroke();

  // Delicate energy streak flecks along wake
  ctx.shadowBlur = 6;
  for (let i = 0; i < 16; i += 1) {
    const t = i / 15;
    const x = 140 + Math.sin(t * Math.PI) * 320 + (i % 3) * 14 - 16;
    const y = 38 + t * 180;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.arc(x, y, 1.8 + (i % 3) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNovaRingTexture(): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s * 0.5;
  const cy = s * 0.5;

  const g = ctx.createRadialGradient(cx, cy, s * 0.24, cx, cy, s * 0.49);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.0)');
  g.addColorStop(0.62, 'rgba(255, 255, 255, 0.14)');
  g.addColorStop(0.86, 'rgba(255, 255, 255, 0.88)');
  g.addColorStop(0.95, 'rgba(255, 255, 255, 0.96)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.49, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMistWraithTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  const cloak = ctx.createRadialGradient(128, 128, 22, 128, 160, 140);
  cloak.addColorStop(0, 'rgba(153, 246, 228, 0.95)');
  cloak.addColorStop(0.45, 'rgba(20, 184, 166, 0.78)');
  cloak.addColorStop(0.82, 'rgba(15, 76, 92, 0.42)');
  cloak.addColorStop(1, 'rgba(10, 40, 48, 0)');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(128, 30);
  ctx.bezierCurveTo(188, 44, 210, 126, 200, 216);
  ctx.quadraticCurveTo(176, 260, 164, 304);
  ctx.quadraticCurveTo(146, 244, 132, 298);
  ctx.quadraticCurveTo(118, 250, 96, 306);
  ctx.quadraticCurveTo(78, 252, 58, 214);
  ctx.bezierCurveTo(46, 126, 68, 44, 128, 30);
  ctx.closePath();
  ctx.fill();
  // Hood glow + eyes
  ctx.fillStyle = '#042f2e';
  ctx.beginPath();
  ctx.ellipse(128, 118, 32, 38, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.shadowColor = '#99f6e4';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(116, 116, 7, 4, -0.2, 0, Math.PI * 2);
  ctx.ellipse(140, 116, 7, 4, 0.2, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createToxicPoolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 18, 0, 128);
  g.addColorStop(0, 'rgba(190, 242, 100, 0.0)');
  g.addColorStop(0.28, 'rgba(163, 230, 53, 0.72)');
  g.addColorStop(0.62, 'rgba(77, 124, 15, 0.68)');
  g.addColorStop(1, 'rgba(20, 48, 24, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 18; i += 1) {
    const bx = 24 + (i * 29) % 464;
    const by = 40 + (i % 4) * 14;
    const r = 8 + (i % 3) * 6;
    const bg = ctx.createRadialGradient(bx, by, 1, bx, by, r);
    bg.addColorStop(0, 'rgba(236, 252, 203, 0.85)');
    bg.addColorStop(1, 'rgba(132, 204, 22, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createThornStripTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  for (let i = 0; i < 6; i += 1) {
    const x = 22 + i * 42;
    const h = 76 + (i % 2) * 26;
    const lean = (i % 2 === 0 ? 1 : -1) * 10;
    const tg = ctx.createLinearGradient(x, 128, x + lean, 128 - h);
    tg.addColorStop(0, '#270b1a');
    tg.addColorStop(0.55, '#881337');
    tg.addColorStop(1, '#fda4af');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(x - 16, 128);
    ctx.quadraticCurveTo(x - 4, 128 - h * 0.55, x + lean, 128 - h);
    ctx.quadraticCurveTo(x + 8, 128 - h * 0.45, x + 16, 128);
    ctx.closePath();
    ctx.fill();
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

  private regionGroup = new THREE.Group();
  private hemiLight!: THREE.HemisphereLight;
  private texCache = new Map<string, THREE.Texture>();
  private baseUrl = './';
  private texLoader = new THREE.TextureLoader();

  private forestUniforms = createForestUniformBundle();
  private bgMesh!: THREE.Mesh;
  private fireflies: THREE.Points | null = null;
  private fireflyBase: Float32Array | null = null;
  private leaves: THREE.Points | null = null;
  private leafBase: Float32Array | null = null;
  private particlePoints: THREE.Points | null = null;
  private updraftStreams: THREE.Mesh[] = [];

  private heroRig: FoxGlbRig;
  private heroShadow: THREE.Mesh;
  private heroLight: THREE.PointLight;
  private slashLight: THREE.PointLight;

  private wolfLib: WolfGlbLibrary;
  private wolfNodes = new Map<string, WolfVisualNode>();
  private bounceNodes = new Map<string, BounceVisualNode>();
  private portalNodes = new Map<string, PortalVisualNode>();
  private crumbleNodes = new Map<string, { mesh: THREE.Mesh; baseX: number }>();
  private movingPlatNodes = new Map<string, THREE.Mesh>();
  private bashLanternNodes = new Map<string, { group: THREE.Group; ring: THREE.Mesh; light: THREE.PointLight }>();
  private secretWallNodes = new Map<string, { mesh: THREE.Mesh; baseX: number }>();
  private chestNodes = new Map<string, { mesh: THREE.Mesh; light: THREE.PointLight; opened: boolean }>();
  private arenaGateNodes = new Map<string, { left: THREE.Mesh; right: THREE.Mesh }>();
  private npcNodes = new Map<string, { group: THREE.Group; sprite: THREE.Mesh; prompt: THREE.Mesh }>();
  private telegraphMeshes = new Map<string, { warn: THREE.Mesh; spike: THREE.Mesh }>();
  private beamMeshes = new Map<string, THREE.Mesh>();
  private bashAimGroup: THREE.Group;
  private bashAimRing: THREE.Mesh;
  private bashHeroArrow: THREE.Mesh;
  private bashDeflectArrow: THREE.Mesh;
  private counterRing: THREE.Mesh;
  private lastPogoTimer = 0;
  private relicNodes = new Map<string, { group: THREE.Group; gem: THREE.Mesh; ring: THREE.Mesh }>();
  private orbMeshes = new Map<string, THREE.Mesh>();
  private starAltarGroup: THREE.Group | null = null;
  private brambleMesh!: THREE.Mesh;
  private sealNodes = new Map<string, SealNode>();
  private loreGlowMeshes = new Map<string, THREE.Mesh>();
  private shrineNodes = new Map<string, { flame: THREE.Mesh; ring: THREE.Mesh; light: THREE.PointLight }>();
  private shardNodes = new Map<string, { group: THREE.Group; gem: THREE.Mesh; ring: THREE.Mesh }>();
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
  private slashArcs: SlashArcVfx[] = [];
  private lastAttackPhase = 'none';
  private lastActionName = 'idle';

  private wispTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private slashTex: THREE.CanvasTexture;
  private novaTex: THREE.CanvasTexture;
  /** 0 = Vừa (Z=34.0, default deep forest view), 1 = Toàn Cảnh (Z=48.0), 2 = Cận Cảnh (Z=20.0) */
  private camZoomLevel: 0 | 1 | 2 = 0;
  private camLookAhead = 0;
  private camAnchorY = 0;
  private camLastHeroX = 0;
  private camInitialized = false;
  private width = 1280;
  private height = 720;

  constructor(canvas: HTMLCanvasElement, initialState: V4ExplorationState) {
    this.canvas = canvas;
    this.baseUrl = import.meta.env?.BASE_URL ?? './';

    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.5, 280);
    this.camera.position.set(initialState.hero.x, 6.2, 34.0);

    // Rich dark deep-forest teal background (moody chiaroscuro foundation!)
    this.scene.background = new THREE.Color(0x040d14);
    this.scene.fog = new THREE.FogExp2(0x040e16, 0.0095);
    this.scene.add(this.worldGroup);
    this.worldGroup.add(this.regionGroup);
    this.worldGroup.add(this.fxGroup);

    // Balanced front-key + cool Ori back-rim lights illuminating ONLY the 3D skinned GLB characters!
    // (Preserves rich Blender vertex-color fur gradients, eyes & Form C emerald leaf mantle.)
    this.hemiLight = new THREE.HemisphereLight(0x88d4ee, 0x0f2a2a, 0.72);
    this.scene.add(this.hemiLight);
    const dir = new THREE.DirectionalLight(0xeef8ff, 0.95);
    dir.position.set(10, 18, 22);
    this.scene.add(dir);
    const rimDir = new THREE.DirectionalLight(0x67e8f9, 0.75);
    rimDir.position.set(-14, 12, -14);
    this.scene.add(rimDir);

    this.wispTex = createWispTexture();
    this.shadowTex = createContactShadowTexture();
    this.slashTex = createSlashArcTexture();
    this.novaTex = createNovaRingTexture();

    // V7.0 True 3D Skinned Sketchfab GLB Hero Rigs (reused across all regions!)
    this.heroRig = new FoxGlbRig(this.baseUrl, this.wispTex);
    this.worldGroup.add(this.heroRig.root);
    this.fxGroup.add(this.heroRig.ribbonMain.mesh, this.heroRig.ribbonOff.mesh, this.heroRig.getJumpRingMesh());

    this.wolfLib = new WolfGlbLibrary(this.baseUrl);

    this.heroShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.5),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, opacity: 0.96, depthWrite: false })
    );
    this.heroShadow.renderOrder = 6;
    this.worldGroup.add(this.heroShadow);

    this.heroLight = new THREE.PointLight(0x7ef9ff, 1.8, 14, 1.5);
    this.worldGroup.add(this.heroLight);
    this.slashLight = new THREE.PointLight(0x67e8f9, 0, 14, 1.4);
    this.worldGroup.add(this.slashLight);

    // V8.0 Ori Bash slow-mo aim indicator & Perfect Counter shockwave ring!
    this.bashAimGroup = new THREE.Group();
    this.bashAimGroup.visible = false;
    this.bashAimRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.075, 10, 32),
      new THREE.MeshBasicMaterial({
        color: 0x7ef9ff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    const arrowShape = new THREE.ConeGeometry(0.32, 1.25, 3);
    arrowShape.rotateZ(-Math.PI * 0.5);
    arrowShape.translate(1.85, 0, 0);
    this.bashHeroArrow = new THREE.Mesh(
      arrowShape,
      new THREE.MeshBasicMaterial({
        color: 0x7ef9ff,
        transparent: true,
        opacity: 0.98,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.bashDeflectArrow = new THREE.Mesh(
      arrowShape.clone(),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.bashAimGroup.add(this.bashAimRing, this.bashHeroArrow, this.bashDeflectArrow);
    this.bashAimGroup.renderOrder = 30;
    this.fxGroup.add(this.bashAimGroup);

    this.counterRing = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 2.0),
      new THREE.MeshBasicMaterial({
        map: this.novaTex,
        color: 0x7ef9ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.counterRing.visible = false;
    this.counterRing.renderOrder = 26;
    this.fxGroup.add(this.counterRing);

    this.buildDeepForestWorld(this.baseUrl, this.texLoader, initialState);
    this.initRenderer();
  }

  public rebuildRegion(state: V4ExplorationState): void {
    // Cleanly tear down previous region meshes without touching hero GLBs or WebGLContext!
    this.regionGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !(m instanceof THREE.Material && m.userData?.shared)) m?.dispose?.();
        }
      }
    });
    while (this.regionGroup.children.length > 0) {
      this.regionGroup.remove(this.regionGroup.children[0]);
    }
    this.heartGroup = new THREE.Group();
    this.updraftStreams = [];
    this.bounceNodes.clear();
    this.portalNodes.clear();
    this.crumbleNodes.clear();
    this.movingPlatNodes.clear();
    this.bashLanternNodes.clear();
    this.secretWallNodes.clear();
    this.chestNodes.clear();
    this.arenaGateNodes.clear();
    this.npcNodes.clear();
    for (const tm of this.telegraphMeshes.values()) {
      this.fxGroup.remove(tm.warn, tm.spike);
      tm.warn.geometry.dispose();
      tm.spike.geometry.dispose();
      (tm.warn.material as THREE.Material).dispose();
      (tm.spike.material as THREE.Material).dispose();
    }
    this.telegraphMeshes.clear();
    for (const bm of this.beamMeshes.values()) {
      this.fxGroup.remove(bm);
      bm.geometry.dispose();
      (bm.material as THREE.Material).dispose();
    }
    this.beamMeshes.clear();
    this.relicNodes.clear();
    this.starAltarGroup = null;
    this.sealNodes.clear();
    for (const m of this.orbMeshes.values()) {
      this.fxGroup.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.orbMeshes.clear();
    this.loreGlowMeshes.clear();
    this.shrineNodes.clear();
    this.shardNodes.clear();
    this.gateBeams = [];
    this.fireflies = null;
    this.leaves = null;
    this.fireflyBase = null;
    this.leafBase = null;

    for (const wn of this.wolfNodes.values()) {
      wn.rig?.dispose();
      this.regionGroup.remove(wn.group);
    }
    this.wolfNodes.clear();

    for (const m of this.projMeshes.values()) {
      this.fxGroup.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.projMeshes.clear();
    for (const sp of this.dmgSprites.values()) {
      this.fxGroup.remove(sp);
      sp.material.map?.dispose();
      sp.material.dispose();
    }
    this.dmgSprites.clear();
    for (const s of this.slashArcs) {
      this.fxGroup.remove(s.mesh);
      s.mesh.geometry.dispose();
      (s.mesh.material as THREE.Material).dispose();
    }
    this.slashArcs = [];

    this.camInitialized = false;
    this.lastAttackPhase = 'none';
    this.lastActionName = 'idle';
    this.buildDeepForestWorld(this.baseUrl, this.texLoader, state);
  }

  private buildDeepForestWorld(baseUrl: string, loader: THREE.TextureLoader, state: V4ExplorationState): void {
    const theme =
      state.regionId === 'fungal_caverns'
        ? REGION_VISUAL_THEMES.fungal_caverns
        : state.regionId === 'misty_marsh'
          ? REGION_VISUAL_THEMES.misty_marsh
          : state.regionId === 'skyroot_spire'
            ? REGION_VISUAL_THEMES.skyroot_spire
            : state.regionId === 'elderwood_sanctum'
              ? REGION_VISUAL_THEMES.elderwood_sanctum
              : REGION_VISUAL_THEMES.ancient_canopy;
    this.scene.background = new THREE.Color(theme.bgHex);
    this.scene.fog = new THREE.FogExp2(theme.fogHex, theme.fogDensity);
    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);

    const loadTex = (path: string) => {
      const cached = this.texCache.get(path);
      if (cached) return cached;
      const t = loader.load(`${baseUrl}${path}`);
      t.colorSpace = THREE.SRGBColorSpace;
      this.texCache.set(path, t);
      return t;
    };

    const bgTex =
      state.regionId === 'ancient_canopy'
        ? loadTex('assets/v3/bg_forest_wide.jpg')
        : this.getOrCreatePainterTex(`__biome_bg_${state.regionId}`, () =>
            createBiomeBackdropTexture(state.regionId)
          );
    const treeTex = loadTex('assets/v3/tree_ancient.png');
    const fernTex = loadTex('assets/v3/prop_1.png');
    const bushTex = loadTex('assets/v5/foliage/bush.png');
    const grassTex = loadTex('assets/v5/foliage/grass_tuft.png');
    const bounceTex = loadTex('assets/v5/foliage/bounce_shroom.png');
    const climbTex = loadTex('assets/v5/foliage/climb_trunk.png');
    const vineTex = loadTex('assets/v5/foliage/hanging_vine.png');
    const branchTex = loadTex('assets/v5/foliage/fg_canopy_branch.png');
    const platRootTex = loadTex('assets/v4/platforms/plat_root.png');
    const platCanopyTex = loadTex('assets/v4/platforms/plat_canopy.png');
    const platStoneTex = loadTex('assets/v4/platforms/plat_moss_stone.png');
    const beamTex = createMoonbeamTexture();

    // 1. Moody Chiaroscuro Backdrop (unique hand-painted biome per region!)
    this.bgMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(state.regionId === 'ancient_canopy' ? 290 : 210, state.regionId === 'ancient_canopy' ? 150 : 108),
      state.regionId === 'ancient_canopy'
        ? createForestLitMaterial(bgTex, this.forestUniforms, {
            tint: new THREE.Color(...theme.bgTint),
            ambient: 0.25,
            poolStrength: 0.78,
            heroGlowGain: 0.45,
            fogStrength: 0.22
          })
        : new THREE.MeshBasicMaterial({
            map: bgTex,
            transparent: false,
            depthWrite: false
          })
    );
    this.bgMesh.position.set(0, state.regionId === 'ancient_canopy' ? 20 : 16, -32);
    this.regionGroup.add(this.bgMesh);

    // 2. Far towering silhouettes (trees in canopy, bioluminescent columns in caverns!)
    for (let x = -80; x <= 84; x += 13) {
      const idx = Math.round((x + 80) / 13);
      const h = 34.0 + (idx % 3) * 5.0;
      const flip = idx % 2 === 0 ? 1 : -1;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(h * 0.82 * flip, h),
        createForestLitMaterial(treeTex, this.forestUniforms, {
          tint: new THREE.Color(...theme.farTreeTint),
          ambient: 0.28,
          poolStrength: 0.82,
          swayAmp: state.regionId === 'fungal_caverns' ? 0.08 : 0.34,
          swaySpeed: 0.68,
          swayPhase: idx * 1.3,
          fogStrength: 0.28,
          heroGlowGain: 0.6
        })
      );
      mesh.position.set(x, h * 0.5 - 3.6, -15.0);
      this.regionGroup.add(mesh);
    }

    // 3. Midground cathedral framing pillars
    for (let x = -74; x <= 78; x += 11.5) {
      const i = Math.round((x + 74) / 11.5);
      const h = 28.0 + (i % 3) * 4.5;
      const flip = i % 2 === 0 ? 1 : -1;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(h * 0.82 * flip, h),
        createForestLitMaterial(treeTex, this.forestUniforms, {
          tint:
            state.regionId === 'fungal_caverns'
              ? new THREE.Color(...theme.midTreeTint)
              : x > 32
                ? new THREE.Color(0.95, 0.96, 0.84)
                : new THREE.Color(...theme.midTreeTint),
          ambient: 0.32,
          poolStrength: 0.95,
          swayAmp: state.regionId === 'fungal_caverns' ? 0.06 : 0.42,
          swaySpeed: 0.86,
          swayPhase: i * 1.7,
          heroGlowGain: 0.95
        })
      );
      mesh.position.set(x, h * 0.5 - 2.6, -5.2);
      this.regionGroup.add(mesh);
    }

    // 3b. Giant glowing background mushrooms in Fungal Caverns!
    if (state.regionId === 'fungal_caverns') {
      for (let x = -40; x <= 42; x += 16) {
        const capH = 7.2 + Math.abs(Math.sin(x * 0.4)) * 3.8;
        const shroom = new THREE.Mesh(
          new THREE.PlaneGeometry(capH * 1.05, capH),
          createForestLitMaterial(bounceTex, this.forestUniforms, {
            tint: x % 32 === 0 ? new THREE.Color(1.05, 0.58, 1.38) : new THREE.Color(0.45, 1.15, 1.35),
            ambient: 0.72,
            poolStrength: 0.95,
            heroGlowGain: 0.9
          })
        );
        shroom.position.set(x, capH * 0.44 - 0.5, -3.4);
        shroom.renderOrder = 1;
        this.regionGroup.add(shroom);
      }
    }

    // 4. Diagonal sunlit/moonlit or bioluminescent spore shafts
    const shafts = [
      { x: -38.0, y: 12.0, w: 9.5, h: 32, col: theme.shaftCols[0], op: 0.26 },
      { x: -27.0, y: 9.0, w: 8.5, h: 28, col: theme.shaftCols[1], op: 0.24 },
      { x: -6.5, y: 10.0, w: 8.0, h: 30, col: theme.shaftCols[2], op: 0.22 },
      { x: 11.3, y: -0.5, w: 6.2, h: 10, col: theme.shaftCols[3], op: 0.26 },
      { x: 28.5, y: 9.5, w: 9.5, h: 28, col: theme.shaftCols[4], op: 0.24 },
      { x: 41.8, y: 11.5, w: 12.5, h: 32, col: theme.shaftCols[5], op: 0.32 }
    ];
    for (const s of shafts) {
      const bm = new THREE.Mesh(
        new THREE.PlaneGeometry(s.w, s.h),
        new THREE.MeshBasicMaterial({
          map: beamTex,
          color: s.col,
          transparent: true,
          opacity: s.op,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      bm.position.set(s.x, s.y, -2.2);
      bm.rotation.z = -0.22;
      bm.renderOrder = 1;
      this.regionGroup.add(bm);
    }

    // 5. Dark subterranean cavern back walls & gnarled root side pillars framing Tier 0 chasms
    for (const [cMin, cMax] of getRegionChasmBounds(state.regionId)) {
      const cx = (cMin + cMax) * 0.5;
      const cw = cMax - cMin + 0.6;
      const cavBack = new THREE.Mesh(
        new THREE.PlaneGeometry(cw + 1.4, 5.8),
        createForestLitMaterial(climbTex, this.forestUniforms, {
          tint:
            state.regionId === 'fungal_caverns'
              ? new THREE.Color(0.28, 0.22, 0.48)
              : new THREE.Color(0.22, 0.3, 0.36),
          ambient: 0.24,
          poolStrength: 0.45,
          heroGlowGain: 1.3
        })
      );
      cavBack.position.set(cx, -2.1, -0.95);
      cavBack.renderOrder = 1;
      this.regionGroup.add(cavBack);

      for (const side of [-1, 1]) {
        const wall = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 5.1),
          createForestLitMaterial(climbTex, this.forestUniforms, {
            tint:
              state.regionId === 'fungal_caverns'
                ? new THREE.Color(0.42, 0.34, 0.72)
                : new THREE.Color(0.42, 0.56, 0.52),
            ambient: 0.28,
            poolStrength: 0.65,
            heroGlowGain: 1.15
          })
        );
        wall.position.set(cx + side * (cw * 0.5 + 0.05), -2.2, 0.14);
        wall.renderOrder = 4;
        this.regionGroup.add(wall);
      }
    }

    // 6. Sculpted rolling terrain ribbon matching `getV4TerrainY(x, regionId)`!
    const floorTex = createSolidForestFloorTexture();
    const terrainGeo = buildSculptedTerrainGeometry(state.regionId, -68, 70, 0.5, -18.0);
    const terrainMesh = new THREE.Mesh(
      terrainGeo,
      createForestLitMaterial(floorTex, this.forestUniforms, {
        tint: new THREE.Color(...theme.floorTint),
        ambient: 0.36,
        poolStrength: 0.98,
        heroGlowGain: 0.92
      })
    );
    terrainMesh.position.z = 0.06;
    terrainMesh.renderOrder = 2;
    this.regionGroup.add(terrainMesh);

    // 7. Climbable Ancient Tree-Trunk / Stone Pillars
    for (const cw of state.climbWalls) {
      const h = cw.yMax - cw.yMin;
      const trunk = new THREE.Mesh(
        new THREE.PlaneGeometry(cw.width * 1.48, h + 0.8),
        createForestLitMaterial(climbTex, this.forestUniforms, {
          tint:
            state.regionId === 'fungal_caverns'
              ? new THREE.Color(0.76, 0.72, 1.1)
              : new THREE.Color(0.86, 0.96, 0.9),
          ambient: 0.34,
          poolStrength: 0.95,
          heroGlowGain: 0.95
        })
      );
      trunk.position.set(cw.x, (cw.yMin + cw.yMax) * 0.5, -0.25);
      trunk.renderOrder = 2;
      this.regionGroup.add(trunk);
    }

    // 8. Multi-Tier Platforms
    for (const p of state.platforms) {
      const tex =
        p.style === 'moss_stone' ? platStoneTex : p.style === 'canopy' ? platCanopyTex : platRootTex;
      const platH = p.dropGrate ? 0.96 : 1.48;
      const mat = createForestLitMaterial(tex, this.forestUniforms, {
        tint: p.dropGrate
          ? new THREE.Color(0.75, 1.15, 0.98)
          : state.regionId === 'fungal_caverns'
            ? new THREE.Color(0.88, 0.78, 1.2)
            : new THREE.Color(1, 1, 1),
        ambient: 0.4,
        poolStrength: 0.96,
        heroGlowGain: 0.98
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(p.width * 1.02, platH), mat);
      m.position.set(p.x, p.y - platH * (0.5 - 0.15), -0.06);
      m.renderOrder = 3;
      this.regionGroup.add(m);
      if (p.crumble) {
        mat.uniforms.uTint.value.setHex(0xfbbf24);
        this.crumbleNodes.set(p.id, { mesh: m, baseX: p.x });
      }
      if (p.moveAxis) {
        mat.uniforms.uTint.value.setHex(0x9ef7ff);
        this.movingPlatNodes.set(p.id, m);
      }
    }

    // 8a. V8.0 Bash Lanterns
    const lanternTex = this.getOrCreatePainterTex('__bash_lantern__', () => createBashLanternTexture());
    for (const l of state.bashLanterns) {
      const lg = new THREE.Group();
      lg.position.set(l.x, l.y, 0.28);
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(1.55, 1.55),
        new THREE.MeshBasicMaterial({
          map: lanternTex,
          color: l.color ?? '#7ef9ff',
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.028, 8, 32),
        new THREE.MeshBasicMaterial({
          color: l.color ?? '#7ef9ff',
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const light = new THREE.PointLight(new THREE.Color(l.color ?? '#7ef9ff').getHex(), 4.2, 8.5, 1.4);
      lg.add(sp, ring, light);
      this.regionGroup.add(lg);
      this.bashLanternNodes.set(l.id, { group: lg, ring, light });
    }

    // 8b-v8. Cracked Secret Walls
    const secretTex = this.getOrCreatePainterTex('__secret_wall__', () => createSecretWallTexture());
    for (const sw of state.secretWalls) {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(sw.width * 1.18, sw.height),
        new THREE.MeshBasicMaterial({ map: secretTex, transparent: true, depthWrite: false })
      );
      mesh.position.set(sw.x, sw.y + sw.height * 0.5, 0.22);
      mesh.renderOrder = 8;
      this.regionGroup.add(mesh);
      this.secretWallNodes.set(sw.id, { mesh, baseX: sw.x });
    }

    // 8c-v8. Physical Treasure Chests
    const chestClosedTex = this.getOrCreatePainterTex('__chest_closed__', () => createChestTexture(false));
    const chestOpenTex = this.getOrCreatePainterTex('__chest_open__', () => createChestTexture(true));
    for (const ch of state.chests) {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.9, 1.42),
        new THREE.MeshBasicMaterial({
          map: ch.opened ? chestOpenTex : chestClosedTex,
          transparent: true,
          depthWrite: false
        })
      );
      mesh.position.set(ch.x, ch.y + 0.65, 0.24);
      mesh.renderOrder = 9;
      const light = new THREE.PointLight(0xfde047, ch.opened ? 1.8 : 5.4, 9.0, 1.4);
      light.position.set(ch.x, ch.y + 1.0, 1.1);
      this.regionGroup.add(mesh, light);
      this.chestNodes.set(ch.id, { mesh, light, opened: ch.opened });
    }

    // 8d-v8. Combat Arena Energy Gates
    for (const ar of state.combatArenas) {
      const gMat = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const left = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 8.8), gMat);
      const right = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 8.8), gMat.clone());
      left.position.set(ar.xMin, 4.0, 0.3);
      right.position.set(ar.xMax, 4.0, 0.3);
      left.visible = ar.state === 'active';
      right.visible = ar.state === 'active';
      this.regionGroup.add(left, right);
      this.arenaGateNodes.set(ar.id, { left, right });
    }

    // 8e-v8. Ancient Owl Sage NPC (`Cụ Cú Cổ Ngữ` — hand-painted Ori-style PNG!)
    const owlTex = loadTex('assets/v8/npc_owl_sage.png') ?? this.getOrCreatePainterTex('__owl_npc__', () => createOwlNpcTexture());
    for (const npc of state.npcs) {
      const ng = new THREE.Group();
      ng.position.set(npc.x, npc.y, 0.14);
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(2.65, 2.65),
        new THREE.MeshBasicMaterial({ map: owlTex, transparent: true, depthWrite: false })
      );
      sp.position.y = 1.24;
      sp.renderOrder = 11;
      const prompt = new THREE.Mesh(
        new THREE.PlaneGeometry(0.46, 0.46),
        new THREE.MeshBasicMaterial({
          color: 0xfde047,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      prompt.rotation.z = Math.PI * 0.25;
      prompt.position.y = 2.8;
      prompt.visible = false;
      const nl = new THREE.PointLight(0x7ef9ff, 3.8, 8.0, 1.4);
      nl.position.set(0.6, 1.8, 1.2);
      ng.add(sp, prompt, nl);
      this.regionGroup.add(ng);
      this.npcNodes.set(npc.id, { group: ng, sprite: sp, prompt });
    }

    // 8b. Terrain Hazards (painterly toxic mist pools & curving jagged thorns!)
    for (const hz of state.hazards) {
      const w = hz.xMax - hz.xMin;
      const cx = (hz.xMin + hz.xMax) * 0.5;
      if (hz.kind === 'toxic_pool') {
        let pTex = this.texCache.get('__toxic_pool__') as THREE.CanvasTexture | undefined;
        if (!pTex) {
          pTex = createToxicPoolTexture();
          this.texCache.set('__toxic_pool__', pTex);
        }
        const pool = new THREE.Mesh(
          new THREE.PlaneGeometry(w + 0.6, 1.35),
          new THREE.MeshBasicMaterial({
            map: pTex,
            transparent: true,
            opacity: 0.92,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        pool.position.set(cx, hz.y + 0.48, 0.22);
        pool.renderOrder = 5;
        const glow = new THREE.PointLight(0xa3e635, 3.6, w + 4, 1.4);
        glow.position.set(cx, hz.y + 1.0, 1.2);
        this.regionGroup.add(pool, glow);
      } else {
        let tTex = this.texCache.get('__thorn_strip__') as THREE.CanvasTexture | undefined;
        if (!tTex) {
          tTex = createThornStripTexture();
          this.texCache.set('__thorn_strip__', tTex);
        }
        const strip = new THREE.Mesh(
          new THREE.PlaneGeometry(w + 0.2, 1.28),
          new THREE.MeshBasicMaterial({
            map: tTex,
            transparent: true,
            depthWrite: false
          })
        );
        strip.position.set(cx, hz.y + 0.56, 0.24);
        strip.renderOrder = 6;
        this.regionGroup.add(strip);
      }
    }

    // 8c. Collectible Relics (Ngọc Cổ Ngữ!)
    for (const rel of state.relics) {
      const rg = new THREE.Group();
      rg.position.set(rel.x, rel.y, 0.3);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 1),
        new THREE.MeshBasicMaterial({ color: 0xfde047 })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.055, 8, 28),
        new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const gl = new THREE.PointLight(0xfbbf24, 5.2, 9.0, 1.4);
      rg.add(gem, ring, gl);
      this.regionGroup.add(rg);
      this.relicNodes.set(rel.id, { group: rg, gem, ring });
    }

    // 8d. Star Altar (Skyroot Spire pinnacle!)
    if (typeof state.starAltarX === 'number') {
      const ag = new THREE.Group();
      ag.position.set(state.starAltarX, 2.2, 0.22);
      const star = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.85, 0),
        new THREE.MeshBasicMaterial({ color: 0xfef08a })
      );
      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(1.55, 0.08, 10, 40),
        new THREE.MeshBasicMaterial({
          color: 0x93c5fd,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const light = new THREE.PointLight(0xfde047, 11.5, 22, 1.2);
      ag.add(star, ring1, light);
      this.regionGroup.add(ag);
      this.starAltarGroup = ag;
    }

    // 9. Interactive Swaying Foliage / Spore Grass
    let seed = state.regionId === 'fungal_caverns' ? 4242 : 1337;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    const grassMatBase = (tex: THREE.Texture, tintHex: number, amp: number, sens: number, phase: number) =>
      createInteractiveGrassMaterial(tex, this.forestUniforms, {
        tint: new THREE.Color(tintHex),
        ambient: 0.34,
        swayAmp: amp,
        swaySpeed: 1.45 + (phase % 0.8),
        swayPhase: phase,
        bendSensitivity: sens
      });

    for (let x = -46; x <= 48; x += 0.72) {
      const tx = x + (rng() - 0.5) * 0.35;
      const ty = getV4TerrainY(tx, state.regionId);
      const isBush = rng() < 0.26;
      const h = isBush ? 1.85 + rng() * 1.0 : 0.68 + rng() * 0.48;
      const w = isBush ? h * 1.28 : h * 1.25;
      const front = !isBush && rng() < 0.46;
      const tex = isBush ? bushTex : grassTex;
      const tint =
        state.regionId === 'fungal_caverns'
          ? front
            ? 0x9b89ea
            : 0x7dd3fc
          : front
            ? 0x8ec8ba
            : 0xdaf4ec;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w * (rng() < 0.5 ? 1 : -1), h, 1, 2),
        grassMatBase(tex, tint, isBush ? 0.1 : 0.26, isBush ? 0.55 : 1.35, rng() * Math.PI * 2)
      );
      m.geometry.translate(0, h * 0.45, 0);
      m.position.set(tx, ty - 0.08, front ? 0.36 : -0.22);
      m.renderOrder = front ? 24 : 4;
      this.regionGroup.add(m);
    }

    for (const p of state.platforms) {
      if (p.dropGrate) continue;
      const count = 4;
      for (let k = 0; k < count; k += 1) {
        const ox = ((k / Math.max(1, count - 1)) - 0.5) * p.width * 0.78 + (rng() - 0.5) * 0.4;
        const isBush = k === 0 || k === count - 1 ? rng() < 0.55 : false;
        const h = isBush ? 1.15 + rng() * 0.45 : 0.8 + rng() * 0.42;
        const tint = state.regionId === 'fungal_caverns' ? 0xa5b4fc : 0xd8f8ee;
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(h * 1.22, h, 1, 2),
          grassMatBase(isBush ? bushTex : grassTex, tint, isBush ? 0.08 : 0.18, 1.0, rng() * 6.28)
        );
        m.geometry.translate(0, h * 0.45, 0);
        m.position.set(p.x + ox, p.y - 0.06, -0.12);
        m.renderOrder = 4;
        this.regionGroup.add(m);
      }
    }

    // 10. Bioluminescent Bounce Mushrooms
    for (const bp of state.bouncePads) {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(2.55, 2.55),
        createForestLitMaterial(bounceTex, this.forestUniforms, {
          tint:
            state.regionId === 'fungal_caverns'
              ? new THREE.Color(1.22, 0.85, 1.4)
              : new THREE.Color(1.05, 1.18, 1.12),
          ambient: 0.78,
          poolStrength: 0.9,
          heroGlowGain: 0.85
        })
      );
      m.geometry.translate(0, 1.15, 0);
      m.position.set(bp.x, bp.y - 0.08, 0.05);
      m.renderOrder = 5;
      const glow = new THREE.PointLight(
        state.regionId === 'fungal_caverns' ? 0xe879f9 : 0x5eead4,
        5.0,
        10.0,
        1.5
      );
      glow.position.set(bp.x, bp.y + 1.4, 1.2);
      this.regionGroup.add(m, glow);
      this.bounceNodes.set(bp.id, { mesh: m, glow, baseY: bp.y - 0.08 });
    }

    // 11. Vertical Shimmering Wind / Spore Updraft Streams
    for (const ud of state.updrafts) {
      const h = ud.yMax - ud.yMin;
      for (let s = 0; s < 3; s += 1) {
        const ribbon = new THREE.Mesh(
          new THREE.PlaneGeometry(0.45 + s * 0.25, h * 0.65),
          new THREE.MeshBasicMaterial({
            map: beamTex,
            color: state.regionId === 'fungal_caverns' ? 0xc084fc : 0xa7f3d0,
            transparent: true,
            opacity: 0.16,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        ribbon.position.set(ud.x + (s - 1) * 0.78, (ud.yMin + ud.yMax) * 0.5, -0.35);
        ribbon.userData = { ud, phase: s * 2.1 };
        this.regionGroup.add(ribbon);
        this.updraftStreams.push(ribbon);
      }
    }

    // 12. Hanging Glowing Canopy Vines & Dark Foreground Silhouette Framing
    for (let x = -48; x <= 50; x += 6.5) {
      const vh = 5.5 + Math.abs(Math.sin(x)) * 4.5;
      const yTop = x > -22 && x < 24 ? 17.5 : 15.8;
      const vine = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, vh),
        createForestLitMaterial(vineTex, this.forestUniforms, {
          tint:
            state.regionId === 'fungal_caverns'
              ? new THREE.Color(0.85, 0.65, 1.25)
              : new THREE.Color(0.75, 1.0, 0.92),
          ambient: 0.44,
          poolStrength: 0.88,
          swayAmp: 0.36,
          swaySpeed: 1.05,
          swayPhase: x * 0.5,
          heroGlowGain: 0.85
        })
      );
      vine.position.set(x, yTop - vh * 0.45, 2.2);
      vine.renderOrder = 35;
      this.regionGroup.add(vine);
    }
    for (let x = -54; x <= 58; x += 18) {
      const br = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 9.5),
        new THREE.MeshBasicMaterial({ map: branchTex, transparent: true, opacity: 0.9, depthWrite: false })
      );
      br.position.set(x, 19.8, 3.6);
      br.renderOrder = 42;
      this.regionGroup.add(br);
    }
    for (let x = -66; x <= 68; x += 12) {
      const idx = Math.round((x + 66) / 12);
      const fw = 6.2 + (idx % 2) * 1.4;
      const fg = new THREE.Mesh(
        new THREE.PlaneGeometry(fw * (idx % 2 === 0 ? 1 : -1), fw * 0.72),
        createForestLitMaterial(fernTex, this.forestUniforms, {
          tint: new THREE.Color(0.08, 0.14, 0.22),
          ambient: 0.45,
          swayAmp: 0.24,
          swaySpeed: 1.25,
          swayPhase: idx * 2.1,
          heroGlowGain: 0.35
        })
      );
      fg.position.set(x, -4.6, 3.4);
      fg.renderOrder = 41;
      this.regionGroup.add(fg);
    }

    // 13. Shatterable Bramble / Crystal Wall
    this.brambleMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.8),
      createForestLitMaterial(createBrambleWallTexture(), this.forestUniforms, {
        tint:
          state.regionId === 'fungal_caverns'
            ? new THREE.Color(1.0, 0.65, 1.35)
            : new THREE.Color(1, 1, 1),
        ambient: 0.58,
        poolStrength: 0.85,
        heroGlowGain: 1.1
      })
    );
    this.brambleMesh.position.set(state.brambleWall.x, 2.55, 0.3);
    this.regionGroup.add(this.brambleMesh);

    // 14. Spirit Seals
    for (const seal of state.seals) {
      const group = new THREE.Group();
      group.position.set(seal.x, seal.y, 0.35);
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.46, 0),
        new THREE.MeshBasicMaterial({ color: 0xfde68a })
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.74, 0.055, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.92 })
      );
      const beacon = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, 10.5),
        new THREE.MeshBasicMaterial({
          map: beamTex,
          color: state.regionId === 'fungal_caverns' ? 0xe879f9 : 0x9ef7ff,
          transparent: true,
          opacity: 0.28,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      beacon.position.y = 3.2;
      const light = new THREE.PointLight(0xfde68a, 5.5, 11, 1.4);
      group.add(orb, ring, beacon, light);
      this.regionGroup.add(group);
      this.sealNodes.set(seal.id, { group, orb, ring, beacon, light });
    }

    // 15. Lore Stones
    const loreTex = createPaintedLoreStoneTexture();
    for (const ls of state.loreStones) {
      const g = new THREE.Group();
      g.position.set(ls.x, 0, -0.35);
      const monolith = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 2.8),
        createForestLitMaterial(loreTex, this.forestUniforms, { ambient: 0.44, heroGlowGain: 1.0 })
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
      this.regionGroup.add(g);
      this.loreGlowMeshes.set(ls.id, rune);
    }

    // 15b. Moonlit Sanctuary Shrines
    for (const sh of state.sanctuaries) {
      const g = new THREE.Group();
      g.position.set(sh.x, sh.y, -0.35);
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.42, 1.55, 8),
        new THREE.MeshStandardMaterial({ color: 0x243b45, roughness: 0.78, metalness: 0.12 })
      );
      pillar.position.y = 0.78;
      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 0.42, 8),
        new THREE.MeshStandardMaterial({ color: 0x355c58, roughness: 0.65 })
      );
      cap.position.y = 1.72;
      const flame = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 1),
        new THREE.MeshBasicMaterial({ color: 0x7ef9ff, transparent: true, opacity: 0.92 })
      );
      flame.position.y = 2.28;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.04, 8, 28),
        new THREE.MeshBasicMaterial({
          color: 0x9ef7ff,
          transparent: true,
          opacity: 0.58,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      ring.position.y = 2.28;
      const light = new THREE.PointLight(0x67e8f9, 5.2, 11.0, 1.5);
      light.position.set(0, 2.3, 0.8);
      g.add(pillar, cap, flame, ring, light);
      this.regionGroup.add(g);
      this.shrineNodes.set(sh.id, { flame, ring, light });
    }

    // 15c. Crystalline Soul Shards
    for (const sd of state.soulShards) {
      const g = new THREE.Group();
      g.position.set(sd.x, sd.y, 0.28);
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.38, 0),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
      );
      gem.scale.set(0.75, 1.25, 0.75);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.04, 8, 24),
        new THREE.MeshBasicMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const glow = new THREE.PointLight(0x38bdf8, 4.0, 8.5, 1.5);
      g.add(gem, ring, glow);
      this.regionGroup.add(g);
      this.shardNodes.set(sd.id, { group: g, gem, ring });
    }

    // 15d. Region Transition Portals (swirling vertical vortex!)
    for (const portal of state.portals) {
      const pg = new THREE.Group();
      pg.position.set(portal.x, portal.y + 2.0, 0.12);
      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.11, 10, 36),
        new THREE.MeshBasicMaterial({
          color: portal.targetRegion === 'fungal_caverns' ? 0xc084fc : 0x6ee7b7,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      const innerDisc = new THREE.Mesh(
        new THREE.CircleGeometry(1.32, 32),
        new THREE.MeshBasicMaterial({
          map: this.wispTex,
          color: portal.targetRegion === 'fungal_caverns' ? 0xa855f7 : 0x34d399,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
      const light = new THREE.PointLight(
        portal.targetRegion === 'fungal_caverns' ? 0xc084fc : 0x6ee7b7,
        6.8,
        12.0,
        1.4
      );
      pg.add(outerRing, innerDisc, light);
      this.regionGroup.add(pg);
      this.portalNodes.set(portal.id, { group: pg, outerRing, innerDisc, light });
    }

    // 16. Runic Pedestal & Sealed Gate
    const ped = new THREE.Mesh(
      new THREE.PlaneGeometry(1.4, 2.2),
      createForestLitMaterial(loreTex, this.forestUniforms, { ambient: 0.44, heroGlowGain: 1.0 })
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
    this.regionGroup.add(ped, this.pedestalOrb);

    const archMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 8.6),
      createForestLitMaterial(createPaintedGateArchTexture(), this.forestUniforms, {
        ambient: 0.48,
        poolStrength: 0.95,
        heroGlowGain: 1.05
      })
    );
    archMesh.position.set(state.gateX, 4.1, -0.45);
    this.gateBarrierMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 7.6),
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: state.regionId === 'fungal_caverns' ? 0xfb7185 : 0xc084fc,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.gateBarrierMesh.position.set(state.gateX, 3.6, 0.1);
    this.gateLight = new THREE.PointLight(0xc084fc, 6.5, 13, 1.4);
    this.gateLight.position.set(state.gateX, 3.6, 1.8);
    this.regionGroup.add(archMesh, this.gateBarrierMesh, this.gateLight);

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
      this.regionGroup.add(beam);
      this.gateBeams.push(beam);
    }

    // 17. Memory Sanctuary Heart (Ancient Canopy landmark)
    this.heartGroup.visible = state.regionId === 'ancient_canopy';
    this.heartGroup.position.set(state.heartX, state.heartY, 0.2);
    const heartHalo = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 6.8),
      new THREE.MeshBasicMaterial({
        map: this.wispTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    const heartRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.06, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.85 })
    );
    this.heartLight = new THREE.PointLight(0xfde68a, 10.5, 22, 1.25);
    this.heartGroup.add(heartHalo, heartRing, this.heartLight);
    this.regionGroup.add(this.heartGroup);

    // 18. Fireflies / Glowing Cavern Spores
    const fCount = 260;
    const fPos = new Float32Array(fCount * 3);
    for (let i = 0; i < fCount; i += 1) {
      fPos[i * 3] = -46 + Math.random() * 94;
      fPos[i * 3 + 1] = -3.8 + Math.random() * 20.5;
      fPos[i * 3 + 2] = -5 + Math.random() * 8.5;
    }
    this.fireflyBase = fPos.slice();
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    this.fireflies = new THREE.Points(
      fGeo,
      new THREE.PointsMaterial({
        map: createFireflyTexture(),
        color: theme.fireflyHex,
        size: state.regionId === 'fungal_caverns' ? 0.52 : 0.42,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.regionGroup.add(this.fireflies);

    const lCount = 120;
    const lPos = new Float32Array(lCount * 3);
    for (let i = 0; i < lCount; i += 1) {
      lPos[i * 3] = -48 + Math.random() * 98;
      lPos[i * 3 + 1] = -2 + Math.random() * 20;
      lPos[i * 3 + 2] = -2 + Math.random() * 5;
    }
    this.leafBase = lPos.slice();
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
    this.leaves = new THREE.Points(
      lGeo,
      new THREE.PointsMaterial({
        map: createFireflyTexture(),
        color: theme.leafHex,
        size: 0.34,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.regionGroup.add(this.leaves);

    if (!this.particlePoints) {
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(320 * 3), 3));
      this.particlePoints = new THREE.Points(
        sGeo,
        new THREE.PointsMaterial({
          map: createFireflyTexture(),
          color: 0xfff8dc,
          size: 0.4,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      this.particlePoints.frustumCulled = false;
      this.fxGroup.add(this.particlePoints);
    }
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
      r.toneMappingExposure = 1.06;
      this.renderer = r;

      try {
        const comp = new EffectComposer(r);
        comp.addPass(new RenderPass(this.scene, this.camera));
        comp.addPass(new UnrealBloomPass(new THREE.Vector2(this.width, this.height), 0.14, 0.34, 0.93));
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
    this.camZoomLevel = wide ? 1 : 2;
  }

  public areModelsReady(): boolean {
    return this.heroRig.isReady() && this.wolfLib.isReady();
  }

  public isWideMode(): boolean {
    return this.camZoomLevel === 1;
  }

  private getOrCreatePainterTex(key: string, make: () => THREE.CanvasTexture): THREE.CanvasTexture {
    const existing = this.texCache.get(key) as THREE.CanvasTexture | undefined;
    if (existing) return existing;
    const t = make();
    this.texCache.set(key, t);
    return t;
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

  private getOrCreateWolfNode(w: V4WolfEnemy): WolfVisualNode | null {
    const found = this.wolfNodes.get(w.id);
    if (found) return found;

    const kind = w.enemyKind ?? 'briar_wolf';
    const group = new THREE.Group();
    let rig: WolfGlbRig | undefined;
    let customBody: THREE.Group | undefined;
    let wingL: THREE.Mesh | undefined;
    let wingR: THREE.Mesh | undefined;
    let bossRingInner: THREE.Mesh | undefined;
    let bossRingOuter: THREE.Mesh | undefined;

    if (kind === 'spore_stalker') {
      customBody = new THREE.Group();
      // Hand-painted bioluminescent mushroom sentry using cached bounce_shroom artwork + glowing eyes & spore aura!
      const shroomTex = this.texCache.get('assets/v5/foliage/bounce_shroom.png');
      const bodyMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(2.35, 2.35),
        shroomTex
          ? createForestLitMaterial(shroomTex, this.forestUniforms, {
              tint: new THREE.Color(1.42, 0.62, 1.55),
              ambient: 0.92,
              poolStrength: 0.9,
              heroGlowGain: 0.85
            })
          : new THREE.MeshStandardMaterial({ color: 0x7e22ce, emissive: 0xc084fc, emissiveIntensity: 0.65 })
      );
      bodyMesh.position.y = 1.02;
      bodyMesh.renderOrder = 14;
      const eyeL = new THREE.Mesh(
        new THREE.PlaneGeometry(0.24, 0.24),
        new THREE.MeshBasicMaterial({ map: this.wispTex, color: 0xfde047, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      eyeL.position.set(0.22, 0.96, 0.22);
      eyeL.renderOrder = 15;
      const eyeR = eyeL.clone();
      eyeR.position.set(-0.18, 0.96, 0.22);
      const aura = new THREE.PointLight(0xe879f9, 4.5, 8.5, 1.45);
      aura.position.set(0, 1.35, 0.7);
      customBody.add(bodyMesh, eyeL, eyeR, aura);
      group.add(customBody);
    } else if (kind === 'cavern_bat') {
      customBody = new THREE.Group();
      // Painterly sculpted wing silhouettes (crescent bat wings!) + glowing spirit core & eyes
      let wingTex = this.texCache.get('__bat_wing__') as THREE.CanvasTexture | undefined;
      if (!wingTex) {
        const wingCanvas = document.createElement('canvas');
        wingCanvas.width = 256;
        wingCanvas.height = 128;
        const wctx = wingCanvas.getContext('2d')!;
        const wg = wctx.createLinearGradient(0, 20, 240, 100);
        wg.addColorStop(0, '#c084fc');
        wg.addColorStop(0.35, '#4c1d95');
        wg.addColorStop(1, '#1e1b4b');
        wctx.fillStyle = wg;
        wctx.beginPath();
        wctx.moveTo(8, 60);
        wctx.quadraticCurveTo(90, 4, 248, 28);
        wctx.quadraticCurveTo(190, 62, 200, 108);
        wctx.quadraticCurveTo(140, 72, 118, 102);
        wctx.quadraticCurveTo(72, 68, 42, 92);
        wctx.closePath();
        wctx.fill();
        wctx.strokeStyle = 'rgba(232, 121, 249, 0.85)';
        wctx.lineWidth = 5;
        wctx.stroke();
        wingTex = new THREE.CanvasTexture(wingCanvas);
        wingTex.colorSpace = THREE.SRGBColorSpace;
        this.texCache.set('__bat_wing__', wingTex);
      }

      const wingGeo = new THREE.PlaneGeometry(1.55, 0.82);
      wingGeo.translate(0.72, 0.02, 0);
      const wingMat = new THREE.MeshBasicMaterial({
        map: wingTex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      wingL = new THREE.Mesh(wingGeo, wingMat);
      wingR = new THREE.Mesh(wingGeo, wingMat);
      wingR.rotation.y = Math.PI;
      wingL.renderOrder = 14;
      wingR.renderOrder = 14;

      const core = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({
          map: this.wispTex,
          color: 0xa855f7,
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      core.renderOrder = 15;
      const eye = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.28),
        new THREE.MeshBasicMaterial({
          map: this.wispTex,
          color: 0xf472b6,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      eye.position.set(0.18, 0.08, 0.14);
      eye.renderOrder = 16;
      customBody.add(core, wingL, wingR, eye);
      group.add(customBody);
    } else if (kind === 'mist_wraith') {
      customBody = new THREE.Group();
      let wTex = this.texCache.get('__mist_wraith__') as THREE.CanvasTexture | undefined;
      if (!wTex) {
        wTex = createMistWraithTexture();
        this.texCache.set('__mist_wraith__', wTex);
      }
      const wSprite = new THREE.Mesh(
        new THREE.PlaneGeometry(2.1, 2.65),
        new THREE.MeshBasicMaterial({
          map: wTex,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false
        })
      );
      wSprite.position.y = 0.25;
      wSprite.renderOrder = 15;
      const halo = new THREE.PointLight(0x2dd4bf, 4.4, 8.5, 1.4);
      halo.position.y = 0.5;
      customBody.add(wSprite, halo);
      group.add(customBody);
    } else if (kind === 'shield_beetle') {
      customBody = new THREE.Group();
      const bTex =
        this.texCache.get('assets/v8/enemy_shield_beetle.png') ??
        this.texLoader.load(`${this.baseUrl}assets/v8/enemy_shield_beetle.png`, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
        }) ??
        this.getOrCreatePainterTex('__shield_beetle__', () => createShieldBeetleTexture());
      this.texCache.set('assets/v8/enemy_shield_beetle.png', bTex);
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(2.55 * w.scale, 2.55 * w.scale),
        new THREE.MeshBasicMaterial({ map: bTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
      );
      sp.position.y = 1.15 * w.scale;
      sp.renderOrder = 15;
      customBody.add(sp);
      group.add(customBody);
    } else if (kind === 'boss_root_warden') {
      // Unique towering hand-painted Mushroom Sovereign PNG (NOT a scaled wolf!)
      customBody = new THREE.Group();
      const mTex =
        this.texCache.get('assets/v8/boss_mushroom_sovereign.png') ??
        this.texLoader.load(`${this.baseUrl}assets/v8/boss_mushroom_sovereign.png`, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
        }) ??
        this.getOrCreatePainterTex('__boss_mushroom__', () => createMushroomBossTexture());
      this.texCache.set('assets/v8/boss_mushroom_sovereign.png', mTex);
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(6.2, 6.2),
        new THREE.MeshBasicMaterial({ map: mTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
      );
      sp.position.y = 2.9;
      sp.renderOrder = 16;
      bossRingInner = new THREE.Mesh(
        new THREE.TorusGeometry(2.8, 0.06, 10, 48),
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.48, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      bossRingInner.rotation.x = Math.PI * 0.46;
      bossRingInner.position.set(0, 0.14, 0.08);
      bossRingOuter = new THREE.Mesh(
        new THREE.TorusGeometry(3.15, 0.045, 10, 48),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      bossRingOuter.position.set(0, 2.8, -0.15);
      const aura = new THREE.PointLight(0xc084fc, 10.5, 18.0, 1.3);
      aura.position.set(0, 3.0, 1.8);
      customBody.add(sp, aura);
      group.add(customBody, bossRingInner, bossRingOuter);
    } else if (kind === 'boss_elder_shade') {
      // Unique floating hand-painted Eclipse Entity PNG (NOT a scaled wolf!)
      customBody = new THREE.Group();
      const eTex =
        this.texCache.get('assets/v8/boss_eclipse_entity.png') ??
        this.texLoader.load(`${this.baseUrl}assets/v8/boss_eclipse_entity.png`, (t) => {
          t.colorSpace = THREE.SRGBColorSpace;
        }) ??
        this.getOrCreatePainterTex('__boss_eclipse__', () => createEclipseBossTexture());
      this.texCache.set('assets/v8/boss_eclipse_entity.png', eTex);
      const sp = new THREE.Mesh(
        new THREE.PlaneGeometry(6.0, 6.0),
        new THREE.MeshBasicMaterial({ map: eTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })
      );
      sp.position.y = 2.6;
      sp.renderOrder = 16;
      bossRingInner = new THREE.Mesh(
        new THREE.TorusGeometry(3.0, 0.055, 10, 48),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      bossRingInner.position.set(0, 2.8, -0.18);
      bossRingOuter = new THREE.Mesh(
        new THREE.TorusGeometry(3.55, 0.04, 10, 48),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      bossRingOuter.position.set(0, 2.8, -0.22);
      const aura = new THREE.PointLight(0xfde047, 12.5, 22.0, 1.25);
      aura.position.set(0, 2.8, 2.0);
      customBody.add(sp, aura);
      group.add(customBody, bossRingInner, bossRingOuter);
    } else {
      rig = this.wolfLib.createInstance(w.scale) ?? undefined;
      if (!rig) return null;
      group.add(rig.group);

      if (kind === 'boss_primal_wolf') {
        bossRingInner = new THREE.Mesh(
          new THREE.TorusGeometry(2.6, 0.12, 10, 40),
          new THREE.MeshBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        bossRingInner.rotation.x = Math.PI * 0.46;
        bossRingInner.position.set(0, 0.16, 0.08);
        bossRingOuter = new THREE.Mesh(
          new THREE.TorusGeometry(2.3, 0.09, 10, 36),
          new THREE.MeshBasicMaterial({
            color: 0xfde047,
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        bossRingOuter.position.set(0, 2.2, -0.15);
        group.add(bossRingInner, bossRingOuter);
      }
    }

    const telegraphPip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46 * Math.min(1.5, w.scale), 0.46 * Math.min(1.5, w.scale)),
      new THREE.MeshBasicMaterial({
        color: 0xff3b5c,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    telegraphPip.rotation.z = Math.PI * 0.25;
    telegraphPip.position.set(0, 3.05 * w.scale, 0.24);
    telegraphPip.visible = false;
    group.add(telegraphPip);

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
      new THREE.MeshBasicMaterial({
        color:
          kind === 'boss_root_warden' || kind === 'boss_primal_wolf'
            ? 0xf43f5e
            : kind === 'spore_stalker'
              ? 0xe879f9
              : kind === 'mist_wraith'
                ? 0x2dd4bf
                : kind === 'cavern_bat'
                  ? 0x818cf8
                  : w.isAlpha
                    ? 0xfb7185
                    : 0xc084fc
      })
    );
    hpFill.position.set(0, 2.55 * w.scale, 0.12);

    const rangePip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.32),
      new THREE.MeshBasicMaterial({
        color: 0x7ef9ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    rangePip.rotation.z = Math.PI * 0.25;
    rangePip.position.set(0, 2.86 * w.scale, 0.16);
    rangePip.visible = false;
    group.add(hpBg, hpFill, rangePip);

    this.regionGroup.add(group);
    const node: WolfVisualNode = {
      kind,
      rig,
      customBody,
      wingL,
      wingR,
      bossRingInner,
      bossRingOuter,
      shadow,
      hpBg,
      hpFill,
      rangePip,
      telegraphPip,
      group
    };
    this.wolfNodes.set(w.id, node);
    return node;
  }

  public render(state: V4ExplorationState, dt: number, drawFrame = true): void {
    const t = state.time;
    const h = state.hero;
    const fCfg = V4_FORMS[h.form];

    // Push shared real-time lighting & interactive grass parting uniforms!
    this.forestUniforms.uTime.value = t;
    this.forestUniforms.uHeroPos.value.set(h.x, h.y);
    this.forestUniforms.uHeroVel.value.set(h.vx, h.vy);
    this.forestUniforms.uHeroColor.value.set(fCfg.glow);

    // Fireflies drift
    if (this.fireflies && this.fireflyBase) {
      const attr = this.fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = this.fireflyBase[i] + Math.sin(t * 0.55 + i) * 0.72;
        arr[i + 1] = this.fireflyBase[i + 1] + Math.sin(t * 0.95 + i * 0.4) * 0.42;
      }
      attr.needsUpdate = true;
    }

    // Gentle drifting forest leaves
    if (this.leaves && this.leafBase) {
      const attr = this.leaves.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const drop = (t * (0.45 + (i % 5) * 0.08) + i * 0.3) % 20.0;
        arr[i] = this.leafBase[i] + Math.sin(t * 0.7 + i) * 1.4;
        arr[i + 1] = 17.5 - drop;
      }
      attr.needsUpdate = true;
    }

    // Animate shimmering wind updrafts
    for (const st of this.updraftStreams) {
      const { ud, phase } = st.userData as { ud: { yMin: number; yMax: number }; phase: number };
      const u = ((t * 0.85 + phase) % 1.0);
      st.position.y = ud.yMin + u * (ud.yMax - ud.yMin);
      (st.material as THREE.MeshBasicMaterial).opacity = Math.sin(u * Math.PI) * 0.28;
    }

    // Bounce Mushroom squash-and-stretch spring pulse
    for (const bp of state.bouncePads) {
      const bn = this.bounceNodes.get(bp.id);
      if (!bn) continue;
      if (bp.squishTimer > 0) {
        const k = bp.squishTimer / 0.36;
        const bounce = Math.sin(k * Math.PI * 2.5) * 0.28 * k;
        bn.mesh.scale.set(1 + bounce, 1 - bounce * 0.8, 1);
        bn.glow.intensity = 6.5 + Math.abs(bounce) * 14;
      } else {
        bn.mesh.scale.set(1, 1 + Math.sin(t * 2.4 + bp.x) * 0.025, 1);
        bn.glow.intensity = 4.2 + Math.sin(t * 2.4 + bp.x) * 0.9;
      }
    }

    // Hero V5.0 22-part Feline Live2D Rig
    this.heroRig.update(state, dt);

    // Contact shadow hugs the ACTUAL support surface beneath the hero (terrain OR platform!)
    let supportY = getV4TerrainY(h.x, state.regionId);
    if (h.dropThroughTimer <= 0) {
      for (const p of state.platforms) {
        if (p.crumble && p.crumbleState === 'gone') continue;
        if (Math.abs(h.x - p.x) <= p.width * (p.dropGrate ? 0.5 : 0.46) && p.y <= h.y + 0.12 && p.y > supportY) {
          supportY = p.y;
        }
      }
    }
    const heightAbove = Math.max(0, h.y - supportY);
    this.heroShadow.position.set(h.x + h.facing * 0.08, supportY - 0.04, 0.14);
    this.heroShadow.scale.setScalar(Math.max(0.28, 1 - heightAbove * 0.14));

    // V8.0 Ori Bash Aim Slow-Mo Arrow!
    if (h.bashActive) {
      this.bashAimGroup.visible = true;
      this.bashAimGroup.position.set(h.bashTargetX, h.bashTargetY, 0.58);
      const ang = Math.atan2(h.bashDirY, h.bashDirX);
      this.bashHeroArrow.rotation.z = ang;
      this.bashDeflectArrow.visible = h.bashTargetKind === 'projectile';
      this.bashDeflectArrow.rotation.z = ang + Math.PI;
      this.bashAimRing.scale.setScalar(0.95 + Math.sin(t * 28) * 0.14);
    } else {
      this.bashAimGroup.visible = false;
    }

    // V8.0 Perfect Counter shockwave ring!
    if (h.perfectCounterFlash > 0) {
      const k = 1 - h.perfectCounterFlash / 0.5;
      this.counterRing.visible = true;
      this.counterRing.position.set(h.x, h.y + 1.1, 0.52);
      this.counterRing.scale.setScalar(0.8 + k * 3.8);
      (this.counterRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - k) * 0.92);
    } else {
      this.counterRing.visible = false;
    }

    // V8.0 Downward crescent slash VFX on Pogo Down-Slash!
    if (h.pogoTimer > 0 && this.lastPogoTimer <= 0) {
      const pArc = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.55),
        new THREE.MeshBasicMaterial({
          map: this.slashTex,
          color: 0x7ef9ff,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
      pArc.position.set(h.x, h.y - 0.15, 0.45);
      pArc.rotation.z = -Math.PI * 0.5;
      pArc.renderOrder = 22;
      this.fxGroup.add(pArc);
      this.slashArcs.push({ mesh: pArc, age: 0, maxAge: 0.2, isNova: false, startScale: 0.9, endScale: 1.2, driftX: 0 });
    }
    this.lastPogoTimer = h.pogoTimer;

    const hasShadowDash = state.unlockedAbilities.includes('shadow_dash') && h.action === 'dash';
    this.heroLight.color.set(hasShadowDash ? '#c084fc' : fCfg.glow);
    this.heroLight.position.set(h.x, h.y + 1.4, 2.8);
    this.slashLight.color.set(fCfg.glow);
    this.slashLight.position.set(h.x + h.facing * 1.9, h.y + 1.5, 2.2);
    this.slashLight.intensity =
      h.attackPhase === 'swing' ? (h.action === 'skill1' ? 12 : 7.5) : Math.max(0, this.slashLight.intensity - dt * 26);

    // Soft dash echoes (violet-cyan burst when Shadow Dash is unlocked!)
    this.afterimageTimer -= dt;
    if ((h.action === 'dash' || (h.action === 'skill1' && h.attackPhase === 'swing')) && this.afterimageTimer <= 0) {
      this.afterimageTimer = 0.045;
      const gm = new THREE.Mesh(
        new THREE.PlaneGeometry(hasShadowDash ? 3.1 : 2.6, hasShadowDash ? 2.8 : 2.4),
        new THREE.MeshBasicMaterial({
          map: this.wispTex,
          color: hasShadowDash ? '#c084fc' : fCfg.glow,
          transparent: true,
          opacity: hasShadowDash ? 0.65 : 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      gm.position.set(h.x - h.facing * 0.3, h.y + 1.15, 0.12);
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

    // Exact 1:1 Energy Slash Arcs & 360° Lunar Nova matching hitboxes pixel-for-pixel!
    const enteredSwing =
      h.attackPhase === 'swing' &&
      (this.lastAttackPhase !== 'swing' || this.lastActionName !== h.action);
    this.lastAttackPhase = h.attackPhase;
    this.lastActionName = h.action;

    if (
      enteredSwing &&
      (h.action === 'attack1' || h.action === 'attack2' || h.action === 'attack3' || h.action === 'skill1')
    ) {
      const sp = V4_ATTACK_SPECS[h.action];
      if (h.action === 'skill1' && h.form === 'moonlit') {
        const ring = new THREE.Mesh(
          new THREE.PlaneGeometry(2.0, 2.0),
          new THREE.MeshBasicMaterial({
            map: this.novaTex,
            color: 0x7ef9ff,
            transparent: true,
            opacity: 0.96,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        ring.position.set(h.x, h.y + 1.05, 0.44);
        ring.renderOrder = 22;
        this.fxGroup.add(ring);
        this.slashArcs.push({
          mesh: ring,
          age: 0,
          maxAge: 0.32,
          isNova: true,
          startScale: 0.85,
          endScale: sp.rangeX, // Exact radius = 4.6m (diameter 9.2m)
          driftX: 0
        });
      } else {
        const atkLv = Math.max(0, Math.min(4, state.atkUpgradeLevel ?? 0));
        const evoScale = 1 + atkLv * 0.075;
        const reachMult = (state.equippedRelics.includes('relic_long_blade') ? 1.24 : 1.0) * evoScale;
        const arcW = sp.rangeX * 1.06 * reachMult;
        const arcH =
          (h.action === 'skill1' ? 2.9 : h.action === 'attack3' ? 2.55 : h.action === 'attack2' ? 2.15 : 1.85) *
          evoScale;
        // Visible weapon evolution colors: cyan/emerald -> sapphire-gold -> solar-platinum!
        const arcCol =
          atkLv >= 4
            ? 0xfffbeb
            : atkLv >= 2
              ? h.form === 'knight'
                ? 0xfde047
                : 0xbae6fd
              : h.action === 'attack3' || (h.action === 'skill1' && h.form === 'knight')
                ? 0xfef08a
                : h.form === 'knight'
                  ? 0x6ee7b7
                  : 0x7ef9ff;
        const arc = new THREE.Mesh(
          new THREE.PlaneGeometry(arcW, arcH),
          new THREE.MeshBasicMaterial({
            map: this.slashTex,
            color: arcCol,
            transparent: true,
            opacity: 0.98,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
          })
        );
        // Anchor left tail near hero center so outer white edge sits at exact reach = sp.rangeX!
        arc.position.set(h.x + h.facing * (sp.rangeX * 0.52), h.y + 1.08, 0.44);
        arc.scale.set(h.facing, h.action === 'attack2' ? -1 : 1, 1);
        arc.rotation.z = h.action === 'attack2' ? h.facing * 0.24 : h.action === 'attack3' ? h.facing * -0.08 : 0;
        arc.renderOrder = 22;
        this.fxGroup.add(arc);
        this.slashArcs.push({
          mesh: arc,
          age: 0,
          maxAge: h.action === 'skill1' || h.action === 'attack3' ? 0.28 : 0.22,
          isNova: false,
          startScale: 0.92,
          endScale: 1.08,
          driftX: h.facing * 0.55
        });
        // Evolved dual echo slash at ATK level >= 2!
        if (atkLv >= 2) {
          const echo = new THREE.Mesh(
            new THREE.PlaneGeometry(arcW * 0.88, arcH * 0.82),
            new THREE.MeshBasicMaterial({
              map: this.slashTex,
              color: 0xfde047,
              transparent: true,
              opacity: 0.65,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              side: THREE.DoubleSide
            })
          );
          echo.position.set(h.x + h.facing * (sp.rangeX * 0.48), h.y + 1.15, 0.43);
          echo.scale.set(h.facing, h.action === 'attack2' ? 1 : -1, 1);
          echo.rotation.z = h.facing * 0.14;
          echo.renderOrder = 21;
          this.fxGroup.add(echo);
          this.slashArcs.push({ mesh: echo, age: 0, maxAge: 0.24, isNova: false, startScale: 0.88, endScale: 1.12, driftX: h.facing * 0.45 });
        }
      }
    }

    this.slashArcs = this.slashArcs.filter((s) => {
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.fxGroup.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        return false;
      }
      const u = s.age / s.maxAge;
      const ease = 1 - (1 - u) * (1 - u);
      const sc = s.startScale + (s.endScale - s.startScale) * ease;
      if (s.isNova) {
        s.mesh.scale.setScalar(sc);
      } else {
        s.mesh.position.x += s.driftX * dt;
        const sxSign = s.mesh.scale.x >= 0 ? 1 : -1;
        const sySign = s.mesh.scale.y >= 0 ? 1 : -1;
        s.mesh.scale.set(sxSign * sc, sySign * (0.95 + ease * 0.14), 1);
      }
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - u * u) * 0.98);
      return true;
    });

    // Update Enemies (Briar Wolves, Spore Stalkers, Cavern Bats & Boss #1 Root Warden)
    const meleeSp = V4_ATTACK_SPECS.attack1;
    for (const w of state.wolves) {
      const node = this.getOrCreateWolfNode(w);
      if (!node) continue;
      node.group.visible = w.alive || w.dissolveTimer > 0;
      if (!node.group.visible) continue;

      if (node.rig) {
        node.rig.update(w, dt);
      } else if (node.customBody) {
        if (node.kind === 'spore_stalker') {
          const squash = w.aiState === 'windup' ? 0.84 : 1 + Math.sin(t * 4.2 + w.x) * 0.06;
          node.customBody.scale.set(1 / Math.sqrt(squash), squash, 1);
          node.customBody.rotation.y = w.facing >= 0 ? 0 : Math.PI;
        } else if (node.kind === 'cavern_bat') {
          const flap = Math.sin(t * 14.5 + w.walkCycle) * 0.65;
          if (node.wingL) node.wingL.rotation.z = flap;
          if (node.wingR) node.wingR.rotation.z = -flap;
          node.customBody.rotation.y = w.facing >= 0 ? 0 : Math.PI;
        } else if (node.kind === 'mist_wraith') {
          node.customBody.position.y = Math.sin(t * 3.0 + w.walkCycle) * 0.22;
          node.customBody.rotation.y = w.facing >= 0 ? 0 : Math.PI;
        } else if (node.kind === 'shield_beetle') {
          node.customBody.rotation.y = w.facing >= 0 ? 0 : Math.PI;
          node.customBody.position.y = Math.abs(Math.sin(t * 6.0 + w.walkCycle)) * 0.06;
        } else if (node.kind === 'boss_root_warden') {
          const breathe = 1 + Math.sin(t * 2.6) * 0.05;
          node.customBody.scale.set(w.aiState === 'windup' ? 1.1 : 1 / Math.sqrt(breathe), w.aiState === 'windup' ? 0.9 : breathe, 1);
          node.customBody.rotation.y = w.facing >= 0 ? 0 : Math.PI;
        } else if (node.kind === 'boss_elder_shade') {
          node.customBody.position.y = Math.sin(t * 2.8) * 0.28;
          node.customBody.scale.setScalar(w.bossPhase === 3 ? 1.12 + Math.sin(t * 10) * 0.05 : w.bossPhase === 2 ? 1.05 : 1.0);
        }
      }

      if (node.kind === 'boss_root_warden' || node.kind === 'boss_primal_wolf' || node.kind === 'boss_elder_shade') {
        const p2 = w.bossPhase === 2;
        const p3 = w.bossPhase === 3;
        const staggered = (w.staggeredTimer ?? 0) > 0;
        if (node.bossRingInner) {
          node.bossRingInner.rotation.z = t * (staggered ? 0.35 : p3 ? 4.0 : p2 ? 2.6 : 1.1);
          (node.bossRingInner.material as THREE.MeshBasicMaterial).color.setHex(
            staggered
              ? 0xfde047
              : p3
                ? 0xffffff
                : p2
                  ? 0xfb7185
                  : node.kind === 'boss_elder_shade'
                    ? 0xf59e0b
                    : node.kind === 'boss_primal_wolf'
                      ? 0x34d399
                      : 0xc084fc
          );
        }
        if (node.bossRingOuter) {
          node.bossRingOuter.rotation.z = -t * (staggered ? 0.3 : p3 ? 3.5 : p2 ? 2.2 : 0.9);
          (node.bossRingOuter.material as THREE.MeshBasicMaterial).color.setHex(
            staggered ? 0xffffff : p3 ? 0xfef08a : p2 ? 0xfde047 : 0x67e8f9
          );
        }
      }

      // Red flashing windup telegraph diamond!
      node.telegraphPip.visible = w.alive && w.aiState === 'windup';
      if (node.telegraphPip.visible) {
        node.telegraphPip.scale.setScalar(0.95 + Math.sin(t * 28) * 0.28);
      }

      node.group.position.set(w.x, w.y, 0.18);
      const isBossNode =
        node.kind === 'boss_root_warden' ||
        node.kind === 'boss_primal_wolf' ||
        node.kind === 'boss_elder_shade';
      node.hpBg.visible = w.alive && !isBossNode;
      node.hpFill.visible = w.alive && !isBossNode;
      if (w.alive) {
        const r = Math.max(0.01, w.hp / w.maxHp);
        node.hpFill.scale.x = r;
        node.hpFill.position.x = -(2.02 * w.scale * (1 - r)) / 2;

        const dx = w.x - h.x;
        const dy = w.y + 1.0 * w.scale - (h.y + 1.2);
        const inReach =
          dx * h.facing >= -1.0 &&
          Math.abs(dx) <= meleeSp.rangeX + 0.65 * w.scale &&
          Math.abs(dy) <= meleeSp.rangeY;
        node.rangePip.visible = inReach;
        if (inReach) {
          (node.rangePip.material as THREE.MeshBasicMaterial).color.setHex(
            h.form === 'knight' ? 0x6ee7b7 : 0x7ef9ff
          );
          node.rangePip.scale.setScalar(0.92 + Math.sin(t * 14) * 0.14);
        }
      } else {
        node.rangePip.visible = false;
      }
      node.shadow.position.y = -w.y - 0.02;
    }

    // Region Portals animation
    for (const portal of state.portals) {
      const pn = this.portalNodes.get(portal.id);
      if (!pn) continue;
      const locked =
        (portal.requiresGateOpen && state.gateState !== 'open') ||
        (portal.requiresBossDefeated && !state.defeatedBosses.includes(portal.requiresBossDefeated));
      pn.outerRing.rotation.z = t * (locked ? 0.5 : 1.9);
      pn.innerDisc.scale.setScalar(portal.id === 'portal_c5_to_part2' && !locked ? 1.25 + Math.sin(t * 4) * 0.12 : 0.9 + Math.sin(t * 3.6) * 0.08);
      if (portal.id === 'portal_c5_to_part2' && !locked) {
        (pn.outerRing.material as THREE.MeshBasicMaterial).color.setHex(0xfde047);
        (pn.innerDisc.material as THREE.MeshBasicMaterial).color.setHex(0x7ef9ff);
        pn.light.color.setHex(0xfde047);
      }
      (pn.innerDisc.material as THREE.MeshBasicMaterial).opacity = locked ? 0.2 : 0.68;
      pn.light.intensity = locked ? 1.8 : portal.id === 'portal_c5_to_part2' ? 12.0 : 7.5 + Math.sin(t * 3.2) * 1.4;
    }

    // Bramble Wall
    this.brambleMesh.visible = !state.brambleWall.broken;
    if (this.brambleMesh.visible) {
      const shake = state.brambleWall.hitFlashTimer > 0 ? Math.sin(t * 95) * 0.14 : 0;
      this.brambleMesh.position.x = state.brambleWall.x + shake;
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

    // Sanctuary Shrines
    for (const sh of state.sanctuaries) {
      const node = this.shrineNodes.get(sh.id);
      if (!node) continue;
      const isActive = state.activeShrineId === sh.id;
      node.flame.rotation.y = t * (isActive ? 2.4 : 1.1);
      node.flame.position.y = 2.28 + Math.sin(t * 2.6 + sh.x) * 0.1;
      node.ring.rotation.y = -t * 1.4;
      node.ring.rotation.x = Math.sin(t * 1.3) * 0.45;
      (node.flame.material as THREE.MeshBasicMaterial).color.setHex(
        isActive ? 0xfde047 : sh.discovered ? 0x7ef9ff : 0x64748b
      );
      node.light.color.setHex(isActive ? 0xfde047 : 0x67e8f9);
      node.light.intensity = isActive ? 7.2 : sh.discovered ? 4.8 : 1.8;
    }

    // Soul Shards
    for (const sd of state.soulShards) {
      const node = this.shardNodes.get(sd.id);
      if (!node) continue;
      node.group.visible = !sd.collected;
      if (!sd.collected) {
        node.group.position.y = sd.y + Math.sin(t * 3.1 + sd.x) * 0.18;
        node.gem.rotation.y = t * 2.2;
        node.ring.rotation.z = t * 1.8;
        node.ring.rotation.x = Math.cos(t * 1.5) * 0.6;
      }
    }

    // Pedestal & Gate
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
    this.heartLight.intensity = state.mysteryRevealed ? 14 : 8.5 + Math.sin(t * 3.4) * 1.5;

    // Crumbling platforms, Moving Platforms, Bash Lanterns, Secret Walls, Chests, Arenas, NPC & Hazards!
    for (const p of state.platforms) {
      const cn = this.crumbleNodes.get(p.id);
      if (cn) {
        cn.mesh.visible = p.crumbleState !== 'gone';
        cn.mesh.position.x = p.crumbleState === 'shaking' ? cn.baseX + Math.sin(t * 62) * 0.14 : cn.baseX;
      }
      const mp = this.movingPlatNodes.get(p.id);
      if (mp) {
        const platH = p.dropGrate ? 0.96 : 1.48;
        mp.position.x = p.x;
        mp.position.y = p.y - platH * (0.5 - 0.15);
      }
    }
    for (const l of state.bashLanterns) {
      const ln = this.bashLanternNodes.get(l.id);
      if (!ln) continue;
      const inRange = Math.hypot(l.x - h.x, l.y - (h.y + 1.1)) <= 4.6;
      ln.group.position.y = l.y + Math.sin(t * 2.8 + l.x) * 0.16;
      ln.ring.rotation.z = t * (inRange ? 3.8 : 1.1);
      ln.ring.scale.setScalar(inRange ? 1.28 + Math.sin(t * 14) * 0.12 : l.pulseTimer > 0 ? 1.5 : 0.92);
      ln.light.intensity = inRange ? 8.5 : 4.2;
    }
    for (const sw of state.secretWalls) {
      const sn = this.secretWallNodes.get(sw.id);
      if (!sn) continue;
      sn.mesh.visible = !sw.broken;
      sn.mesh.position.x = sw.hitFlashTimer > 0 ? sn.baseX + Math.sin(t * 95) * 0.14 : sn.baseX;
    }
    const chestOpenTex = this.getOrCreatePainterTex('__chest_open__', () => createChestTexture(true));
    for (const ch of state.chests) {
      const cn = this.chestNodes.get(ch.id);
      if (!cn) continue;
      if (ch.opened && !cn.opened) {
        cn.opened = true;
        (cn.mesh.material as THREE.MeshBasicMaterial).map = chestOpenTex;
        (cn.mesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
        cn.light.intensity = 9.0;
      }
    }
    for (const ar of state.combatArenas) {
      const ag = this.arenaGateNodes.get(ar.id);
      if (!ag) continue;
      ag.left.visible = ar.state === 'active';
      ag.right.visible = ar.state === 'active';
    }
    for (const npc of state.npcs) {
      const nn = this.npcNodes.get(npc.id);
      if (!nn) continue;
      nn.sprite.scale.set(1, 1 + Math.sin(t * 2.2) * 0.03, 1);
      const near = Math.abs(h.x - npc.x) <= 3.6 && Math.abs(h.y - npc.y) <= 2.4;
      nn.prompt.visible = near;
      if (near) nn.prompt.position.y = 2.85 + Math.sin(t * 6) * 0.12;
    }

    // Ground Root Spike Telegraphs (Boss #1)
    const spikeTex = this.getOrCreatePainterTex('__root_spike__', () => createRootSpikeTexture());
    const activeTele = new Set<string>();
    for (const tg of state.groundTelegraphs) {
      activeTele.add(tg.id);
      let tm = this.telegraphMeshes.get(tg.id);
      if (!tm) {
        const warn = new THREE.Mesh(
          new THREE.PlaneGeometry(tg.width, 0.36),
          new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        warn.position.set(tg.x, tg.y + 0.18, 0.45);
        const spike = new THREE.Mesh(
          new THREE.PlaneGeometry(tg.width * 1.15, 3.8),
          new THREE.MeshBasicMaterial({ map: spikeTex, transparent: true, depthWrite: false })
        );
        spike.position.set(tg.x, tg.y + 1.85, 0.42);
        spike.visible = false;
        this.fxGroup.add(warn, spike);
        tm = { warn, spike };
        this.telegraphMeshes.set(tg.id, tm);
      }
      tm.warn.visible = !tg.erupted;
      tm.warn.scale.y = 0.8 + Math.sin(t * 32) * 0.35;
      tm.spike.visible = tg.erupted;
    }
    for (const [id, tm] of this.telegraphMeshes.entries()) {
      if (!activeTele.has(id)) {
        this.fxGroup.remove(tm.warn, tm.spike);
        tm.warn.geometry.dispose();
        tm.spike.geometry.dispose();
        (tm.warn.material as THREE.Material).dispose();
        (tm.spike.material as THREE.Material).dispose();
        this.telegraphMeshes.delete(id);
      }
    }

    // Sweeping Eclipse Beams (Boss #3 — radiant layered laser beam texture!)
    const eclipseBeamTex = this.getOrCreatePainterTex('__eclipse_beam__', () => createEclipseBeamTexture());
    const activeBeams = new Set<string>();
    for (const bm of state.eclipseBeams) {
      activeBeams.add(bm.id);
      let m = this.beamMeshes.get(bm.id);
      if (!m) {
        const w = bm.xMax - bm.xMin;
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(w, 1.65),
          new THREE.MeshBasicMaterial({
            map: eclipseBeamTex,
            color: 0xfde047,
            transparent: true,
            opacity: 0.75,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        m.position.set((bm.xMin + bm.xMax) * 0.5, bm.y, 0.52);
        this.fxGroup.add(m);
        this.beamMeshes.set(bm.id, m);
      }
      m.scale.y = bm.active ? 1.45 + Math.sin(t * 40) * 0.14 : 0.22 + Math.sin(t * 34) * 0.06;
      (m.material as THREE.MeshBasicMaterial).color.setHex(bm.active ? 0xffffff : 0xfb7185);
      (m.material as THREE.MeshBasicMaterial).opacity = bm.active ? 0.96 : 0.72;
    }
    for (const [id, m] of this.beamMeshes.entries()) {
      if (!activeBeams.has(id)) {
        this.fxGroup.remove(m);
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
        this.beamMeshes.delete(id);
      }
    }
    for (const rel of state.relics) {
      const rn = this.relicNodes.get(rel.id);
      if (!rn) continue;
      rn.group.visible = !rel.collected;
      if (!rel.collected) {
        rn.group.position.y = rel.y + Math.sin(t * 2.8 + rel.x) * 0.2;
        rn.gem.rotation.y = t * 2.5;
        rn.ring.rotation.z = t * 1.9;
      }
    }
    if (this.starAltarGroup) {
      this.starAltarGroup.rotation.y = t * 1.2;
      this.starAltarGroup.position.y = 2.2 + Math.sin(t * 2.4) * 0.25;
    }
    const activeOrbs = new Set<string>();
    for (const orb of state.essenceOrbs) {
      activeOrbs.add(orb.id);
      let om = this.orbMeshes.get(orb.id);
      if (!om) {
        om = new THREE.Mesh(
          new THREE.PlaneGeometry(0.65, 0.65),
          new THREE.MeshBasicMaterial({
            map: this.wispTex,
            color: orb.color,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false
          })
        );
        om.renderOrder = 25;
        this.fxGroup.add(om);
        this.orbMeshes.set(orb.id, om);
      }
      om.position.set(orb.x, orb.y, 0.55);
    }
    for (const [id, om] of this.orbMeshes.entries()) {
      if (!activeOrbs.has(id)) {
        this.fxGroup.remove(om);
        om.geometry.dispose();
        (om.material as THREE.Material).dispose();
        this.orbMeshes.delete(id);
      }
    }

    // Projectiles
    const activeProj = new Set<string>();
    for (const pr of state.projectiles) {
      activeProj.add(pr.id);
      let m = this.projMeshes.get(pr.id);
      if (!m) {
        const sz =
          pr.kind === 'star_flare'
            ? 11.5
            : pr.kind === 'crescent'
              ? 2.4
              : pr.kind === 'shadow_clone'
                ? 2.8
                : pr.kind === 'bashed_orb'
                  ? 1.95
                  : pr.kind === 'boss_wave'
                    ? 1.55
                    : 0.95;
        m = new THREE.Mesh(
          new THREE.PlaneGeometry(sz, pr.kind === 'shadow_clone' ? sz * 0.62 : sz),
          new THREE.MeshBasicMaterial({
            map: pr.kind === 'star_flare' ? this.novaTex : this.wispTex,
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

    // Rock-steady anti-motion-sickness camera: gentle velocity lookahead + vertical deadzone anchor + Boss Finisher zoom!
    const finisherZoom = state.bossFinisherTimer > 0 ? -5.0 : 0;
    const targetZ = (this.camZoomLevel === 0 ? 34.0 : this.camZoomLevel === 1 ? 48.0 : 20.0) + finisherZoom;
    const shakeX = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity * 0.65 : 0;
    const shakeY = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeIntensity * 0.4 : 0;
    const minCamX = this.camZoomLevel === 1 ? -22 : this.camZoomLevel === 0 ? -29 : -38;
    const maxCamX = this.camZoomLevel === 1 ? 24 : this.camZoomLevel === 0 ? 31 : 40;
    const baseYOffset = this.camZoomLevel === 1 ? 5.8 : this.camZoomLevel === 0 ? 4.4 : 2.6;
    const lookOffset = this.camZoomLevel === 1 ? 1.5 : this.camZoomLevel === 0 ? 1.1 : 0.65;

    const teleported = !this.camInitialized || Math.abs(h.x - this.camLastHeroX) > 5.0;
    if (teleported) {
      this.camInitialized = true;
      this.camAnchorY = h.y;
      this.camLookAhead = 0;
    } else {
      const targetAhead = Math.abs(h.vx) > 0.8 ? Math.sign(h.vx) * 1.45 : 0;
      this.camLookAhead += (targetAhead - this.camLookAhead) * (1 - Math.exp(-2.2 * dt));
      if (h.grounded) {
        this.camAnchorY += (h.y - this.camAnchorY) * (1 - Math.exp(-4.5 * dt));
      } else {
        if (h.y > this.camAnchorY + 3.4) this.camAnchorY = h.y - 3.4;
        else if (h.y < this.camAnchorY - 1.5) this.camAnchorY = h.y + 1.5;
      }
    }
    this.camLastHeroX = h.x;

    const camTargetX = Math.max(minCamX, Math.min(maxCamX, h.x + this.camLookAhead)) + shakeX;
    const camTargetY = Math.max(-0.6, Math.min(16.2, this.camAnchorY + baseYOffset)) + shakeY;

    if (teleported) {
      this.camera.position.set(camTargetX, camTargetY, targetZ);
    } else {
      this.camera.position.x += (camTargetX - this.camera.position.x) * (1 - Math.exp(-6.5 * dt));
      this.camera.position.y += (camTargetY - this.camera.position.y) * (1 - Math.exp(-5.0 * dt));
      this.camera.position.z += (targetZ - this.camera.position.z) * (1 - Math.exp(-4.5 * dt));
    }
    this.camera.lookAt(this.camera.position.x, this.camera.position.y - lookOffset, 0);

    // Calm horizon parallax (reduced vertical shift prevents seasickness!)
    this.bgMesh.position.x = this.camera.position.x * 0.78;
    this.bgMesh.position.y = 19.5 + (this.camera.position.y - 5.0) * 0.14;

    if (drawFrame) {
      if (this.composer) this.composer.render();
      else if (this.renderer) this.renderer.render(this.scene, this.camera);
    }
  }

  public dispose(): void {
    this.heroRig.dispose();
    this.wispTex.dispose();
    this.shadowTex.dispose();
    this.slashTex.dispose();
    this.novaTex.dispose();
    for (const tex of this.texCache.values()) tex.dispose();
    this.texCache.clear();
    for (const wn of this.wolfNodes.values()) wn.rig?.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
