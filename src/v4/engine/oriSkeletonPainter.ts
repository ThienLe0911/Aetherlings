import type { V4ExplorationState, V4FormId } from '../domain/explorationTypes';
import {
  VerletChain,
  clamp,
  drawSoftLimb,
  drawVerletRibbon,
  easeInOutSine,
  easeOutCubic,
  lerp,
  solveTwoBoneIK,
  type Vec2
} from './ikMath';

interface BladeSample {
  hx: number;
  hy: number;
  tx: number;
  ty: number;
}

/**
 * Dynamic 512x512 Retina Skeletal Painter for ALL 3 Ori Forms (A/B/C).
 * Zero static cutout images — genuine 2-Bone IK limbs, Verlet tails/scarves/cloaks,
 * blinking expressive azure eyes, lagging drooping ears & continuous swept blade smear ribbons!
 */
export class OriSkeletonPainter {
  public readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private tailChain: VerletChain;
  private scarfTop: VerletChain;
  private scarfBot: VerletChain;
  private bladeHistory: BladeSample[] = [];
  private bladeHistoryOff: BladeSample[] = [];

  private earLag = 0;
  private earLagVel = 0;
  private blinkTimer = 2.6;
  private blinkProgress = 0;
  private smoothLean = 0;
  private smoothCrouch = 0;
  private smoothSquash = 1;
  private wispLocalX = -58;
  private wispLocalY = -125;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d')!;

