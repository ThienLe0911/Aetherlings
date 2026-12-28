import type { BossId, EnemyArchetypeId, HeroFormId } from '../domain/types';

export interface PaintedSpritePair {
  colorCanvas: HTMLCanvasElement;
  emissiveCanvas: HTMLCanvasElement;
}

function makeCanvas(w = 512, h = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function radialGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  inner: string,
  outer: string
): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawSpiritBlade(
  ctx: CanvasRenderingContext2D,
  eCtx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  len: number,
  width: number,
  curved = false,
  hue = '#7ef9ff'
): void {
  const paint = (c: CanvasRenderingContext2D, emissive: boolean) => {
    c.save();
    c.translate(x, y);
    c.rotate(angle);

    // Aura glow
    radialGlow(c, len * 0.45, 0, len * 0.55, emissive ? 'rgba(90,235,255,0.62)' : 'rgba(110,235,255,0.28)', 'rgba(90,235,255,0)');

    // Hilt
    c.fillStyle = emissive ? '#22556b' : '#4a6b7c';
    c.beginPath();
    c.roundRect(-24, -6, 30, 12, 5);
    c.fill();
    c.fillStyle = emissive ? '#a5f3fc' : '#dbeafe';
    c.beginPath();
    c.ellipse(6, 0, 10, 22, 0, 0, Math.PI * 2);
    c.fill();

    // Blade
    const grad = c.createLinearGradient(0, -width, len, width);
    grad.addColorStop(0, emissive ? hue : '#e6fbff');
    grad.addColorStop(0.55, emissive ? '#67e8f9' : '#aef6ff');
    grad.addColorStop(1, emissive ? '#ffffff' : '#ffffff');
    c.fillStyle = grad;

    c.beginPath();
    if (curved) {
      c.moveTo(8, -width * 0.55);
      c.quadraticCurveTo(len * 0.55, -width * 1.45, len, -width * 0.15);
      c.quadraticCurveTo(len * 0.55, width * 0.65, 8, width * 0.6);
    } else {
      c.moveTo(8, -width * 0.6);
      c.lineTo(len * 0.78, -width * 0.42);
      c.lineTo(len, 0);
      c.lineTo(len * 0.78, width * 0.42);
      c.lineTo(8, width * 0.6);
    }
    c.closePath();
    c.fill();

    // Bright core ridge
    c.strokeStyle = 'rgba(255,255,255,0.92)';
    c.lineWidth = Math.max(2, width * 0.18);
    c.beginPath();
    c.moveTo(14, curved ? -width * 0.1 : 0);
    if (curved) {
      c.quadraticCurveTo(len * 0.55, -width * 0.55, len * 0.94, -width * 0.12);
    } else {
      c.lineTo(len * 0.92, 0);
    }
    c.stroke();

    c.restore();
  };

  paint(ctx, false);
  paint(eCtx, true);
}

