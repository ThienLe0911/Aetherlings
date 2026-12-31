/**
 * V8.0 Painterly Canvas 2D Art Synthesizer for Aetherlings.
 * Generates rich, atmospheric, hand-painted-style textures for:
 *  - 4 distinct biome backdrops (Regions 2-5)
 *  - Unique Boss #1: Mushroom Sovereign (Nấm Mẫu Khổng Lồ)
 *  - Unique Boss #3: Eclipse Entity (Thực Thể Nhật Thực)
 *  - Shield Beetle enemy (Hộ Vệ Giáp Đá)
 *  - Ancient Owl Sage NPC (Cụ Cú Cổ Ngữ) + portrait dataURL
 *  - Interactive props: Bash Lantern, Secret Cracked Wall, Treasure Chest (closed/open), Root Spike
 */

import * as THREE from 'three';
import type { V7RegionId } from '../domain/explorationTypes';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTex(c: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
  }
  return t;
}

function drawRadialGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  inner: string,
  outer = 'rgba(0,0,0,0)'
): void {
  const g = ctx.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function createBiomeBackdropTexture(regionId: V7RegionId): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);

  if (regionId === 'fungal_caverns') {
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#07061a');
    bg.addColorStop(0.45, '#171042');
    bg.addColorStop(0.75, '#0f2848');
    bg.addColorStop(1, '#081226');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    // Bioluminescent crystal arches
    drawRadialGlow(ctx, 260, 210, 240, 'rgba(192,132,252,0.34)');
    drawRadialGlow(ctx, 760, 190, 260, 'rgba(56,189,248,0.34)');
    drawRadialGlow(ctx, 512, 310, 320, 'rgba(94,234,212,0.22)');

    // Vaulted cavern stalactites
    ctx.fillStyle = '#09071e';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = 0; x <= 1024; x += 48) {
      const drop = 45 + Math.sin(x * 0.025) * 32 + (x % 96 === 0 ? 52 : 12);
      ctx.lineTo(x, drop);
    }
    ctx.lineTo(1024, 0);
    ctx.closePath();
    ctx.fill();

    // Distant glowing crystal clusters
    for (let i = 0; i < 14; i += 1) {
      const cx = i * 78 + 20;
      const h = 75 + (i % 4) * 38;
      const g = ctx.createLinearGradient(cx, 440 - h, cx, 460);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(103,232,249,0.72)' : 'rgba(232,121,249,0.68)');
      g.addColorStop(1, 'rgba(23,16,66,0.1)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - 18, 460);
      ctx.lineTo(cx, 440 - h);
      ctx.lineTo(cx + 22, 460);
      ctx.closePath();
      ctx.fill();
    }

    // Distant giant mushroom silhouettes
    for (const [mx, my, r, col] of [
      [180, 320, 74, '#3b2478'],
      [512, 290, 96, '#234a7a'],
      [840, 315, 82, '#47217a']
    ] as [number, number, number, string][]) {
      ctx.fillStyle = '#100c2d';
      ctx.fillRect(mx - 16, my, 32, 210);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(mx, my + 8, r, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(103,232,249,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(mx, my + 8, r, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }

    // Shimmering underground lake
    const lake = ctx.createLinearGradient(0, 405, 0, 512);
    lake.addColorStop(0, 'rgba(34,211,238,0.32)');
    lake.addColorStop(1, 'rgba(8,18,38,0.9)');
    ctx.fillStyle = lake;
    ctx.fillRect(0, 408, 1024, 104);
    return toTex(c, false);
  }

  if (regionId === 'misty_marsh') {
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#071a16');
    bg.addColorStop(0.5, '#113028');
    bg.addColorStop(0.82, '#1f3b26');
    bg.addColorStop(1, '#091812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    // Misty amber moon & haze
    drawRadialGlow(ctx, 540, 130, 180, 'rgba(253,224,71,0.45)');
    drawRadialGlow(ctx, 540, 130, 62, 'rgba(254,249,195,0.88)');
    drawRadialGlow(ctx, 220, 320, 260, 'rgba(163,230,53,0.18)');
    drawRadialGlow(ctx, 820, 320, 260, 'rgba(45,212,191,0.18)');

    // Weeping willow/cypress silhouettes
    for (let i = 0; i < 16; i += 1) {
      const tx = i * 68 + (i % 2) * 14;
      const w = 18 + (i % 3) * 10;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(9,24,18,0.85)' : 'rgba(15,40,28,0.72)';
      ctx.beginPath();
      ctx.moveTo(tx - w * 1.4, 512);
      ctx.quadraticCurveTo(tx - w * 0.4, 240, tx, 20);
      ctx.quadraticCurveTo(tx + w * 0.4, 240, tx + w * 1.4, 512);
      ctx.closePath();
      ctx.fill();
      // Hanging moss drapes
      ctx.strokeStyle = 'rgba(74,222,128,0.22)';
      ctx.lineWidth = 4;
      for (let d = -2; d <= 2; d += 1) {
        ctx.beginPath();
        ctx.moveTo(tx + d * 12, 110 + (i % 3) * 28);
        ctx.quadraticCurveTo(tx + d * 16 + 8, 220, tx + d * 10, 310 + Math.abs(d) * 18);
        ctx.stroke();
      }
    }

    // Floating marsh amber lanterns
    for (let i = 0; i < 11; i += 1) {
      const lx = 60 + i * 92;
      const ly = 210 + Math.sin(i * 1.7) * 58;
      drawRadialGlow(ctx, lx, ly, 36, 'rgba(251,191,36,0.55)');
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(lx, ly, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    const mist = ctx.createLinearGradient(0, 340, 0, 512);
    mist.addColorStop(0, 'rgba(163,230,53,0)');
    mist.addColorStop(0.65, 'rgba(45,212,191,0.2)');
    mist.addColorStop(1, 'rgba(9,24,18,0.92)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 340, 1024, 172);
    return toTex(c, false);
  }

  if (regionId === 'skyroot_spire') {
    const bg = ctx.createLinearGradient(0, 0, 0, 512);
    bg.addColorStop(0, '#070b28');
    bg.addColorStop(0.45, '#19245e');
    bg.addColorStop(0.78, '#2f3d85');
    bg.addColorStop(1, '#121942');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 512);

    // Nebula glow
    drawRadialGlow(ctx, 512, 160, 360, 'rgba(147,197,253,0.28)');
    drawRadialGlow(ctx, 280, 140, 220, 'rgba(253,230,138,0.2)');
    drawRadialGlow(ctx, 780, 220, 220, 'rgba(196,181,253,0.22)');

    // Starfield & golden constellation lines
    ctx.strokeStyle = 'rgba(253,224,71,0.34)';
    ctx.lineWidth = 1.6;
    const stars = [
      [180, 120],
      [250, 92],
      [330, 138],
      [410, 88],
      [610, 110],
      [690, 82],
      [770, 136],
      [850, 98]
    ];
    ctx.beginPath();
    ctx.moveTo(stars[0][0], stars[0][1]);
    stars.slice(0, 4).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.moveTo(stars[4][0], stars[4][1]);
    stars.slice(4).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();

    for (let i = 0; i < 110; i += 1) {
      const sx = (i * 97 + 13) % 1024;
      const sy = (i * 59 + 19) % 340;
      const sr = i % 7 === 0 ? 2.6 : 1.3;
      ctx.fillStyle = i % 5 === 0 ? '#fef08a' : '#e0f2fe';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soaring ancient root spire arch in the center
    ctx.strokeStyle = 'rgba(148,163,255,0.28)';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(310, 512);
    ctx.quadraticCurveTo(420, 210, 512, 42);
    ctx.quadraticCurveTo(604, 210, 714, 512);
    ctx.stroke();

    // Moonlit sea of clouds
    for (let i = 0; i < 16; i += 1) {
      const cx = i * 74;
      const cy = 408 + (i % 3) * 18;
      drawRadialGlow(ctx, cx, cy, 92, 'rgba(219,234,254,0.38)');
    }
    return toTex(c, false);
  }

  // Elderwood Sanctum — Grand Obsidian Cathedral with GIANT Golden Eclipse!
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#090411');
  bg.addColorStop(0.5, '#1d0d2e');
  bg.addColorStop(0.82, '#2d1238');
  bg.addColorStop(1, '#100617');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Giant Golden Eclipse!
  drawRadialGlow(ctx, 512, 195, 290, 'rgba(245,158,11,0.34)');
  drawRadialGlow(ctx, 512, 195, 165, 'rgba(254,240,138,0.58)');
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(512, 195, 96, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#07030e';
  ctx.beginPath();
  ctx.arc(512, 195, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(254,240,138,0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(512, 195, 92, 0, Math.PI * 2);
  ctx.stroke();

  // Cathedral obsidian columns
  for (const cx of [110, 250, 774, 914]) {
    ctx.fillStyle = '#0e0619';
    ctx.fillRect(cx - 28, 0, 56, 512);
    ctx.strokeStyle = 'rgba(245,158,11,0.42)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, 50);
    ctx.lineTo(cx, 480);
    ctx.stroke();
    drawRadialGlow(ctx, cx, 260, 48, 'rgba(251,113,133,0.22)');
  }

  // Rising golden embers
  for (let i = 0; i < 65; i += 1) {
    const ex = (i * 113 + 31) % 1024;
    const ey = (i * 71 + 47) % 512;
    ctx.fillStyle = i % 3 === 0 ? '#fde047' : '#fb7185';
    ctx.beginPath();
    ctx.arc(ex, ey, i % 4 === 0 ? 3.2 : 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, false);
}

/** Unique Boss #1: Towering Bioluminescent Mushroom Sovereign (Nấm Mẫu Khổng Lồ) */
export function createMushroomBossTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  drawRadialGlow(ctx, 256, 210, 210, 'rgba(192,132,252,0.45)');

  // Massive gnarled root arms
  ctx.strokeStyle = '#3b1d5a';
  ctx.lineWidth = 34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(190, 320);
  ctx.quadraticCurveTo(95, 300, 68, 430);
  ctx.moveTo(322, 320);
  ctx.quadraticCurveTo(417, 300, 444, 430);
  ctx.stroke();
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Thick ancient root trunk
  const stem = ctx.createLinearGradient(180, 210, 330, 490);
  stem.addColorStop(0, '#4c1d95');
  stem.addColorStop(0.5, '#2e1065');
  stem.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = stem;
  ctx.beginPath();
  ctx.moveTo(188, 220);
  ctx.quadraticCurveTo(150, 390, 128, 495);
  ctx.lineTo(384, 495);
  ctx.quadraticCurveTo(362, 390, 324, 220);
  ctx.closePath();
  ctx.fill();

  // Glowing ancient bark runes
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(256, 290);
  ctx.lineTo(256, 445);
  ctx.moveTo(222, 345);
  ctx.lineTo(256, 320);
  ctx.lineTo(290, 345);
  ctx.stroke();

  // Colossal domed mushroom cap
  const cap = ctx.createRadialGradient(256, 120, 30, 256, 185, 220);
  cap.addColorStop(0, '#e879f9');
  cap.addColorStop(0.45, '#7e22ce');
  cap.addColorStop(0.88, '#3b0764');
  cap.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = cap;
  ctx.beginPath();
  ctx.ellipse(256, 210, 215, 138, 0, Math.PI, 0);
  ctx.quadraticCurveTo(256, 265, 41, 210);
  ctx.closePath();
  ctx.fill();

  // Bioluminescent spots on cap
  for (const [sx, sy, sr, col] of [
    [138, 165, 22, '#67e8f9'],
    [215, 118, 28, '#fde047'],
    [325, 126, 24, '#67e8f9'],
    [378, 178, 19, '#f0abfc'],
    [264, 176, 16, '#a5f3fc']
  ] as [number, number, number, string][]) {
    drawRadialGlow(ctx, sx, sy, sr * 1.8, `${col}88`);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Three fierce amber sovereign eyes
  for (const [ex, ey, rx] of [
    [216, 278, 18],
    [256, 262, 13],
    [296, 278, 18]
  ]) {
    drawRadialGlow(ctx, ex, ey, rx * 2.2, 'rgba(253,224,71,0.7)');
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx, rx * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.ellipse(ex, ey, rx * 0.25, rx * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, false);
}

/** Unique Boss #3: Celestial Obsidian Eclipse Entity (Thực Thể Nhật Thực) */
export function createEclipseBossTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  drawRadialGlow(ctx, 256, 220, 230, 'rgba(253,224,71,0.52)');

  // Radiant golden eclipse halo behind cloak
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(256, 195, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#090414';
  ctx.beginPath();
  ctx.arc(256, 195, 108, 0, Math.PI * 2);
  ctx.fill();

  // Twin spectral crescent scythes
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(105, 255, 88, Math.PI * 0.65, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(407, 255, 88, -Math.PI * 0.55, Math.PI * 0.35);
  ctx.stroke();

  // Floating tattered obsidian cloak
  const cloak = ctx.createLinearGradient(256, 100, 256, 488);
  cloak.addColorStop(0, '#1e1038');
  cloak.addColorStop(0.55, '#0c0519');
  cloak.addColorStop(1, 'rgba(12,5,25,0)');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(192, 130);
  ctx.quadraticCurveTo(256, 86, 320, 130);
  ctx.lineTo(395, 420);
  ctx.lineTo(318, 368);
  ctx.lineTo(290, 480);
  ctx.lineTo(256, 398);
  ctx.lineTo(222, 480);
  ctx.lineTo(194, 368);
  ctx.lineTo(117, 420);
  ctx.closePath();
  ctx.fill();

  // Golden-white solar core & blazing eyes
  drawRadialGlow(ctx, 256, 258, 72, 'rgba(254,240,138,0.95)');
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.moveTo(256, 212);
  ctx.lineTo(292, 258);
  ctx.lineTo(256, 304);
  ctx.lineTo(220, 258);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.ellipse(230, 174, 15, 7, 0.25, 0, Math.PI * 2);
  ctx.ellipse(282, 174, 15, 7, -0.25, 0, Math.PI * 2);
  ctx.fill();
  return toTex(c, false);
}

/** Tactical Enemy: Shield Beetle (Hộ Vệ Giáp Đá) facing RIGHT (+X) */
export function createShieldBeetleTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(384, 384);
  drawRadialGlow(ctx, 210, 210, 150, 'rgba(52,211,153,0.22)');

  // Heavy mossy shell
  const shell = ctx.createRadialGradient(160, 185, 25, 160, 220, 130);
  shell.addColorStop(0, '#365e4d');
  shell.addColorStop(0.65, '#1e3a32');
  shell.addColorStop(1, '#0c1c1a');
  ctx.fillStyle = shell;
  ctx.beginPath();
  ctx.arc(165, 240, 112, Math.PI, 0);
  ctx.lineTo(277, 290);
  ctx.lineTo(53, 290);
  ctx.closePath();
  ctx.fill();

  // Legs
  ctx.strokeStyle = '#0f2924';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  for (const lx of [92, 150, 208]) {
    ctx.beginPath();
    ctx.moveTo(lx, 275);
    ctx.lineTo(lx - 14, 336);
    ctx.stroke();
  }

  // Glowing front Runic Stone Shield (+X side!)
  const shield = ctx.createLinearGradient(255, 110, 325, 320);
  shield.addColorStop(0, '#cbd5e1');
  shield.addColorStop(0.5, '#64748b');
  shield.addColorStop(1, '#334155');
  ctx.fillStyle = shield;
  ctx.beginPath();
  ctx.roundRect(262, 118, 66, 202, 22);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 7;
  ctx.stroke();

  // Glowing amber eye peering past shield
  drawRadialGlow(ctx, 242, 215, 24, 'rgba(251,191,36,0.85)');
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(242, 215, 10, 0, Math.PI * 2);
  ctx.fill();
  return toTex(c, false);
}

function paintOwlCanvas(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(384, 384);
  drawRadialGlow(ctx, 192, 195, 165, 'rgba(126,249,255,0.28)');

  // Cloak / wings
  const body = ctx.createLinearGradient(192, 90, 192, 345);
  body.addColorStop(0, '#e0f2fe');
  body.addColorStop(0.5, '#64748b');
  body.addColorStop(1, '#1e293b');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(192, 248, 92, 112, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm cream belly feathers
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.ellipse(192, 268, 56, 74, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head & ear tufts
  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.arc(192, 146, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(132, 104);
  ctx.lineTo(118, 58);
  ctx.lineTo(164, 88);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(252, 104);
  ctx.lineTo(266, 58);
  ctx.lineTo(220, 88);
  ctx.closePath();
  ctx.fill();

  // Ancient green leaf crown
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(192, 112, 48, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Wise glowing golden eyes
  for (const ex of [166, 218]) {
    drawRadialGlow(ctx, ex, 146, 28, 'rgba(253,224,71,0.75)');
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(ex, 146, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ex, 146, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beak
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(182, 164);
  ctx.lineTo(202, 164);
  ctx.lineTo(192, 186);
  ctx.closePath();
  ctx.fill();

  // Hanging Spirit Lantern
  drawRadialGlow(ctx, 294, 240, 56, 'rgba(103,232,249,0.68)');
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.arc(294, 240, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 5;
  ctx.stroke();
  return c;
}

let cachedOwlDataUrl: string | null = null;
export function getOwlPortraitDataUrl(): string {
  if (!cachedOwlDataUrl) {
    cachedOwlDataUrl = paintOwlCanvas().toDataURL('image/png');
  }
  return cachedOwlDataUrl;
}

export function createOwlNpcTexture(): THREE.CanvasTexture {
  return toTex(paintOwlCanvas(), false);
}

export function createBashLanternTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(192, 192);
  drawRadialGlow(ctx, 96, 96, 86, 'rgba(126,249,255,0.62)');
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(96, 96, 44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ecfeff';
  ctx.beginPath();
  ctx.arc(96, 96, 26, 0, Math.PI * 2);
  ctx.fill();
  // Cross sparkles signaling Bash-able!
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(96, 32);
  ctx.lineTo(96, 160);
  ctx.moveTo(32, 96);
  ctx.lineTo(160, 96);
  ctx.stroke();
  return toTex(c, false);
}

export function createSecretWallTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 384);
  const g = ctx.createLinearGradient(0, 0, 256, 384);
  g.addColorStop(0, '#1e353d');
  g.addColorStop(0.45, '#13242b');
  g.addColorStop(1, '#09141a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(14, 0, 228, 384, 18);
  ctx.fill();

  // Layered carved stone masonry blocks
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = 6;
  for (const [y, offset] of [
    [68, 0],
    [138, 42],
    [214, -20],
    [292, 34]
  ]) {
    ctx.beginPath();
    ctx.moveTo(14, y);
    ctx.lineTo(242, y);
    ctx.moveTo(128 + offset, y - 70);
    ctx.lineTo(128 + offset, y);
    ctx.stroke();
  }

  // Mossy rim highlights
  drawRadialGlow(ctx, 72, 26, 56, 'rgba(52,211,153,0.28)');
  drawRadialGlow(ctx, 190, 96, 60, 'rgba(52,211,153,0.22)');

  // Luminous golden ancient cracks signaling it can be shattered!
  ctx.save();
  ctx.shadowColor = '#fde047';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(132, 18);
  ctx.lineTo(94, 114);
  ctx.lineTo(156, 184);
  ctx.lineTo(106, 282);
  ctx.lineTo(146, 366);
  ctx.moveTo(94, 114);
  ctx.lineTo(36, 152);
  ctx.moveTo(156, 184);
  ctx.lineTo(218, 222);
  ctx.stroke();
  ctx.restore();
  return toTex(c, false);
}

export function createChestTexture(opened: boolean): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 192);
  drawRadialGlow(ctx, 128, opened ? 88 : 112, opened ? 105 : 72, opened ? 'rgba(253,224,71,0.68)' : 'rgba(251,191,36,0.28)');
  const wood = ctx.createLinearGradient(0, 56, 0, 174);
  wood.addColorStop(0, '#6c3416');
  wood.addColorStop(0.55, '#411b0c');
  wood.addColorStop(1, '#240d06');
  ctx.fillStyle = wood;
  ctx.beginPath();
  ctx.roundRect(42, 84, 172, 90, 14);
  ctx.fill();
  ctx.strokeStyle = '#e8b948';
  ctx.lineWidth = 7;
  ctx.stroke();
  // Iron/gold vertical bands
  ctx.fillStyle = '#c8962e';
  ctx.fillRect(72, 84, 12, 90);
  ctx.fillRect(172, 84, 12, 90);

  if (opened) {
    ctx.fillStyle = '#3b180b';
    ctx.beginPath();
    ctx.roundRect(38, 30, 180, 54, 14);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 7;
    ctx.stroke();
    drawRadialGlow(ctx, 128, 86, 50, 'rgba(254,249,195,0.9)');
  } else {
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.roundRect(42, 54, 172, 42, 16);
    ctx.fill();
    ctx.strokeStyle = '#f3cb5b';
    ctx.lineWidth = 7;
    ctx.stroke();
    drawRadialGlow(ctx, 128, 108, 22, 'rgba(254,240,138,0.85)');
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(128, 108, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTex(c, false);
}

export function createRootSpikeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(192, 320);
  drawRadialGlow(ctx, 96, 200, 96, 'rgba(192,132,252,0.52)');
  const g = ctx.createLinearGradient(96, 18, 96, 320);
  g.addColorStop(0, '#f0abfc');
  g.addColorStop(0.28, '#9333ea');
  g.addColorStop(0.75, '#3b0764');
  g.addColorStop(1, '#18062a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(18, 320);
  ctx.quadraticCurveTo(36, 195, 52, 108);
  ctx.quadraticCurveTo(72, 185, 80, 265);
  ctx.quadraticCurveTo(90, 120, 96, 14);
  ctx.quadraticCurveTo(106, 125, 118, 255);
  ctx.quadraticCurveTo(132, 175, 148, 92);
  ctx.quadraticCurveTo(160, 195, 174, 320);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,208,254,0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();
  return toTex(c, false);
}

/** Radiant layered horizontal Eclipse Laser Beam texture (hot white core + golden bloom). */
export function createEclipseBeamTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 128);
  const v = ctx.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, 'rgba(251, 113, 133, 0)');
  v.addColorStop(0.18, 'rgba(245, 158, 11, 0.35)');
  v.addColorStop(0.38, 'rgba(253, 224, 71, 0.85)');
  v.addColorStop(0.5, 'rgba(255, 255, 245, 1.0)');
  v.addColorStop(0.62, 'rgba(253, 224, 71, 0.85)');
  v.addColorStop(0.82, 'rgba(245, 158, 11, 0.35)');
  v.addColorStop(1, 'rgba(251, 113, 133, 0)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 512, 128);

  // Subtle energy striations & sparks along beam
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  for (let i = 0; i < 16; i += 1) {
    const sx = (i * 37) % 512;
    const sy = 44 + ((i * 29) % 40);
    ctx.fillRect(sx, sy, 48 + (i % 3) * 20, 4);
  }
  return toTex(c, false);
}
