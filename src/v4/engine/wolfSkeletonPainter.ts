import type { V4WolfEnemy } from '../domain/explorationTypes';
import { VerletChain, clamp, drawSoftLimb, drawVerletRibbon, lerp, solveTwoBoneIK, type Vec2 } from './ikMath';

/**
 * Dynamic 512x384 Quadruped 2-Bone IK Painter for the Shadow Briar Wolf.
 * 4 independent articulated legs (phase-shifted prowl gait), curving spine,
 * snarling jaw, glowing violet eye trail, thorny bark armor & Verlet tail!
 */
export class WolfSkeletonPainter {
  public readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tailChain: VerletChain;
  private smoothCrouch = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 384;
    this.ctx = this.canvas.getContext('2d')!;
    this.tailChain = new VerletChain(6, 20, 152, 186, 0.85);
  }

  public draw(w: V4WolfEnemy, dt: number): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, 512, 384);

    if (!w.alive && w.dissolveTimer <= 0) return;

    const alpha = w.alive ? 1 : clamp(w.dissolveTimer, 0, 1);
    const groundY = 328;
    const isLunge = w.aiState === 'lunge';
    const isWindup = w.aiState === 'windup';
    const isStagger = w.aiState === 'stagger';
    const moving = Math.abs(w.vx) > 0.35 && w.y <= 0.08;

    const targetCrouch = isWindup ? 32 : isStagger ? -16 : 0;
    this.smoothCrouch = lerp(this.smoothCrouch, targetCrouch, clamp(dt * 14, 0, 1));

    const breath = Math.sin(w.animTime * 4.5) * 4;
    const walk = w.walkCycle;

    // Spine landmarks (facing RIGHT inside canvas; 3D mesh flips X when facing left)
    const hip: Vec2 = { x: 168, y: 194 + this.smoothCrouch * 0.7 + breath * 0.6 };
    const mid: Vec2 = { x: 244, y: 186 + this.smoothCrouch * 0.4 - (isStagger ? 16 : 0) };
    const shoulder: Vec2 = { x: 316, y: 180 + this.smoothCrouch + breath };
    const head: Vec2 = {
      x: 378 + (isLunge ? 16 : isWindup ? -10 : 0),
      y: 164 + this.smoothCrouch * 1.15 - (isLunge ? 14 : 0)
    };

    // Quadruped phase-shifted foot targets
    const calcFoot = (baseX: number, phaseOff: number): Vec2 => {
      if (isLunge) {
        return baseX > 240
          ? { x: baseX + 58, y: 248 }
          : { x: baseX - 48, y: 278 };
      }
      if (!moving) return { x: baseX, y: groundY };
      const ph = walk + phaseOff;
      const sx = Math.sin(ph) * 34;
      const sy = Math.max(0, Math.cos(ph)) * 28;
      return { x: baseX + sx, y: groundY - sy };
    };

    const backFarFoot = calcFoot(152, Math.PI);
    const backNearFoot = calcFoot(174, 0);
    const frontFarFoot = calcFoot(304, Math.PI * 0.5);
    const frontNearFoot = calcFoot(328, Math.PI * 1.5);

    const windX = -Math.abs(w.vx) * 2.2 - 18;
    this.tailChain.update(hip.x - 16, hip.y - 4, windX, Math.sin(w.animTime * 4) * 14, -8, dt);

    const furDark = w.isAlpha ? '#171123' : '#1b1628';
    const furMid = w.hitFlashTimer > 0 ? '#9e84b8' : w.isAlpha ? '#33244a' : '#2d253d';
    const bark = w.isAlpha ? '#523b4f' : '#4a383c';
    const eyeCol = w.isAlpha ? '#fb7185' : '#e879f9';

    ctx.save();
    ctx.globalAlpha = alpha;

    // Subtle dark aura glow
    const ag = ctx.createRadialGradient(260, 210, 20, 260, 210, 185);
    ag.addColorStop(0, w.isAlpha ? 'rgba(251,113,133,0.18)' : 'rgba(192,132,252,0.14)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.fillRect(0, 0, 512, 384);

    // Verlet thorny tail
    drawVerletRibbon(ctx, this.tailChain, 24, 6, furMid, bark, 1.5);

    // Far legs (darker ambient shadow)
    const bf = solveTwoBoneIK(hip.x - 6, hip.y + 10, backFarFoot.x, backFarFoot.y, 68, 68, 1);
    drawSoftLimb(ctx, hip.x - 6, hip.y + 10, bf.mid.x, bf.mid.y, 17, 11, furDark, '#0f0c18');
    drawSoftLimb(ctx, bf.mid.x, bf.mid.y, bf.end.x, bf.end.y, 11, 7.5, furDark, '#0f0c18');

    const ff = solveTwoBoneIK(shoulder.x - 6, shoulder.y + 12, frontFarFoot.x, frontFarFoot.y, 70, 70, -1);
    drawSoftLimb(ctx, shoulder.x - 6, shoulder.y + 12, ff.mid.x, ff.mid.y, 16, 10.5, furDark, '#0f0c18');
    drawSoftLimb(ctx, ff.mid.x, ff.mid.y, ff.end.x, ff.end.y, 10.5, 7.2, furDark, '#0f0c18');

    // Curving 3-segment muscular spine body with soft teal moonlight rim
    drawSoftLimb(ctx, hip.x, hip.y, mid.x, mid.y, 35, 32, furMid, furDark, 'rgba(120,210,220,0.34)');
    drawSoftLimb(ctx, mid.x, mid.y, shoulder.x, shoulder.y, 33, 44, furMid, furDark, 'rgba(120,210,220,0.38)');

    // Soft shoulder mane fluff blending neck & chest seamlessly
    ctx.fillStyle = furMid;
    ctx.beginPath();
    ctx.ellipse(shoulder.x + 8, shoulder.y + 8, 34, 42, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Flowing organic Curved Briar Thorns along spine
    ctx.strokeStyle = bark;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i += 1) {
      const tx = lerp(hip.x + 4, shoulder.x + 12, i / 3);
      const ty = lerp(hip.y - 26, shoulder.y - 34, i / 3);
      ctx.lineWidth = 8 - i * 0.8;
      ctx.beginPath();
      ctx.moveTo(tx, ty + 16);
      ctx.quadraticCurveTo(tx - 24, ty - 22 - (i === 3 ? 10 : 0), tx - 38, ty - 34 - (i % 2) * 14);
      ctx.stroke();
    }

    // Near legs (lit cleanly with teal moonlight rim)
    const bn = solveTwoBoneIK(hip.x + 4, hip.y + 12, backNearFoot.x, backNearFoot.y, 68, 68, 1);
    drawSoftLimb(ctx, hip.x + 4, hip.y + 12, bn.mid.x, bn.mid.y, 18, 11.5, furMid, furDark, 'rgba(115,205,215,0.28)');
    drawSoftLimb(ctx, bn.mid.x, bn.mid.y, bn.end.x, bn.end.y, 11.5, 8.0, bark, furDark);

    const fn = solveTwoBoneIK(shoulder.x + 6, shoulder.y + 12, frontNearFoot.x, frontNearFoot.y, 70, 70, -1);
    drawSoftLimb(ctx, shoulder.x + 6, shoulder.y + 12, fn.mid.x, fn.mid.y, 17, 11.5, furMid, furDark, 'rgba(115,205,215,0.32)');
    drawSoftLimb(ctx, fn.mid.x, fn.mid.y, fn.end.x, fn.end.y, 11.5, 7.8, bark, furDark);

    // Articulated Wolf Neck & Snarling Head
    drawSoftLimb(ctx, shoulder.x + 4, shoulder.y - 6, head.x - 14, head.y, 26, 20, furMid, furDark);
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(isLunge ? 0.14 : isWindup ? 0.24 : isStagger ? -0.26 : 0.04);

    // Curved Thorn Antlers (Alpha has dramatic grand antlers)
    ctx.strokeStyle = bark;
    ctx.lineWidth = w.isAlpha ? 9 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.quadraticCurveTo(-34, -52, -52, -62);
    ctx.moveTo(-6, -16);
    ctx.quadraticCurveTo(-18, -56, -8, -74);
    ctx.stroke();

    // Wolf Ears
    ctx.fillStyle = furMid;
    ctx.beginPath();
    ctx.moveTo(-22, -10);
    ctx.lineTo(-10, -40);
    ctx.lineTo(2, -12);
    ctx.closePath();
    ctx.fill();

    // Upper snout & skull
    ctx.fillStyle = furMid;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 28, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -12);
    ctx.lineTo(54, -2);
    ctx.lineTo(48, 12);
    ctx.lineTo(6, 12);
    ctx.closePath();
    ctx.fill();

    // Opening Snarling Jaw on windup / lunge
    const jawOpen = isLunge ? 0.42 : isWindup ? 0.28 : 0.04;
    ctx.save();
    ctx.translate(8, 12);
    ctx.rotate(jawOpen);
    ctx.fillStyle = furDark;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(38, 0);
    ctx.lineTo(30, 11);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    // Fangs
    if (jawOpen > 0.1) {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(28, 0);
      ctx.lineTo(32, -6);
      ctx.lineTo(36, 0);
      ctx.fill();
    }
    ctx.restore();

    // Fierce Glowing Eye + trail spark
    const eg = ctx.createRadialGradient(8, -4, 1, 8, -4, 22);
    eg.addColorStop(0, '#ffffff');
    eg.addColorStop(0.35, eyeCol);
    eg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(8, -4, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(9, -4, 6.5, 3.8, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }
}
