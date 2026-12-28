import path from 'node:path';
import { expect, test } from '@playwright/test';

const ARTIFACT_DIR = '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

interface V4DebugApi {
  getState: () => {
    x: number;
    y: number;
    form: string;
    zone: string;
    action: string;
    attackPhase: string;
    seals: number;
    gateState: string;
    brambleBroken: boolean;
    mysteryRevealed: boolean;
  };
  teleport: (x: number, y?: number, facing?: 1 | -1) => void;
  switchForm: (f: 'moonlit' | 'fox' | 'knight') => boolean;
  setCameraWide: (wide: boolean) => void;
  collectAllSeals: () => void;
  triggerAction: (kind: 'jump' | 'attack' | 'skill1' | 'dash') => void;
  step: (frames: number, moveX?: number, dt?: number) => void;
}

declare global {
  interface Window {
    __AETHERLINGS_V4_DEBUG__?: V4DebugApi;
  }
}

test.describe('Aetherlings V4 — Articulated IK & Ori Exploration Slice', () => {
  test('Desktop wide exploration, 6-frame IK motion proof, wolf combat, gate awakening & forms', async ({
    page
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="v4-seals-hud"]');
    await page.waitForTimeout(1200);

    // 1. Wide Exploration Vista (Moonlit Brook + high canopy + Spirit Seal beacon)
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_wide_exploration.png') });

    // 2. 6-Frame Continuous Motion Proof (Close-up showing genuine Spine painted limbs & glowing 3D blade ribbon!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setCameraWide(false);
      d.switchForm('moonlit');
      d.teleport(-34, 0, 1);
      d.step(30, 0, 0.016);
    });

    // Run Stride A
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(14, 1, 0.02));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m1_run_a.png') });

    // Run Stride B (legs visibly swapped!)
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(16, 1, 0.02));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m2_run_b.png') });

    // Mid-Air Tucked Jump
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.triggerAction('jump');
      d.step(14, 0.8, 0.02);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m3_jump.png') });

    // Combo Wind-Up (Anticipation)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.teleport(-33, 0, 1);
      d.step(14, 0, 0.016);
      d.triggerAction('attack');
      d.step(3, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m4_windup.png') });

    // Active Continuous Swept 3D Blade Ribbon (peak swing!)
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(9, 0, 0.016));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m5_swing_smear.png') });

    // Follow-Through Settle
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(10, 0, 0.016));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m6_follow.png') });

    // 3. Briar Hollow: 4-legged IK Shadow Briar Wolf + Bramble Wall
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setCameraWide(true);
      d.teleport(0.5, 0, 1);
      d.step(35, 0, 0.016);
      d.teleport(-12.5, 0, 1);
      d.step(25, 0.6, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_wolf_combat.png') });

    // 4. Form B Fox (billowing Live2D scarf + crescent blade) & Form C Knight (mossy cloak + dual daggers)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setCameraWide(false);
      d.switchForm('fox');
      d.teleport(-26, 0, 1);
      d.step(28, 1, 0.018);
      d.triggerAction('attack');
      d.step(11, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_form_b_fox.png') });

    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.switchForm('knight');
      d.teleport(-25, 0, 1);
      d.step(26, 0.6, 0.018);
      d.triggerAction('skill1');
      d.step(12, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_form_c_knight.png') });

    // 5. Sealed Spirit Gate Awakening (3/3 seals!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setCameraWide(true);
      d.switchForm('moonlit');
      d.collectAllSeals();
      d.teleport(28.4, 0, 1);
      d.step(35, 0, 0.02);
    });
    const gateSt = await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.getState());
    expect(gateSt.seals).toBe(3);
    expect(gateSt.gateState === 'opening' || gateSt.gateState === 'open').toBe(true);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_gate_awakening.png') });

    expect(errors).toEqual([]);
  });

  test('Mobile landscape (844x390): >= 48px touch controls & zero overflow', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="v4-mobile"]');
    await page.waitForTimeout(900);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    const sizes = await page.evaluate(() => {
      return ['v4-touch-jump', 'v4-touch-dash', 'v4-touch-skill', 'v4-touch-attack'].map((id) => {
        const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
        return { id, w: r.width, h: r.height };
      });
    });
    for (const s of sizes) {
      expect(s.w, s.id).toBeGreaterThanOrEqual(48);
      expect(s.h, s.id).toBeGreaterThanOrEqual(48);
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_mobile_landscape.png') });
    expect(errors).toEqual([]);
  });
});
