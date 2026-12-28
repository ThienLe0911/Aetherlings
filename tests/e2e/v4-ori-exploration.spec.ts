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
  setPaused: (paused: boolean) => void;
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

    // 2. 6-Frame V4.6 Proof Strip (pause live RAF so screenshots capture exact mid-frame poses!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setPaused(true);
      d.setCameraWide(false);
      d.switchForm('moonlit');
      d.teleport(-34.5, 0, 1);
      d.step(35, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m1_run_a.png') });

    // 4-legged gallop Stride A
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(28, 1, 0.02));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m2_run_b.png') });

    // 4-legged gallop Stride B (front & hind legs swapped!)
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(16, 1, 0.02));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m3_jump.png') });

    // Natural Airborne Double Jump (ZERO spin + expanding 3D air-kick ring!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.triggerAction('jump');
      d.step(12, 0.5, 0.02);
      d.triggerAction('jump');
      d.step(6, 0.4, 0.02);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m4_windup.png') });

    // 3-Segment Tail-Whip peak swing + glowing 3D crescent ribbon!
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.teleport(-33.5, 0, 1);
      d.step(20, 0, 0.016);
      d.triggerAction('attack');
      d.step(15, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m5_swing_smear.png') });

    // Standing flush on elevated mossy bough platform (p_start_l: x=-34.5, y=2.2) — zero floating gap!
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.teleport(-34.5, 2.2, 1);
      d.step(25, 0, 0.016);
    });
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

    // 4. Form B Fox (running 4-leg -> Tail-Whip!) & Form C Knight (mossy cloak + emerald vine tail-whip!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setCameraWide(false);
      d.switchForm('fox');
      d.teleport(-26, 0, 1);
      d.step(28, 1, 0.018);
      d.triggerAction('attack');
      d.step(14, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_form_b_fox.png') });

    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.switchForm('knight');
      d.teleport(-34.5, 2.2, 1);
      d.step(22, 0.2, 0.018);
      d.triggerAction('skill1');
      d.step(14, 0, 0.016);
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
