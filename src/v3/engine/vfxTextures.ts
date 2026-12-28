import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export function createFireflyTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(186,245,255,0.9)');
  g.addColorStop(0.65, 'rgba(56,189,248,0.28)');
  g.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return toTex(c);
}

export function createMoonbeamTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 256);
  const gv = ctx.createLinearGradient(0, 0, 0, 256);
  gv.addColorStop(0, 'rgba(220,248,255,0)');
  gv.addColorStop(0.25, 'rgba(195,240,255,0.34)');
  gv.addColorStop(0.7, 'rgba(145,220,245,0.14)');
  gv.addColorStop(1, 'rgba(145,220,245,0)');
  ctx.fillStyle = gv;
  ctx.fillRect(0, 0, 128, 256);

  // Soft horizontal feathering
  ctx.globalCompositeOperation = 'destination-in';
  const gh = ctx.createLinearGradient(0, 0, 128, 0);
  gh.addColorStop(0, 'rgba(0,0,0,0)');
  gh.addColorStop(0.35, 'rgba(0,0,0,1)');
  gh.addColorStop(0.65, 'rgba(0,0,0,1)');
  gh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gh;
  ctx.fillRect(0, 0, 128, 256);
  return toTex(c);
}

export function createWispTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 58);
  g.addColorStop(0, 'rgba(255,255,245,1)');
  g.addColorStop(0.2, 'rgba(253,230,138,0.92)');
  g.addColorStop(0.5, 'rgba(103,232,249,0.42)');
  g.addColorStop(1, 'rgba(103,232,249,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return toTex(c);
}

export function createSmearArcTexture(primaryHex: string, accentHex = '#ffffff'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.translate(256, 256);

  // Outer soft glow ribbon
  for (let pass = 0; pass < 3; pass += 1) {
    ctx.save();
    ctx.beginPath();
    const outerR = pass === 0 ? 228 : pass === 1 ? 216 : 206;
    const innerR = pass === 0 ? 120 : pass === 1 ? 156 : 182;
    ctx.arc(0, 0, outerR, -Math.PI * 0.62, Math.PI * 0.48, false);
    ctx.arc(0, 0, innerR, Math.PI * 0.48, -Math.PI * 0.62, true);
    ctx.closePath();

    const grad = ctx.createLinearGradient(-40, -210, 160, 210);
    if (pass === 0) {
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.35, `${primaryHex}66`);
      grad.addColorStop(0.75, `${primaryHex}cc`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (pass === 1) {
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.45, `${primaryHex}ee`);
      grad.addColorStop(0.85, `${accentHex}ff`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.55, `${accentHex}cc`);
      grad.addColorStop(0.9, '#ffffffff');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  // Painterly speed-streak wisps trailing behind the blade
  ctx.strokeStyle = `${accentHex}aa`;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 198, -Math.PI * 0.72, Math.PI * 0.25);
  ctx.stroke();

  ctx.strokeStyle = `${primaryHex}88`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 162, -Math.PI * 0.55, Math.PI * 0.42);
  ctx.stroke();

  return toTex(c);
}

export function createSpinRingTexture(primaryHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.translate(256, 256);

  const g = ctx.createRadialGradient(0, 0, 128, 0, 0, 240);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, `${primaryHex}88`);
  g.addColorStop(0.75, '#ffffffef');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 240, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 4; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 194, 0.2, 1.35);
    ctx.stroke();
    ctx.restore();
  }
  return toTex(c);
}

export function createCrossSlashTexture(primaryHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.translate(256, 256);

  for (const ang of [-0.66, 0.66]) {
    ctx.save();
    ctx.rotate(ang);
    const g = ctx.createLinearGradient(-230, 0, 230, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.25, `${primaryHex}aa`);
    g.addColorStop(0.5, '#ffffff');
    g.addColorStop(0.75, `${primaryHex}aa`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 230, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 210, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return toTex(c);
}

export function createMossGroundTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 256);
  // Seamless deep dark velvety mossy earth fading gently into shadow abyss below
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, 'rgba(20, 56, 48, 0)');
  bg.addColorStop(0.08, 'rgba(28, 72, 58, 0.86)');
  bg.addColorStop(0.22, '#132a27');
  bg.addColorStop(0.48, '#0b181d');
  bg.addColorStop(0.78, '#060e14');
  bg.addColorStop(1, '#04090e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Soft seamless moonlight moss rim (wrapped at x=0/1024 so ZERO tiling seam!)
  let seed = 4242;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 42; i += 1) {
    const x = rnd() * 1024;
    const y = 20 + rnd() * 24;
    const rw = 48 + rnd() * 88;
    const rh = 10 + rnd() * 14;
    for (const off of [-1024, 0, 1024]) {
      const g = ctx.createRadialGradient(x + off, y, 2, x + off, y, rw);
      g.addColorStop(0, i % 5 === 0 ? 'rgba(90, 218, 224, 0.24)' : 'rgba(54, 118, 86, 0.34)');
      g.addColorStop(1, 'rgba(12, 32, 28, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x + off, y, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle organic dark soil/root contour strata beneath the moss
  for (let i = 0; i < 24; i += 1) {
    const y = 56 + rnd() * 150;
    const x = rnd() * 1024;
    const rw = 65 + rnd() * 115;
    const rh = 8 + rnd() * 18;
    for (const off of [-1024, 0, 1024]) {
      const g = ctx.createRadialGradient(x + off, y, 4, x + off, y, rw);
      g.addColorStop(0, 'rgba(20, 38, 44, 0.32)');
      g.addColorStop(1, 'rgba(8, 16, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x + off, y, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Delicate tiny dark grass whispers right along the rim (subtle, never spiky stripes)
  ctx.lineCap = 'round';
  for (let i = 0; i < 95; i += 1) {
    const x = rnd() * 1024;
    const h = 8 + rnd() * 14;
    ctx.strokeStyle = rnd() > 0.72 ? 'rgba(110, 224, 228, 0.36)' : 'rgba(56, 116, 86, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 22);
    ctx.quadraticCurveTo(x + (rnd() - 0.5) * 10, 22 - h * 0.6, x + (rnd() - 0.5) * 14, 22 - h);
    ctx.stroke();
  }

  const tex = toTex(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

export function createRibbonGradientTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.35, 'rgba(180,245,255,0.45)');
  g.addColorStop(1, 'rgba(120,220,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 64);

  ctx.globalCompositeOperation = 'destination-in';
  const gv = ctx.createLinearGradient(0, 0, 0, 64);
  gv.addColorStop(0, 'rgba(0,0,0,0)');
  gv.addColorStop(0.45, 'rgba(0,0,0,1)');
  gv.addColorStop(0.55, 'rgba(0,0,0,1)');
  gv.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gv;
  ctx.fillRect(0, 0, 256, 64);
  return toTex(c);
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 64);
  const g = ctx.createRadialGradient(64, 32, 4, 64, 32, 58);
  g.addColorStop(0, 'rgba(3, 10, 18, 0.72)');
  g.addColorStop(0.55, 'rgba(3, 10, 18, 0.32)');
  g.addColorStop(1, 'rgba(3, 10, 18, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 64);
  return toTex(c);
}
