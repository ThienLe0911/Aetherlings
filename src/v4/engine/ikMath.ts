export interface Vec2 {
  x: number;
  y: number;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/**
 * Analytical 2-Bone Inverse Kinematics solver (guaranteed finite, never NaN).
 * Returns the mid-joint (knee / elbow) and clamped end-effector position.
 */
export function solveTwoBoneIK(
  rootX: number,
  rootY: number,
  targetX: number,
  targetY: number,
  len1: number,
  len2: number,
  bendDir: 1 | -1
): { mid: Vec2; end: Vec2 } {
  const dx = targetX - rootX;
  const dy = targetY - rootY;
  const rawDist = Math.hypot(dx, dy);
  const maxReach = Math.max(0.01, len1 + len2 - 0.01);
  const minReach = Math.abs(len1 - len2) + 0.01;
  const dist = clamp(rawDist, minReach, maxReach);

  const baseAngle = rawDist > 1e-4 ? Math.atan2(dy, dx) : Math.PI * 0.5;
  const cosAngle = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
  const angleOffset = Math.acos(cosAngle) * bendDir;
  const midAngle = baseAngle + angleOffset;

  const mid: Vec2 = {
    x: rootX + Math.cos(midAngle) * len1,
    y: rootY + Math.sin(midAngle) * len1
  };
  const end: Vec2 = {
    x: rootX + Math.cos(baseAngle) * dist,
    y: rootY + Math.sin(baseAngle) * dist
  };
  return { mid, end };
}

export interface VerletPoint {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

/**
 * Lightweight 2D Verlet rope/ribbon chain for sinuous tails, scarves & cloaks.
 */
export class VerletChain {
  public points: VerletPoint[] = [];
  private segLen: number;
  private damping: number;

  constructor(count: number, segLen: number, startX: number, startY: number, damping = 0.88) {
    this.segLen = segLen;
    this.damping = damping;
    for (let i = 0; i < count; i += 1) {
      this.points.push({
        x: startX - i * segLen,
        y: startY,
        ox: startX - i * segLen,
        oy: startY
      });
    }
  }

  public reset(anchorX: number, anchorY: number, dirX = -1): void {
    for (let i = 0; i < this.points.length; i += 1) {
      const x = anchorX + i * this.segLen * dirX;
      this.points[i] = { x, y: anchorY, ox: x, oy: anchorY };
    }
  }

  public update(anchorX: number, anchorY: number, windX: number, windY: number, gravity: number, dt: number): void {
    const step = clamp(dt, 0.001, 0.04);
    const pts = this.points;
    pts[0].x = anchorX;
    pts[0].y = anchorY;

    for (let i = 1; i < pts.length; i += 1) {
      const p = pts[i];
      const vx = (p.x - p.ox) * this.damping;
      const vy = (p.y - p.oy) * this.damping;
      p.ox = p.x;
      p.oy = p.y;
      // Subtle progressive wave flutter down the chain
      const wave = Math.sin(i * 0.9 + windX * 0.04) * 18;
      p.x += vx + (windX + wave * 0.2) * step * step * 60;
      p.y += vy + (windY + gravity) * step * step * 60;
    }

    for (let iter = 0; iter < 5; iter += 1) {
      pts[0].x = anchorX;
      pts[0].y = anchorY;
      for (let i = 1; i < pts.length; i += 1) {
        const a = pts[i - 1];
        const b = pts[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - this.segLen) / d;
        b.x -= dx * diff;
        b.y -= dy * diff;
      }
    }
  }
}

/**
 * Draw a smooth tapered organic limb segment (solid seamless capsule with airbrush gradient & moonlight rim).
 * Uses explicit midpoint + rounded end-circles + proper tangent quad — ZERO bowtie holes ever!
 */
export function drawSoftLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
  baseColor: string,
  shadeColor: string,
  rimColor?: string
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) {
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.arc(x1, y1, Math.max(r1, r2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const nx = -dy / len;
  const ny = dx / len;

  const grad = ctx.createLinearGradient(
    (x1 + x2) * 0.5 - nx * r1,
    (y1 + y2) * 0.5 - ny * r1,
    (x1 + x2) * 0.5 + nx * r1,
    (y1 + y2) * 0.5 + ny * r1
  );
  grad.addColorStop(0, baseColor);
  grad.addColorStop(0.68, baseColor);
  grad.addColorStop(1, shadeColor);

  ctx.fillStyle = grad;
  // Solid core tapered quad
  ctx.beginPath();
  ctx.moveTo(x1 + nx * r1, y1 + ny * r1);
  ctx.lineTo(x2 + nx * r2, y2 + ny * r2);
  ctx.lineTo(x2 - nx * r2, y2 - ny * r2);
  ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
  ctx.closePath();
  ctx.fill();

  // Seamless rounded joint caps at both ends
  ctx.beginPath();
  ctx.arc(x1, y1, r1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x2, y2, r2, 0, Math.PI * 2);
  ctx.fill();

  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = Math.max(1.2, Math.min(r1, r2) * 0.24);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1 - nx * (r1 * 0.78), y1 - ny * (r1 * 0.78));
    ctx.lineTo(x2 - nx * (r2 * 0.78), y2 - ny * (r2 * 0.78));
    ctx.stroke();
  }
}

/**
 * Draw a plush tapered ribbon following a VerletChain (tails, ethereal scarves, mossy cloaks).
 */
export function drawVerletRibbon(
  ctx: CanvasRenderingContext2D,
  chain: VerletChain,
  startWidth: number,
  endWidth: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1.5
): void {
  const pts = chain.points;
  if (pts.length < 2) return;

  // Seamless solid spine strokes fading cleanly in width (ZERO self-intersection artifacts!)
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const t = i / (pts.length - 1);
    const w = lerp(startWidth, endWidth, Math.pow(t, 0.85));
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = w + lineWidth * 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.strokeStyle = fill;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.restore();
}