function drawMoonlitSpirit(): PaintedSpritePair {
  const [c, ctx] = makeCanvas(512, 512);
  const [ec, eCtx] = makeCanvas(512, 512);

  // Soft ambient spirit aura
  radialGlow(ctx, 256, 255, 210, 'rgba(130,235,255,0.22)', 'rgba(100,220,255,0)');
  radialGlow(eCtx, 256, 255, 185, 'rgba(72,219,255,0.25)', 'rgba(72,219,255,0)');

  // Sinuous glowing white tail sweeping right-back
  const drawTail = (g: CanvasRenderingContext2D, em: boolean) => {
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = em ? '#38bdf8' : '#7ac7dc';
    g.lineWidth = 34;
    g.beginPath();
    g.moveTo(222, 344);
    g.bezierCurveTo(132, 340, 108, 260, 152, 200);
    g.bezierCurveTo(180, 165, 208, 178, 198, 212);
    g.stroke();

    g.strokeStyle = em ? '#e0faff' : '#f4fcff';
    g.lineWidth = 22;
    g.beginPath();
    g.moveTo(222, 342);
    g.bezierCurveTo(138, 336, 114, 260, 154, 204);
    g.bezierCurveTo(176, 172, 198, 182, 194, 208);
    g.stroke();
    g.restore();
  };
  drawTail(ctx, false);
  drawTail(eCtx, true);

  // Back ear
  const drawEar = (g: CanvasRenderingContext2D, em: boolean, x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, w: number) => {
    g.save();
    g.fillStyle = em ? '#99f0ff' : '#d8f4ff';
    g.beginPath();
    g.moveTo(x1, y1);
    g.quadraticCurveTo(cx, cy, x2, y2);
    g.quadraticCurveTo(cx + w * 0.4, cy + w * 0.75, x1 + w * 0.35, y1 + 14);
    g.closePath();
    g.fill();
    g.strokeStyle = em ? '#ffffff' : '#ffffff';
    g.lineWidth = 3;
    g.stroke();
    // Inner cyan tint
    g.fillStyle = em ? '#38bdf8' : '#7dd3fc';
    g.globalAlpha = em ? 0.55 : 0.45;
    g.beginPath();
    g.moveTo(x1 + 6, y1 + 4);
    g.quadraticCurveTo(cx + 6, cy + 12, x2 + (x1 > x2 ? 18 : -18), y2 + 12);
    g.quadraticCurveTo(cx + 12, cy + 28, x1 + 14, y1 + 12);
    g.closePath();
    g.fill();
    g.restore();
  };

  // Left & Right sweeping Ori rabbit-ears
  drawEar(ctx, false, 218, 165, 138, 108, 122, 195, 36);
  drawEar(eCtx, true, 218, 165, 138, 108, 122, 195, 36);
  drawEar(ctx, false, 294, 158, 362, 92, 376, 150, 32);
  drawEar(eCtx, true, 294, 158, 362, 92, 376, 150, 32);

  // Curved Moon Antlers
  const drawAntlers = (g: CanvasRenderingContext2D, em: boolean) => {
    g.save();
    g.strokeStyle = em ? '#e0f7ff' : '#eaf9ff';
    g.lineWidth = 14;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(234, 148);
    g.quadraticCurveTo(212, 92, 190, 62);
    g.moveTo(280, 148);
    g.quadraticCurveTo(306, 86, 336, 58);
    g.stroke();
    g.strokeStyle = em ? '#7dd3fc' : '#bae6fd';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(234, 146);
    g.quadraticCurveTo(212, 92, 190, 62);
    g.moveTo(280, 146);
    g.quadraticCurveTo(306, 86, 336, 58);
    g.stroke();
    g.restore();
  };
  drawAntlers(ctx, false);
  drawAntlers(eCtx, true);

  // Body & limbs (painterly white-cyan sylph)
  const paintBody = (g: CanvasRenderingContext2D, em: boolean) => {
    const bodyGrad = g.createRadialGradient(250, 295, 22, 260, 325, 120);
    if (em) {
      bodyGrad.addColorStop(0, '#c8f8ff');
      bodyGrad.addColorStop(0.65, '#46b9d8');
      bodyGrad.addColorStop(1, '#1e5b73');
    } else {
      bodyGrad.addColorStop(0, '#ffffff');
      bodyGrad.addColorStop(0.6, '#d9f3fa');
      bodyGrad.addColorStop(1, '#78b2ca');
    }
    g.fillStyle = bodyGrad;

    // Legs
    g.beginPath();
    g.moveTo(222, 342);
    g.quadraticCurveTo(198, 405, 196, 444);
    g.quadraticCurveTo(208, 460, 232, 448);
    g.quadraticCurveTo(240, 412, 252, 362);
    g.fill();

    g.beginPath();
    g.moveTo(268, 360);
    g.quadraticCurveTo(282, 410, 296, 446);
    g.quadraticCurveTo(318, 458, 326, 438);
    g.quadraticCurveTo(312, 396, 294, 340);
    g.fill();

    // Torso
    g.beginPath();
    g.ellipse(258, 308, 42, 62, -0.04, 0, Math.PI * 2);
    g.fill();

    // Left arm
    g.beginPath();
    g.moveTo(225, 264);
    g.quadraticCurveTo(188, 306, 178, 348);
    g.quadraticCurveTo(186, 362, 200, 352);
    g.quadraticCurveTo(214, 318, 236, 286);
    g.fill();

    // Right arm holding Spirit Blade
    g.beginPath();
    g.moveTo(288, 266);
    g.quadraticCurveTo(324, 302, 342, 342);
    g.quadraticCurveTo(334, 358, 318, 348);
    g.quadraticCurveTo(302, 318, 280, 288);
    g.fill();

    // Head
    const headGrad = g.createRadialGradient(248, 176, 12, 260, 198, 76);
    if (em) {
      headGrad.addColorStop(0, '#ecfdff');
      headGrad.addColorStop(0.75, '#76dcf7');
      headGrad.addColorStop(1, '#267896');
    } else {
      headGrad.addColorStop(0, '#ffffff');
      headGrad.addColorStop(0.72, '#e3f7ff');
      headGrad.addColorStop(1, '#82bad1');
    }
    g.fillStyle = headGrad;
    g.beginPath();
    g.ellipse(258, 194, 62, 54, 0.03, 0, Math.PI * 2);
    g.fill();

    // Expressive large azure eyes
    g.fillStyle = em ? '#38bdf8' : '#0b2238';
    g.beginPath();
    g.ellipse(236, 204, 14, 18, 0.14, 0, Math.PI * 2);
    g.ellipse(286, 202, 13, 17, -0.14, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = em ? '#e0faff' : '#38bdf8';
    g.beginPath();
    g.ellipse(238, 205, 8, 11, 0.12, 0, Math.PI * 2);
    g.ellipse(284, 203, 7.5, 10, -0.12, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(233, 198, 4.2, 0, Math.PI * 2);
    g.arc(280, 196, 4.0, 0, Math.PI * 2);
    g.fill();

    // Subtle rim light
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(258, 194, 60, Math.PI * 1.1, Math.PI * 1.85);
    g.stroke();
  };

  paintBody(ctx, false);
  paintBody(eCtx, true);

  // Spirit Blade in right hand pointing diagonally
  drawSpiritBlade(ctx, eCtx, 330, 342, -0.45, 145, 18, false, '#67e8f9');

  return { colorCanvas: c, emissiveCanvas: ec };
}

function drawSpiritFox(): PaintedSpritePair {
  const [c, ctx] = makeCanvas(512, 512);
  const [ec, eCtx] = makeCanvas(512, 512);

  radialGlow(ctx, 256, 260, 215, 'rgba(56,189,248,0.22)', 'rgba(56,189,248,0)');
  radialGlow(eCtx, 256, 260, 185, 'rgba(56,189,248,0.26)', 'rgba(56,189,248,0)');

  // Fluffy glowing fox tail
  const drawFoxTail = (g: CanvasRenderingContext2D, em: boolean) => {
    const grad = g.createLinearGradient(120, 360, 250, 270);
    grad.addColorStop(0, em ? '#7dd3fc' : '#e8fbff');
    grad.addColorStop(0.65, em ? '#38bdf8' : '#a8e4f9');
    grad.addColorStop(1, em ? '#164e63' : '#5e96b3');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(222, 342);
    g.bezierCurveTo(136, 392, 68, 342, 92, 268);
    g.bezierCurveTo(116, 294, 152, 286, 178, 296);
    g.bezierCurveTo(192, 314, 212, 316, 228, 326);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.72)';
    g.lineWidth = 2.5;
    g.stroke();
  };
  drawFoxTail(ctx, false);
  drawFoxTail(eCtx, true);

  // Flowing Ethereal Scarf sweeping dramatically left
  const drawScarf = (g: CanvasRenderingContext2D, em: boolean) => {
    const sGrad = g.createLinearGradient(70, 195, 290, 255);
    sGrad.addColorStop(0, em ? 'rgba(186,230,253,0.18)' : 'rgba(210,245,255,0.28)');
    sGrad.addColorStop(0.45, em ? '#7dd3fc' : '#c9f2ff');
    sGrad.addColorStop(1, em ? '#e0f7ff' : '#ffffff');
    g.fillStyle = sGrad;

    // Upper streamer
    g.beginPath();
    g.moveTo(232, 240);
    g.bezierCurveTo(175, 210, 132, 162, 68, 176);
    g.bezierCurveTo(112, 206, 156, 228, 222, 258);
    g.closePath();
    g.fill();

    // Lower streamer
    g.beginPath();
    g.moveTo(232, 252);
    g.bezierCurveTo(174, 254, 128, 234, 80, 258);
    g.bezierCurveTo(132, 276, 180, 278, 232, 266);
    g.closePath();
    g.fill();
  };
  drawScarf(ctx, false);
  drawScarf(eCtx, true);

  // Tall sharp fox ears
  const drawFoxEar = (g: CanvasRenderingContext2D, em: boolean, baseX: number, tipX: number, tipY: number) => {
    g.fillStyle = em ? '#bae6fd' : '#e6f9ff';
    g.beginPath();
    g.moveTo(baseX - 24, 176);
    g.lineTo(tipX, tipY);
    g.lineTo(baseX + 20, 164);
    g.closePath();
    g.fill();

    g.fillStyle = em ? '#0284c7' : '#38bdf8';
    g.beginPath();
    g.moveTo(baseX - 12, 168);
    g.lineTo(tipX + (tipX < baseX ? 8 : -8), tipY + 26);
    g.lineTo(baseX + 10, 164);
    g.closePath();
    g.fill();
  };
  drawFoxEar(ctx, false, 228, 182, 68);
  drawFoxEar(eCtx, true, 228, 182, 68);
  drawFoxEar(ctx, false, 294, 336, 72);
  drawFoxEar(eCtx, true, 294, 336, 72);

  // Athletic Fox Body & Head
  const paintFox = (g: CanvasRenderingContext2D, em: boolean) => {
    const grad = g.createRadialGradient(258, 292, 18, 264, 330, 125);
    grad.addColorStop(0, em ? '#e0faff' : '#ffffff');
    grad.addColorStop(0.65, em ? '#5cc4ea' : '#cdeefa');
    grad.addColorStop(1, em ? '#1a5a75' : '#659cb6');
    g.fillStyle = grad;

    // Legs in agile stance
    g.beginPath();
    g.moveTo(232, 344);
    g.quadraticCurveTo(202, 405, 198, 446);
    g.lineTo(228, 452);
    g.quadraticCurveTo(240, 408, 256, 360);
    g.fill();

    g.beginPath();
    g.moveTo(274, 358);
    g.quadraticCurveTo(298, 406, 326, 444);
    g.lineTo(298, 452);
    g.quadraticCurveTo(274, 412, 264, 352);
    g.fill();

    // Lean torso
    g.beginPath();
    g.ellipse(260, 304, 38, 60, 0.08, 0, Math.PI * 2);
    g.fill();

    // Arms
    g.beginPath();
    g.moveTo(226, 266);
    g.quadraticCurveTo(192, 304, 188, 342);
    g.lineTo(208, 344);
    g.quadraticCurveTo(220, 308, 240, 282);
    g.fill();
    g.beginPath();
    g.moveTo(292, 266);
    g.quadraticCurveTo(324, 296, 344, 334);
    g.lineTo(324, 342);
    g.quadraticCurveTo(304, 310, 280, 284);
    g.fill();

    // Fox Head with sleek snout pointing slightly right
    g.beginPath();
    g.ellipse(262, 196, 56, 46, 0.06, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(286, 196);
    g.quadraticCurveTo(334, 206, 326, 224);
    g.quadraticCurveTo(296, 232, 268, 222);
    g.closePath();
    g.fill();

    // Scarf neck wrap
    g.fillStyle = em ? '#bae6fd' : '#e0f7ff';
    g.beginPath();
    g.ellipse(260, 248, 48, 20, -0.05, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = em ? '#ffffff' : '#7dd3fc';
    g.lineWidth = 3;
    g.stroke();

    // Fierce azure eyes
    g.fillStyle = em ? '#7dd3fc' : '#0c233a';
    g.beginPath();
    g.moveTo(228, 198);
    g.lineTo(258, 200);
    g.lineTo(246, 214);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(276, 196);
    g.lineTo(308, 192);
    g.lineTo(298, 210);
    g.closePath();
    g.fill();

    g.fillStyle = em ? '#ffffff' : '#38bdf8';
    g.beginPath();
    g.arc(246, 204, 5.5, 0, Math.PI * 2);
    g.arc(294, 200, 5.5, 0, Math.PI * 2);
    g.fill();
  };

  paintFox(ctx, false);
  paintFox(eCtx, true);

  // Curved Crescent Light-Blade scimitar
  drawSpiritBlade(ctx, eCtx, 336, 336, -0.58, 152, 22, true, '#38bdf8');

  return { colorCanvas: c, emissiveCanvas: ec };
}

function drawGroveKnight(): PaintedSpritePair {
  const [c, ctx] = makeCanvas(512, 512);
  const [ec, eCtx] = makeCanvas(512, 512);

  radialGlow(ctx, 256, 265, 215, 'rgba(52,211,153,0.22)', 'rgba(52,211,153,0)');
  radialGlow(eCtx, 256, 265, 185, 'rgba(52,211,153,0.24)', 'rgba(52,211,153,0)');

  // Tall glowing spirit ears peeking out of the leaf hood
  const drawPeekEar = (g: CanvasRenderingContext2D, em: boolean, x: number, tilt: number) => {
    g.save();
    g.translate(x, 146);
    g.rotate(tilt);
    g.fillStyle = em ? '#e0faff' : '#e4fbff';
    g.beginPath();
    g.moveTo(-16, 18);
    g.quadraticCurveTo(-8, -62, 4, -84);
    g.quadraticCurveTo(22, -46, 18, 18);
    g.closePath();
    g.fill();
    g.restore();
  };
  drawPeekEar(ctx, false, 226, -0.22);
  drawPeekEar(eCtx, true, 226, -0.22);
  drawPeekEar(ctx, false, 286, 0.2);
  drawPeekEar(eCtx, true, 286, 0.2);

  // Body legs peeking under cloak
  const paintLegsAndHead = (g: CanvasRenderingContext2D, em: boolean) => {
    g.fillStyle = em ? '#6ee7d8' : '#c8f2f5';
    g.beginPath();
    g.ellipse(234, 422, 16, 36, 0.08, 0, Math.PI * 2);
    g.ellipse(280, 422, 16, 36, -0.08, 0, Math.PI * 2);
    g.fill();

    // Hooded shadow face
    g.fillStyle = em ? '#042f2e' : '#0f2b29';
    g.beginPath();
    g.ellipse(258, 206, 52, 48, 0, 0, Math.PI * 2);
    g.fill();

    // Pale glowing inner head
    const faceGrad = g.createRadialGradient(258, 202, 8, 258, 208, 46);
    faceGrad.addColorStop(0, em ? '#e6fffb' : '#f2ffff');
    faceGrad.addColorStop(1, em ? '#5eead4' : '#9ee5dc');
    g.fillStyle = faceGrad;
    g.beginPath();
    g.ellipse(258, 210, 42, 38, 0, 0, Math.PI * 2);
    g.fill();

    // Glowing cyan spirit eyes
    g.fillStyle = em ? '#ffffff' : '#0b2e36';
    g.beginPath();
    g.ellipse(240, 212, 11, 13, 0.1, 0, Math.PI * 2);
    g.ellipse(276, 212, 11, 13, -0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5eead4';
    g.beginPath();
    g.arc(240, 212, 7.5, 0, Math.PI * 2);
    g.arc(276, 212, 7.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(237, 208, 3, 0, Math.PI * 2);
    g.arc(273, 208, 3, 0, Math.PI * 2);
    g.fill();
  };
  paintLegsAndHead(ctx, false);
  paintLegsAndHead(eCtx, true);

  // Layered Mossy Runic Leaf-Cloak & Hood
  const drawLeafCloak = (g: CanvasRenderingContext2D, em: boolean) => {
    const cloakGrad = g.createLinearGradient(170, 140, 340, 405);
    if (em) {
      cloakGrad.addColorStop(0, '#0f3d2e');
      cloakGrad.addColorStop(0.5, '#0b2d22');
      cloakGrad.addColorStop(1, '#07201a');
    } else {
      cloakGrad.addColorStop(0, '#5f8656');
      cloakGrad.addColorStop(0.45, '#3e6240');
      cloakGrad.addColorStop(1, '#243c2c');
    }
    g.fillStyle = cloakGrad;

    // Cloak outer mantle
    g.beginPath();
    g.moveTo(258, 132);
    g.bezierCurveTo(192, 152, 174, 218, 154, 304);
    g.lineTo(186, 372);
    g.lineTo(212, 348);
    g.lineTo(234, 396);
    g.lineTo(258, 370);
    g.lineTo(286, 398);
    g.lineTo(312, 354);
    g.lineTo(342, 372);
    g.lineTo(364, 296);
    g.bezierCurveTo(342, 212, 326, 152, 258, 132);
    g.closePath();
    g.fill();

    // Inner hood rim highlight
    g.strokeStyle = em ? '#2dd4bf' : '#8bbf75';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(258, 206, 56, Math.PI * 0.96, Math.PI * 2.04);
    g.stroke();

    // Overlapping mossy leaf shoulder mantle
    for (let i = -3; i <= 3; i += 1) {
      const lx = 258 + i * 24;
      const ly = 264 + Math.abs(i) * 5;
      g.fillStyle = em ? '#0d3b2f' : i % 2 === 0 ? '#6e9a59' : '#4a7243';
      g.beginPath();
      g.moveTo(lx, ly - 16);
      g.quadraticCurveTo(lx - 22, ly + 18, lx, ly + 42);
      g.quadraticCurveTo(lx + 22, ly + 18, lx, ly - 16);
      g.fill();
    }

    // Glowing cyan ancient runes down front of cloak
    g.strokeStyle = em ? '#5eead4' : '#34d399';
    g.lineWidth = em ? 4 : 3;
    g.beginPath();
    g.moveTo(258, 272);
    g.lineTo(258, 358);
    g.moveTo(240, 294);
    g.lineTo(258, 310);
    g.lineTo(276, 294);
    g.moveTo(242, 328);
    g.lineTo(258, 344);
    g.lineTo(274, 328);
    g.stroke();

    // Bright cloak brooch orb
    radialGlow(g, 258, 256, 18, '#a7f3d0', 'rgba(52,211,153,0)');
    g.fillStyle = '#e6fffb';
    g.beginPath();
    g.arc(258, 256, 8, 0, Math.PI * 2);
    g.fill();
  };

  // Redraw head window cleanly over hood rim
  drawLeafCloak(ctx, false);
  drawLeafCloak(eCtx, true);
  // Restore face inside hood cutout
  const repaintInnerFace = (g: CanvasRenderingContext2D, em: boolean) => {
    g.fillStyle = em ? '#042f2e' : '#0f2b29';
    g.beginPath();
    g.ellipse(258, 206, 48, 44, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = em ? '#99f6e4' : '#ebffff';
    g.beginPath();
    g.ellipse(258, 212, 37, 33, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = em ? '#ffffff' : '#0b2e36';
    g.beginPath();
    g.ellipse(241, 213, 10, 12, 0.1, 0, Math.PI * 2);
    g.ellipse(275, 213, 10, 12, -0.1, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5eead4';
    g.beginPath();
    g.arc(241, 213, 6.5, 0, Math.PI * 2);
    g.arc(275, 213, 6.5, 0, Math.PI * 2);
    g.fill();
  };
  repaintInnerFace(ctx, false);
  repaintInnerFace(eCtx, true);

  // Dual Light Daggers in left & right hands
  drawSpiritBlade(ctx, eCtx, 184, 332, Math.PI - 0.52, 118, 16, false, '#5eead4');
  drawSpiritBlade(ctx, eCtx, 332, 332, 0.52, 118, 16, false, '#5eead4');

  return { colorCanvas: c, emissiveCanvas: ec };
}

export function drawWispSprite(): PaintedSpritePair {
  const [c, ctx] = makeCanvas(128, 128);
  const [ec, eCtx] = makeCanvas(128, 128);
  const draw = (g: CanvasRenderingContext2D) => {
    radialGlow(g, 64, 64, 58, 'rgba(253,230,138,0.85)', 'rgba(103,232,249,0)');
    radialGlow(g, 64, 64, 28, '#ffffff', 'rgba(253,230,138,0.15)');
  };
  draw(ctx);
  draw(eCtx);
  return { colorCanvas: c, emissiveCanvas: ec };
}

export function drawHeroFormSprite(form: HeroFormId): PaintedSpritePair {
  if (form === 'fox') return drawSpiritFox();
  if (form === 'knight') return drawGroveKnight();
  return drawMoonlitSpirit();
}

export function drawEnemySprite(archetype: EnemyArchetypeId): PaintedSpritePair {
  const [c, ctx] = makeCanvas(384, 384);
  const [ec, eCtx] = makeCanvas(384, 384);

  if (archetype === 'stalker') {
    // Briar Stalker: thorny wolf-like shadow beast with glowing amber-red eyes
    radialGlow(ctx, 192, 200, 140, 'rgba(120,25,45,0.28)', 'rgba(0,0,0,0)');
    const draw = (g: CanvasRenderingContext2D, em: boolean) => {
      g.fillStyle = em ? '#250c1b' : '#26182c';
      g.beginPath();
      g.ellipse(192, 232, 92, 68, 0, 0, Math.PI * 2);
      g.fill();
      // Jagged dorsal thorns
      g.fillStyle = em ? '#4c1d3d' : '#4a2540';
      for (let i = 0; i < 6; i += 1) {
        const x = 122 + i * 28;
        g.beginPath();
        g.moveTo(x - 14, 185);
        g.lineTo(x + (i % 2 === 0 ? -8 : 10), 112 + (i % 2) * 18);
        g.lineTo(x + 14, 188);
        g.fill();
      }
      // Legs
      g.fillStyle = em ? '#1a0912' : '#1b1121';
      for (const lx of [128, 168, 222, 258]) {
        g.beginPath();
        g.roundRect(lx - 11, 265, 22, 68, 10);
        g.fill();
      }
      // Fierce glowing eyes
      g.fillStyle = '#fb7185';
      radialGlow(g, 164, 212, 24, 'rgba(251,113,133,0.9)', 'rgba(251,113,133,0)');
      radialGlow(g, 224, 212, 24, 'rgba(251,113,133,0.9)', 'rgba(251,113,133,0)');
      g.fillStyle = '#fff1f2';
      g.beginPath();
      g.ellipse(164, 212, 10, 7, 0.3, 0, Math.PI * 2);
      g.ellipse(224, 212, 10, 7, -0.3, 0, Math.PI * 2);
      g.fill();
    };
    draw(ctx, false);
    draw(eCtx, true);
  } else if (archetype === 'spore') {
    // Spore Wraith: floating bioluminescent mushroom phantom
    radialGlow(ctx, 192, 192, 148, 'rgba(163,230,53,0.28)', 'rgba(0,0,0,0)');
    const draw = (g: CanvasRenderingContext2D, em: boolean) => {
      // Wispy floating stem tendrils
      g.fillStyle = em ? '#1a2e05' : '#324829';
      for (let i = -2; i <= 2; i += 1) {
        g.beginPath();
        g.moveTo(192 + i * 24, 195);
        g.quadraticCurveTo(192 + i * 32, 275, 192 + i * 18, 336);
        g.quadraticCurveTo(192 + i * 8, 275, 192 + i * 14, 195);
        g.fill();
      }
      // Giant mushroom cap
      const capGrad = g.createRadialGradient(184, 128, 18, 192, 152, 125);
      capGrad.addColorStop(0, em ? '#bef264' : '#a3e635');
      capGrad.addColorStop(0.65, em ? '#365314' : '#3b5c25');
      capGrad.addColorStop(1, em ? '#1a2e05' : '#1b2b18');
      g.fillStyle = capGrad;
      g.beginPath();
      g.ellipse(192, 162, 118, 72, 0, Math.PI, Math.PI * 2);
      g.quadraticCurveTo(192, 212, 74, 162);
      g.fill();
      // Glowing spots
      g.fillStyle = '#ecfccb';
      for (const [sx, sy, sr] of [[138, 134, 13], [192, 112, 17], [248, 138, 12], [170, 156, 9], [220, 158, 10]]) {
        radialGlow(g, sx, sy, sr * 2, 'rgba(217,249,157,0.75)', 'rgba(217,249,157,0)');
        g.beginPath();
        g.arc(sx, sy, sr * 0.7, 0, Math.PI * 2);
        g.fill();
      }
      // Eyes underneath
      g.fillStyle = '#bef264';
      g.beginPath();
      g.arc(170, 210, 8, 0, Math.PI * 2);
      g.arc(214, 210, 8, 0, Math.PI * 2);
      g.fill();
    };
    draw(ctx, false);
    draw(eCtx, true);
  } else if (archetype === 'golem') {
    // Moss Golem: heavy ancient stone guardian with glowing amber runes
    const draw = (g: CanvasRenderingContext2D, em: boolean) => {
      // Heavy shoulders & torso
      g.fillStyle = em ? '#18181b' : '#3f4742';
      g.beginPath();
      g.roundRect(78, 102, 228, 168, 42);
      g.fill();
      // Moss cap
      g.fillStyle = em ? '#064e3b' : '#3e6e48';
      g.beginPath();
      g.ellipse(192, 106, 104, 34, 0, 0, Math.PI * 2);
      g.fill();
      // Massive stone fists
      g.fillStyle = em ? '#1f2937' : '#4b5550';
      g.beginPath();
      g.roundRect(42, 176, 68, 128, 24);
      g.roundRect(274, 176, 68, 128, 24);
      g.fill();
      // Thick legs
      g.beginPath();
      g.roundRect(118, 258, 56, 86, 16);
      g.roundRect(210, 258, 56, 86, 16);
      g.fill();
      // Glowing runic core & eyes
      radialGlow(g, 192, 204, 52, 'rgba(251,191,36,0.9)', 'rgba(251,191,36,0)');
      g.fillStyle = '#fef3c7';
      g.beginPath();
      g.arc(192, 204, 22, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fbbf24';
      g.beginPath();
      g.roundRect(142, 144, 28, 12, 4);
      g.roundRect(214, 144, 28, 12, 4);
      g.fill();
    };
    draw(ctx, false);
    draw(eCtx, true);
  } else {
    // Shadow Weaver: hooded void mage with floating violet rings
    radialGlow(ctx, 192, 192, 150, 'rgba(192,132,252,0.28)', 'rgba(0,0,0,0)');
    const draw = (g: CanvasRenderingContext2D, em: boolean) => {
      g.strokeStyle = '#c084fc';
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(192, 190, 118, 42, -0.22, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = em ? '#1e1033' : '#2c1e45';
      g.beginPath();
      g.moveTo(192, 62);
      g.quadraticCurveTo(288, 160, 274, 326);
      g.lineTo(192, 304);
      g.lineTo(110, 326);
      g.quadraticCurveTo(96, 160, 192, 62);
      g.fill();

      g.fillStyle = '#f5d0fe';
      radialGlow(g, 192, 160, 32, 'rgba(232,121,249,0.9)', 'rgba(232,121,249,0)');
      g.beginPath();
      g.arc(174, 156, 8, 0, Math.PI * 2);
      g.arc(210, 156, 8, 0, Math.PI * 2);
      g.fill();
    };
    draw(ctx, false);
    draw(eCtx, true);
  }

  return { colorCanvas: c, emissiveCanvas: ec };
}

export function drawBossSprite(bossId: BossId): PaintedSpritePair {
  const [c, ctx] = makeCanvas(512, 512);
  const [ec, eCtx] = makeCanvas(512, 512);

  const palette: Record<BossId, { body: string; rim: string; glow: string; core: string }> = {
    stag_lord: { body: '#1f2937', rim: '#4b5563', glow: '#38bdf8', core: '#e0f2fe' },
    spore_sovereign: { body: '#233519', rim: '#4d7c0f', glow: '#a3e635', core: '#f7fee7' },
    runic_colossus: { body: '#312c24', rim: '#78716c', glow: '#fbbf24', core: '#fef3c7' },
    aetherion_reborn: { body: '#25153b', rim: '#6b21a8', glow: '#c084fc', core: '#faf5ff' }
  };
  const pal = palette[bossId];

  radialGlow(ctx, 256, 256, 232, `${pal.glow}44`, 'rgba(0,0,0,0)');
  radialGlow(eCtx, 256, 256, 210, `${pal.glow}55`, 'rgba(0,0,0,0)');

  const draw = (g: CanvasRenderingContext2D, em: boolean) => {
    // Imposing horns / crown
    g.strokeStyle = em ? pal.glow : pal.rim;
    g.lineWidth = 22;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(204, 152);
    g.bezierCurveTo(116, 122, 92, 52, 134, 24);
    g.moveTo(156, 98);
    g.lineTo(188, 52);
    g.moveTo(308, 152);
    g.bezierCurveTo(396, 122, 420, 52, 378, 24);
    g.moveTo(356, 98);
    g.lineTo(324, 52);
    g.stroke();

    // Flowing ancient cloak & silhouette
    g.fillStyle = em ? '#0b0e17' : pal.body;
    g.beginPath();
    g.moveTo(256, 98);
    g.bezierCurveTo(378, 122, 418, 258, 396, 446);
    g.lineTo(322, 404);
    g.lineTo(256, 456);
    g.lineTo(190, 404);
    g.lineTo(116, 446);
    g.bezierCurveTo(94, 258, 134, 122, 256, 98);
    g.closePath();
    g.fill();

    // Runic shoulder sigils
    g.strokeStyle = pal.glow;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(256, 268, 86, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(164, 212);
    g.lineTo(256, 326);
    g.lineTo(348, 212);
    g.stroke();

    // Glowing mask & core
    radialGlow(g, 256, 168, 56, `${pal.glow}bb`, 'rgba(0,0,0,0)');
    g.fillStyle = pal.core;
    g.beginPath();
    g.ellipse(256, 168, 42, 54, 0, 0, Math.PI * 2);
    g.fill();

    // Menacing glowing hollow eyes
    g.fillStyle = '#0f172a';
    g.beginPath();
    g.ellipse(238, 162, 11, 14, 0.2, 0, Math.PI * 2);
    g.ellipse(274, 162, 11, 14, -0.2, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = pal.glow;
    g.beginPath();
    g.arc(238, 162, 6.5, 0, Math.PI * 2);
    g.arc(274, 162, 6.5, 0, Math.PI * 2);
    g.fill();

    // Chest heart orb
    radialGlow(g, 256, 278, 46, pal.glow, 'rgba(0,0,0,0)');
    g.fillStyle = pal.core;
    g.beginPath();
    g.arc(256, 278, 20, 0, Math.PI * 2);
    g.fill();
  };

  draw(ctx, false);
  draw(eCtx, true);

  return { colorCanvas: c, emissiveCanvas: ec };
}

export function createGroundTextureCanvas(biome: string): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(1024, 1024);

  const palettes: Record<string, { base: string; patch1: string; patch2: string; rune: string; moss: string }> = {
    moonlit_grove: {
      base: '#16252c',
      patch1: '#1e353a',
      patch2: '#111d24',
      rune: '#38bdf8',
      moss: '#2c5347'
    },
    spore_marsh: {
      base: '#1a2720',
      patch1: '#263a28',
      patch2: '#131d19',
      rune: '#a3e635',
      moss: '#3f5f31'
    },
    runic_ruins: {
      base: '#20222b',
      patch1: '#2e313d',
      patch2: '#16171f',
      rune: '#fbbf24',
      moss: '#3c5244'
    },
    aetherion_sanctum: {
      base: '#1b162d',
      patch1: '#2a1f45',
      patch2: '#110d1e',
      rune: '#c084fc',
      moss: '#332959'
    }
  };
  const pal = palettes[biome] ?? palettes.moonlit_grove;

  ctx.fillStyle = pal.base;
  ctx.fillRect(0, 0, 1024, 1024);

  // Soft painterly moss & dirt patches
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 140; i += 1) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const r = 35 + rand() * 110;
    radialGlow(ctx, x, y, r, i % 3 === 0 ? `${pal.moss}55` : i % 2 === 0 ? `${pal.patch1}66` : `${pal.patch2}66`, 'rgba(0,0,0,0)');
  }

  // Subtle carved ancient arena concentric stone rings
  ctx.save();
  ctx.translate(512, 512);
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 440, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `${pal.rune}44`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 310, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([28, 22]);
  ctx.strokeStyle = `${pal.rune}55`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 165, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Scattered grass blades / fallen leaves
  for (let i = 0; i < 650; i += 1) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    ctx.strokeStyle = rand() > 0.3 ? `${pal.moss}bb` : `${pal.rune}55`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 16, y - 7 - rand() * 12);
    ctx.stroke();
  }

  return canvas;
}

export function createFireflyTextureCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(64, 64);
  radialGlow(ctx, 32, 32, 30, 'rgba(255,255,255,1)', 'rgba(125,211,252,0)');
  radialGlow(ctx, 32, 32, 12, 'rgba(255,255,255,1)', 'rgba(255,255,255,0.2)');
  return canvas;
}

export function createMoonbeamTextureCanvas(): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(128, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.28, 'rgba(210,242,255,0.38)');
  g.addColorStop(0.68, 'rgba(186,230,253,0.16)');
  g.addColorStop(1, 'rgba(186,230,253,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 256);
  return canvas;
}

export function createPuddleTextureCanvas(accentHex: string): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(256, 256);
  // Organic feathered reflective pool
  radialGlow(ctx, 128, 128, 118, `${accentHex}52`, 'rgba(8,20,30,0)');
  radialGlow(ctx, 120, 124, 82, 'rgba(12,34,48,0.68)', 'rgba(8,20,30,0)');
  // Soft inner water shimmer ripples
  ctx.strokeStyle = `${accentHex}44`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(122, 126, 56, 38, -0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(106, 108, 24, Math.PI * 1.15, Math.PI * 1.75);
  ctx.stroke();
  return canvas;
}