    this.tailChain = new VerletChain(8, 17, 232, 316, 0.84);
    this.scarfTop = new VerletChain(9, 17, 240, 250, 0.85);
    this.scarfBot = new VerletChain(8, 15, 240, 258, 0.83);
  }

  public draw(state: V4ExplorationState, dt: number): void {
    const h = state.hero;
    const t = state.time;
    const form: V4FormId = h.form;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, 512, 512);

    // Coordinate origin: hero feet plant around y = 398, centered x = 256 (always drawn facing RIGHT; 3D quad mirrors X!)
    const footGroundY = 398;
    const speedRatio = clamp(Math.abs(h.vx) / 11.5, 0, 1.25);

    // Eye blinking (periodic smooth natural blink)
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += dt * 7.5;
      if (this.blinkProgress >= Math.PI) {
        this.blinkProgress = 0;
        this.blinkTimer = 2.4 + ((Math.sin(t * 17.3) + 1) * 1.1);
      }
    }
    const eyeOpen = this.blinkProgress > 0 ? Math.max(0.08, Math.cos(this.blinkProgress) * 0.5 + 0.5) : 1.0;

    // Target posture variables per HeroAction
    let targetLean = 0.08;
    let targetCrouch = 0;
    let targetSquash = 1.0;
    let bodyBobY = Math.sin(t * 3.1) * 4.5;
    let somersaultAngle = 0;

    // Arm & blade control angles (relative to shoulder, 0 = right, +PI/2 = down, -PI/2 = up)
    let frontHandTarget: Vec2 = { x: 298, y: 316 + Math.sin(t * 3.1) * 3 };
    let backHandTarget: Vec2 = { x: 214, y: 306 - Math.sin(t * 3.1) * 3 };
    let bladeAngle = 0.62 + Math.sin(t * 3.1) * 0.06;
    let offBladeAngle = Math.PI - 0.55;
    let isSwinging = false;
    let fierceEyes = false;

    // Foot IK targets
    let frontFoot: Vec2 = { x: 274, y: footGroundY };
    let backFoot: Vec2 = { x: 234, y: footGroundY };

    if (h.action === 'run') {
      targetLean = 0.34 * clamp(speedRatio, 0.5, 1.15);
      const rc = h.runCycle;
      bodyBobY = -Math.abs(Math.sin(rc)) * 18;
      const stride = 44 * clamp(speedRatio, 0.55, 1.15);
      const lift = 34 * clamp(speedRatio, 0.55, 1.15);

      const fPhase = Math.sin(rc);
      const bPhase = Math.sin(rc + Math.PI);
      frontFoot = {
        x: 256 + fPhase * stride,
        y: footGroundY - Math.max(0, Math.cos(rc)) * lift
      };
      backFoot = {
        x: 256 + bPhase * stride,
        y: footGroundY - Math.max(0, Math.cos(rc + Math.PI)) * lift
      };

      // Counter-swing arms smoothly with stride
      frontHandTarget = { x: 266 + bPhase * 28, y: 294 + bodyBobY - Math.abs(fPhase) * 6 };
      backHandTarget = { x: 248 + fPhase * 32, y: 294 + bodyBobY - Math.abs(bPhase) * 8 };
      bladeAngle = 0.72 + bPhase * 0.32;
    } else if (h.action === 'jump') {
      targetLean = 0.14;
      targetSquash = 1.09;
      bodyBobY = -10;
      frontFoot = { x: 280, y: 368 };
      backFoot = { x: 226, y: 382 };
      frontHandTarget = { x: 300, y: 276 };
      backHandTarget = { x: 210, y: 278 };
      bladeAngle = 0.45;
    } else if (h.action === 'double_jump') {
      targetLean = 0.4;
      somersaultAngle = h.doubleJumpSpin;
      bodyBobY = -12;
      frontFoot = { x: 274, y: 344 };
      backFoot = { x: 238, y: 348 };
      frontHandTarget = { x: 290, y: 280 };
      backHandTarget = { x: 222, y: 284 };
      bladeAngle = -0.35;
      fierceEyes = true;
    } else if (h.action === 'fall') {
      targetLean = -0.06;
      targetSquash = 1.05;
      bodyBobY = -4;
      frontFoot = { x: 270, y: 382 };
      backFoot = { x: 232, y: 368 };
      frontHandTarget = { x: 306, y: 262 };
      backHandTarget = { x: 204, y: 258 };
      bladeAngle = 0.85;
    } else if (h.action === 'land') {
      targetCrouch = 20;
      targetSquash = 0.84;
      frontFoot = { x: 284, y: footGroundY };
      backFoot = { x: 228, y: footGroundY };
      frontHandTarget = { x: 304, y: 326 };
      backHandTarget = { x: 208, y: 322 };
    } else if (h.action === 'dash') {
      targetLean = 0.62;
      targetSquash = 0.92;
      bodyBobY = -10;
      frontFoot = { x: 294, y: 364 };
      backFoot = { x: 196, y: 374 };
      frontHandTarget = { x: 314, y: 282 };
      backHandTarget = { x: 196, y: 286 };
      bladeAngle = 2.65; // Swept cleanly back during speed dash!
      fierceEyes = true;
      isSwinging = true;
    } else if (h.action === 'attack1' || h.action === 'attack2' || h.action === 'attack3' || h.action === 'skill1') {
      fierceEyes = true;
      const p = h.attackProgress;
      const isSkill = h.action === 'skill1';
      const isUpCut = h.action === 'attack2';
      const isHeavy = h.action === 'attack3';

      if (h.attackPhase === 'anticipation') {
        const k = easeInOutSine(clamp(p / 0.22, 0, 1));
        targetCrouch = lerp(0, isHeavy ? 22 : 12, k);
        targetLean = lerp(0.1, -0.34, k);
        const pullAng = isUpCut ? 2.15 : -2.35;
        bladeAngle = lerp(0.55, pullAng, k);
        frontHandTarget = { x: lerp(296, 206, k), y: lerp(300, isUpCut ? 338 : 232, k) };
        backHandTarget = { x: lerp(218, 286, k), y: lerp(304, 290, k) };
        frontFoot = { x: lerp(274, 286, k), y: footGroundY };
        backFoot = { x: lerp(234, 214, k), y: footGroundY };
      } else if (h.attackPhase === 'swing') {
        isSwinging = true;
        const swingStart = isHeavy ? 0.2 : 0.18;
        const swingEnd = isHeavy ? 0.58 : 0.56;
        const k = easeOutCubic(clamp((p - swingStart) / (swingEnd - swingStart), 0, 1));

        targetCrouch = lerp(12, isHeavy ? 18 : 6, k);
        targetLean = lerp(-0.3, isHeavy ? 0.58 : 0.45, k);
        frontFoot = { x: 294, y: footGroundY };
        backFoot = { x: 206, y: footGroundY };

        if (isSkill && form === 'moonlit') {
          somersaultAngle = k * Math.PI * 2;
          bladeAngle = k * Math.PI * 2.4 - 0.6;
          frontHandTarget = { x: 256 + Math.cos(bladeAngle) * 62, y: 274 + Math.sin(bladeAngle) * 62 };
        } else if (isSkill && form === 'knight') {
          // Twin dagger X Cross-Slash!
          const a1 = lerp(-2.2, 0.72, k);
          const a2 = lerp(-0.9, -2.6, k);
          bladeAngle = a1;
          offBladeAngle = a2;
          frontHandTarget = { x: 256 + Math.cos(a1) * 58, y: 278 + Math.sin(a1) * 58 };
          backHandTarget = { x: 256 + Math.cos(a2) * 58, y: 278 + Math.sin(a2) * 58 };
        } else if (isUpCut) {
          // Smooth sweeping upward reverse arc
          bladeAngle = lerp(2.15, -1.15, k);
          frontHandTarget = { x: 256 + Math.cos(lerp(2.2, -0.75, k)) * 58, y: 276 + Math.sin(lerp(2.2, -0.75, k)) * 58 };
          backHandTarget = { x: lerp(286, 200, k), y: lerp(290, 298, k) };
        } else {
          // Wide heroic downward-forward slash arc
          bladeAngle = lerp(-2.25, 0.68, k);
          frontHandTarget = { x: 256 + Math.cos(lerp(-2.0, 0.48, k)) * 62, y: 276 + Math.sin(lerp(-2.0, 0.48, k)) * 62 };
          backHandTarget = { x: lerp(288, 198, k), y: lerp(288, 304, k) };
        }
      } else {
        // Graceful follow-through easing cleanly back to combat stance
        const k = easeInOutSine(clamp((p - 0.56) / 0.44, 0, 1));
        targetLean = lerp(0.42, 0.08, k);
        targetCrouch = lerp(8, 0, k);
        const endAng = isUpCut ? -1.15 : 0.68;
        bladeAngle = lerp(endAng, 0.58, k);
        frontHandTarget = { x: lerp(312, 296, k), y: lerp(isUpCut ? 236 : 318, 310, k) };
        backHandTarget = { x: lerp(202, 218, k), y: lerp(304, 306, k) };
        frontFoot = { x: lerp(292, 274, k), y: footGroundY };
        backFoot = { x: lerp(208, 234, k), y: footGroundY };
      }
    }

    // Smooth secondary motion damping
    this.smoothLean = lerp(this.smoothLean, targetLean, clamp(dt * 15, 0, 1));
    this.smoothCrouch = lerp(this.smoothCrouch, targetCrouch, clamp(dt * 15, 0, 1));
    this.smoothSquash = lerp(this.smoothSquash, targetSquash, clamp(dt * 14, 0, 1));

    // Lagging ears spring physics
    const earTarget = -this.smoothLean * 0.55 - (h.vy * 0.015);
    this.earLagVel += (earTarget - this.earLag) * 140 * dt;
    this.earLagVel *= Math.exp(-9 * dt);
    this.earLag += this.earLagVel * dt;

    // Color Palette per Form
    const isKnight = form === 'knight';
    const isFox = form === 'fox';
    const furMain = isKnight ? '#d4f6f4' : '#f4fcff';
    const furShade = isKnight ? '#7dbbb6' : isFox ? '#8ecbe8' : '#96c9df';
    const rimLight = isKnight ? 'rgba(167,243,208,0.8)' : 'rgba(255,255,255,0.88)';
    const glowHex = isKnight ? '#34d399' : isFox ? '#38bdf8' : '#67e8f9';

    // Core spine coordinates
    const pelvis: Vec2 = { x: 256, y: 312 + bodyBobY + this.smoothCrouch };
    const torsoLen = 58;
    const chest: Vec2 = {
      x: pelvis.x + Math.sin(this.smoothLean) * torsoLen,
      y: pelvis.y - Math.cos(this.smoothLean) * torsoLen
    };
    const headPos: Vec2 = {
      x: chest.x + Math.sin(this.smoothLean * 0.85) * 38,
      y: chest.y - Math.cos(this.smoothLean * 0.85) * 38
    };

    // Update Verlet chains in canvas local space
    const windX = -Math.abs(h.vx) * 2.4 - 16 + Math.sin(t * 2.6) * 10;
    const windY = -h.vy * 0.75 + Math.cos(t * 3.2) * 8;
    this.tailChain.update(pelvis.x - 10, pelvis.y + 4, windX * 1.15, windY - 12, -16, dt);
    this.scarfTop.update(chest.x - 6, chest.y - 4, windX * 1.55, windY - 18, -8, dt);
    this.scarfBot.update(chest.x - 6, chest.y + 4, windX * 1.35, windY + 6, 12, dt);

    ctx.save();
    // Subtle ground glow reflection directly under Ori
    const auraG = ctx.createRadialGradient(256, 290, 12, 256, 290, 175);
    auraG.addColorStop(0, `${glowHex}2c`);
    auraG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = auraG;
    ctx.fillRect(0, 0, 512, 512);

    // Apply somersault / squash-stretch cleanly around torso
    ctx.translate(pelvis.x, pelvis.y - 24);
    ctx.rotate(somersaultAngle);
    ctx.scale(1 / Math.sqrt(this.smoothSquash), this.smoothSquash);
    ctx.translate(-pelvis.x, -(pelvis.y - 24));

    // ---- 1. VERLET TAIL (behind body) ----
    if (!isKnight) {
      const tGrad = ctx.createLinearGradient(
        this.tailChain.points[0].x,
        this.tailChain.points[0].y,
        this.tailChain.points[this.tailChain.points.length - 1].x,
        this.tailChain.points[this.tailChain.points.length - 1].y
      );
      tGrad.addColorStop(0, furMain);
      tGrad.addColorStop(0.65, furShade);
      tGrad.addColorStop(1, isFox ? '#e0f7ff' : '#ffffff');
      drawVerletRibbon(
        ctx,
        this.tailChain,
        isFox ? 34 : 18,
        isFox ? 10 : 6,
        tGrad,
        'rgba(255,255,255,0.45)',
        1.2
      );
    }

    // ---- 2. BACK ARM + (Knight Off-Dagger) ----
    const backArmIK = solveTwoBoneIK(chest.x - 10, chest.y + 8, backHandTarget.x, backHandTarget.y, 32, 30, -1);
    if (isKnight) {
      this.drawBlade(ctx, backArmIK.end.x, backArmIK.end.y, offBladeAngle, 68, 11, glowHex, false);
      this.recordBladeTrail(this.bladeHistoryOff, backArmIK.end.x, backArmIK.end.y, offBladeAngle, 68, isSwinging);
    }
    drawSoftLimb(ctx, chest.x - 10, chest.y + 8, backArmIK.mid.x, backArmIK.mid.y, 9, 7.5, furShade, '#568fa8');
    drawSoftLimb(ctx, backArmIK.mid.x, backArmIK.mid.y, backArmIK.end.x, backArmIK.end.y, 7.5, 6.2, furShade, '#568fa8');

    // ---- 3. BACK LEG (2-Bone IK) ----
    const backLegIK = solveTwoBoneIK(pelvis.x - 8, pelvis.y + 6, backFoot.x, backFoot.y, 44, 44, 1);
    drawSoftLimb(ctx, pelvis.x - 8, pelvis.y + 6, backLegIK.mid.x, backLegIK.mid.y, 13, 10, furShade, '#4f859e');
    drawSoftLimb(ctx, backLegIK.mid.x, backLegIK.mid.y, backLegIK.end.x, backLegIK.end.y, 10, 6.8, furShade, '#4f859e');

    // ---- 4. KNIGHT LEAF-CLOAK BACK PANEL ----
    if (isKnight) {
      this.drawKnightBackCloak(ctx, chest, pelvis, h.vx, t);
    }

    // ---- 5. SEAMLESS TORSO ----
    drawSoftLimb(ctx, pelvis.x, pelvis.y + 4, chest.x, chest.y, 21, 24, furMain, furShade, rimLight);

    // ---- 6. FRONT LEG (2-Bone IK) ----
    const frontLegIK = solveTwoBoneIK(pelvis.x + 6, pelvis.y + 8, frontFoot.x, frontFoot.y, 44, 44, 1);
    drawSoftLimb(ctx, pelvis.x + 6, pelvis.y + 8, frontLegIK.mid.x, frontLegIK.mid.y, 13.5, 10.5, furMain, furShade, rimLight);
    drawSoftLimb(ctx, frontLegIK.mid.x, frontLegIK.mid.y, frontLegIK.end.x, frontLegIK.end.y, 10.5, 7.0, furMain, furShade, rimLight);

    // ---- 7. KNIGHT RUNIC LEAF-CLOAK FRONT MANTLE ----
    if (isKnight) {
      this.drawKnightFrontCloak(ctx, chest, pelvis, h.vx, t);
    }

    // ---- 8. HEAD, EARS, ANTLERS & BLINKING EYES ----
    this.drawHead(ctx, headPos, form, this.smoothLean * 0.45, eyeOpen, fierceEyes, furMain, furShade, glowHex);

    // ---- 9. FOX ETHEREAL SCARF (billowing Verlet silk!) ----
    if (isFox) {
      const sGrad = ctx.createLinearGradient(chest.x, chest.y, chest.x - 140, chest.y);
      sGrad.addColorStop(0, 'rgba(224,247,255,0.96)');
      sGrad.addColorStop(0.55, 'rgba(125,211,252,0.82)');
      sGrad.addColorStop(1, 'rgba(56,189,248,0)');
      drawVerletRibbon(ctx, this.scarfTop, 16, 4, sGrad, 'rgba(255,255,255,0.45)', 1.0);
      drawVerletRibbon(ctx, this.scarfBot, 13, 3, sGrad);

      // Cozy wrapped scarf collar
      ctx.fillStyle = '#e0f7ff';
      ctx.beginPath();
      ctx.ellipse(chest.x + 2, chest.y - 4, 28, 12, this.smoothLean * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // ---- 10. FRONT ARM + CONTINUOUS SWEPT BLADE & SMEAR TRAIL ----
    const frontArmIK = solveTwoBoneIK(chest.x + 8, chest.y + 8, frontHandTarget.x, frontHandTarget.y, 33, 31, -1);
    const bladeLen = isKnight ? 88 : isFox ? 112 : 122;
    const isCurved = isFox;

    // Draw continuous historical smear ribbon fused directly to the moving blade!
    this.recordBladeTrail(this.bladeHistory, frontArmIK.end.x, frontArmIK.end.y, bladeAngle, bladeLen, isSwinging);
    this.drawSweptBladeTrail(ctx, this.bladeHistory, glowHex);
    if (isKnight) {
      this.drawSweptBladeTrail(ctx, this.bladeHistoryOff, '#34d399');
    }

    this.drawBlade(ctx, frontArmIK.end.x, frontArmIK.end.y, bladeAngle, bladeLen, isFox ? 15 : 13, glowHex, isCurved);
    drawSoftLimb(ctx, chest.x + 8, chest.y + 8, frontArmIK.mid.x, frontArmIK.mid.y, 9.5, 8.0, furMain, furShade, rimLight);
    drawSoftLimb(ctx, frontArmIK.mid.x, frontArmIK.mid.y, frontArmIK.end.x, frontArmIK.end.y, 8.0, 6.5, furMain, furShade, rimLight);

    // ---- 11. MOONLIT WISP COMPANION (orbiting softly) ----
    if (form === 'moonlit') {
      const tx = -68 + Math.cos(t * 2.1) * 18;
      const ty = -105 + Math.sin(t * 3.0) * 14;
      this.wispLocalX = lerp(this.wispLocalX, tx, clamp(dt * 5.0, 0, 1));
      this.wispLocalY = lerp(this.wispLocalY, ty, clamp(dt * 5.0, 0, 1));
      const wx = headPos.x + this.wispLocalX;
      const wy = headPos.y + this.wispLocalY * 0.55;
      const wg = ctx.createRadialGradient(wx, wy, 2, wx, wy, 30);
      wg.addColorStop(0, '#ffffff');
      wg.addColorStop(0.28, '#fde68a');
      wg.addColorStop(0.65, 'rgba(103,232,249,0.35)');
      wg.addColorStop(1, 'rgba(103,232,249,0)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(wx, wy, 30, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private recordBladeTrail(
    buf: BladeSample[],
    hx: number,
    hy: number,
    angle: number,
    len: number,
    active: boolean
  ): void {
    if (active) {
      buf.push({
        hx: hx + Math.cos(angle) * 12,
        hy: hy + Math.sin(angle) * 12,
        tx: hx + Math.cos(angle) * len,
        ty: hy + Math.sin(angle) * len
      });
      if (buf.length > 10) buf.shift();
    } else if (buf.length > 0) {
      buf.shift();
    }
  }

  private drawSweptBladeTrail(ctx: CanvasRenderingContext2D, buf: BladeSample[], glowHex: string): void {
    if (buf.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer smooth crescent smear ribbon (soft feather using gradient + curved path)
    const tipGrad = ctx.createLinearGradient(buf[0].tx, buf[0].ty, buf[buf.length - 1].tx, buf[buf.length - 1].ty);
    tipGrad.addColorStop(0, 'rgba(0,0,0,0)');
    tipGrad.addColorStop(0.55, `${glowHex}88`);
    tipGrad.addColorStop(1, '#ffffffea');

    ctx.fillStyle = tipGrad;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(buf[0].tx, buf[0].ty);
    for (let i = 1; i < buf.length; i += 1) {
      const p = buf[i - 1];
      const c = buf[i];
      ctx.quadraticCurveTo(p.tx, p.ty, (p.tx + c.tx) * 0.5, (p.ty + c.ty) * 0.5);
    }
    const last = buf[buf.length - 1];
    ctx.lineTo(last.tx, last.ty);
    ctx.lineTo(last.hx, last.hy);
    for (let i = buf.length - 2; i >= 0; i -= 1) {
      const p = buf[i + 1];
      const c = buf[i];
      ctx.quadraticCurveTo(p.hx, p.hy, (p.hx + c.hx) * 0.5, (p.hy + c.hy) * 0.5);
    }
    ctx.closePath();
    ctx.fill();

    // Silky luminous leading tip whip line
    ctx.strokeStyle = tipGrad;
    ctx.lineWidth = 7.5;
    ctx.globalAlpha = 0.94;
    ctx.beginPath();
    ctx.moveTo(buf[0].tx, buf[0].ty);
    for (let i = 1; i < buf.length; i += 1) {
      const p = buf[i - 1];
      const c = buf[i];
      ctx.quadraticCurveTo(p.tx, p.ty, (p.tx + c.tx) * 0.5, (p.ty + c.ty) * 0.5);
    }
    ctx.lineTo(last.tx, last.ty);
    ctx.stroke();
    ctx.restore();
  }

  private drawBlade(
    ctx: CanvasRenderingContext2D,
    hx: number,
    hy: number,
    angle: number,
    len: number,
    w: number,
    glowHex: string,
    curved: boolean
  ): void {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);

    const g = ctx.createRadialGradient(len * 0.5, 0, 2, len * 0.5, 0, len * 0.58);
    g.addColorStop(0, `${glowHex}77`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(len * 0.5, 0, len * 0.58, 0, Math.PI * 2);
    ctx.fill();

    // Hilt
    ctx.fillStyle = '#537388';
    ctx.beginPath();
    ctx.roundRect(-14, -4, 18, 8, 3);
    ctx.fill();
    ctx.fillStyle = '#e0faff';
    ctx.beginPath();
    ctx.ellipse(4, 0, 6, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Luminous Crystalline Blade
    const bGrad = ctx.createLinearGradient(0, 0, len, 0);
    bGrad.addColorStop(0, glowHex);
    bGrad.addColorStop(0.55, '#d8faff');
    bGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    if (curved) {
      ctx.moveTo(6, -w * 0.5);
      ctx.quadraticCurveTo(len * 0.55, -w * 1.35, len, -w * 0.15);
      ctx.quadraticCurveTo(len * 0.55, w * 0.58, 6, w * 0.45);
    } else {
      ctx.moveTo(6, -w * 0.52);
      ctx.lineTo(len * 0.78, -w * 0.34);
      ctx.lineTo(len, 0);
      ctx.lineTo(len * 0.78, w * 0.34);
      ctx.lineTo(6, w * 0.52);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawHead(
    ctx: CanvasRenderingContext2D,
    pos: Vec2,
    form: V4FormId,
    tilt: number,
    eyeOpen: number,
    fierce: boolean,
    furMain: string,
    furShade: string,
    glowHex: string
  ): void {
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(tilt);

    const earSwing = this.earLag;

    if (form === 'moonlit') {
      // Back & front sweeping Ori ears
      for (const [ex, ey, rot, sc] of [[-18, -14, -0.68 + earSwing, 0.9], [-2, -20, -0.35 + earSwing * 0.85, 1.0]]) {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(rot);
        ctx.scale(sc, sc);
        const eg = ctx.createLinearGradient(0, 0, -52, -24);
        eg.addColorStop(0, furMain);
        eg.addColorStop(1, '#c8f3ff');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-28, -28, -62, -10);
        ctx.quadraticCurveTo(-30, 8, 6, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Twin curved pale antlers
      ctx.strokeStyle = '#ecfdff';
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -22);
      ctx.quadraticCurveTo(-20, -52, -32, -68);
      ctx.moveTo(10, -24);
      ctx.quadraticCurveTo(22, -56, 36, -68);
      ctx.stroke();
    } else if (form === 'fox') {
      // Tall sharp cyan-tipped fox ears
      for (const [ex, rot] of [[-14, -0.32 + earSwing * 0.8], [10, 0.14 + earSwing * 0.6]]) {
        ctx.save();
        ctx.translate(ex, -20);
        ctx.rotate(rot);
        const fg = ctx.createLinearGradient(0, 0, 0, -58);
        fg.addColorStop(0, furMain);
        fg.addColorStop(0.65, '#9ee6ff');
        fg.addColorStop(1, '#38bdf8');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(-12, 8);
        ctx.lineTo(0, -58);
        ctx.lineTo(13, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Knight tall peeking glowing ears
      for (const [ex, rot] of [[-12, -0.24 + earSwing * 0.7], [14, 0.22 + earSwing * 0.6]]) {
        ctx.save();
        ctx.translate(ex, -26);
        ctx.rotate(rot);
        ctx.fillStyle = '#e8fbff';
        ctx.beginPath();
        ctx.moveTo(-9, 10);
        ctx.quadraticCurveTo(-4, -38, 4, -52);
        ctx.quadraticCurveTo(14, -30, 10, 10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Mossy Leaf Hood shell around head
      const hg = ctx.createLinearGradient(-34, -38, 34, 34);
      hg.addColorStop(0, '#5a8852');
      hg.addColorStop(0.55, '#345839');
      hg.addColorStop(1, '#1d3428');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 42, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Main soft painted head
    const headG = ctx.createRadialGradient(-4, -8, 6, 2, 2, 40);
    headG.addColorStop(0, '#ffffff');
    headG.addColorStop(0.68, furMain);
    headG.addColorStop(1, furShade);
    ctx.fillStyle = headG;
    ctx.beginPath();
    ctx.ellipse(form === 'knight' ? 4 : 2, 2, form === 'knight' ? 29 : 34, form === 'knight' ? 27 : 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Sleek fox muzzle pointing right
    if (form === 'fox') {
      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.moveTo(22, -4);
      ctx.quadraticCurveTo(46, 2, 40, 13);
      ctx.quadraticCurveTo(22, 16, 12, 10);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0c233a';
      ctx.beginPath();
      ctx.arc(38, 5, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expressive Blinking Ori Azure Eyes (deep midnight iris + glowing cyan pupil + twin starlights)
    const eh = Math.max(1.8, (fierce ? 9.5 : 12.2) * eyeOpen);
    for (const [ox, ew] of [[6, 8.6], [23, 7.2]]) {
      const eyeG = ctx.createRadialGradient(ox + 1, 2, 1, ox, 2, eh);
      eyeG.addColorStop(0, '#38bdf8');
      eyeG.addColorStop(0.55, '#0e4c78');
      eyeG.addColorStop(1, '#081b2e');
      ctx.fillStyle = eyeG;
      ctx.beginPath();
      ctx.ellipse(ox, 2, ew, eh, fierce ? -0.18 : 0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = glowHex;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(ox + 0.5, 4.5, ew * 0.55, eh * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1.0;

      if (eyeOpen > 0.45) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ox - 2.0, -1.6, 2.7, 0, Math.PI * 2);
        ctx.arc(ox + 2.4, 3.2, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawKnightBackCloak(ctx: CanvasRenderingContext2D, chest: Vec2, pelvis: Vec2, vx: number, t: number): void {
    const sway = -vx * 3.2 + Math.sin(t * 3.8) * 10;
    ctx.fillStyle = '#203c2c';
    ctx.beginPath();
    ctx.moveTo(chest.x - 18, chest.y - 6);
    ctx.quadraticCurveTo(pelvis.x - 52 + sway, pelvis.y + 30, pelvis.x - 64 + sway * 1.4, pelvis.y + 72);
    ctx.lineTo(pelvis.x + 12 + sway * 0.6, pelvis.y + 62);
    ctx.lineTo(chest.x + 16, chest.y + 6);
    ctx.closePath();
    ctx.fill();
  }

  private drawKnightFrontCloak(ctx: CanvasRenderingContext2D, chest: Vec2, pelvis: Vec2, vx: number, t: number): void {
    const sway = -vx * 1.8 + Math.sin(t * 3.8) * 6;
    const cg = ctx.createLinearGradient(chest.x, chest.y, pelvis.x, pelvis.y + 52);
    cg.addColorStop(0, '#5f8d54');
    cg.addColorStop(0.55, '#355c3c');
    cg.addColorStop(1, '#1e3828');
    ctx.fillStyle = cg;

    // Overlapping mossy leaf mantle fluttering gently with soft rounded leaves
    for (let i = -2; i <= 2; i += 1) {
      const lx = chest.x + i * 13 + sway * 0.22;
      const ly = chest.y + 10 + Math.abs(i) * 3;
      ctx.beginPath();
      ctx.ellipse(lx + sway * 0.18, ly + 18, 12, 24, -sway * 0.012 + i * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Glowing cyan ancient chest runes
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(chest.x + 4, chest.y + 12);
    ctx.lineTo(pelvis.x + 2 + sway * 0.15, pelvis.y + 24);
    ctx.moveTo(chest.x - 6, chest.y + 22);
    ctx.lineTo(chest.x + 4, chest.y + 30);
    ctx.lineTo(chest.x + 14, chest.y + 22);
    ctx.stroke();

    // Glowing brooch gem
    ctx.fillStyle = '#a7f3d0';
    ctx.beginPath();
    ctx.arc(chest.x + 4, chest.y + 6, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
