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
    modelsReady: boolean;
  };
  teleport: (x: number, y?: number, facing?: 1 | -1) => void;
  switchForm: (f: 'moonlit' | 'fox' | 'knight') => boolean;
  setCameraWide: (wide: boolean) => void;
  setZoomLevel: (level: 0 | 1 | 2) => void;
  collectAllSeals: () => void;
  triggerAction: (kind: 'jump' | 'attack' | 'skill1' | 'dash') => void;
  setPaused: (paused: boolean) => void;
  step: (frames: number, moveX?: number, dt?: number, downPressed?: boolean) => void;
}

declare global {
  interface Window {
    __AETHERLINGS_V4_DEBUG__?: V4DebugApi;
  }
}

test.describe('Aetherlings V5.0 — Deep Chiaroscuro Forest & Feline Live2D Slice', () => {
  test('Desktop deep forest lighting, 4 tiers, 6-frame feline Live2D proof, forms & gate', async ({
    page
  }) => {
    test.setTimeout(100000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="v4-seals-hud"]');
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });
    await page.waitForTimeout(800);

    // 1. Default V5.0 Moody Chiaroscuro Deep Forest View (Z=34.0)
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_wide_exploration.png') });

    // 2. Tier 3 High Moonlit Canopy Crown (Z=48.0 panoramic!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setPaused(true);
      d.setZoomLevel(1);
      d.switchForm('moonlit');
      d.teleport(-34.0, 13.0, 1);
      d.step(35, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v5_high_canopy.png') });

    // 3. Tier 0 Sunken Root Hollow dynamically lit by fox spirit glow + Bounce Mushroom!
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setZoomLevel(2);
      d.teleport(9.5, -4.2, 1);
      d.step(35, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v5_sunken_hollow.png') });

    // 4. 6-Frame V6.5 2-Bone IK Proof Strip (Idle -> Cat Prowl -> Run Coil -> Run Stretch -> 3D Tail-Whip -> Canopy Bough)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setZoomLevel(2);
      d.switchForm('moonlit');
      d.teleport(-27.2, 0, 1);
      d.step(35, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m1_run_a.png') });

    // Slow feline lateral-sequence cat walk (prowl)
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(18, 0.35, 0.02));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m2_run_b.png') });

    // Elastic Run — Phase A (Gathered Coil)
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(16, 1, 0.02));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m3_jump.png') });

    // Elastic Run — Phase B (~half-cycle later: Stretched Flight!)
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(18, 1, 0.02));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m4_windup.png') });

    // 3D Tail-Whip swing with torso twist + luminous crescent ribbon!
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.teleport(-26.5, 0, 1);
      d.step(8, 0, 0.016);
      d.triggerAction('attack');
      d.step(14, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m5_swing_smear.png') });

    // Grounded 4-paw stance on elevated mossy canopy platform
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.teleport(-34.5, 2.2, 1);
      d.step(28, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m6_follow.png') });

    // 5. Form B (Frost Spirit Fox w/ azure scarf) & Form C (Verdant Emerald Leaf Fox)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setZoomLevel(2);
      d.switchForm('fox');
      d.teleport(-13.8, 0, 1);
      d.step(30, 0.35, 0.018);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_form_b_fox.png') });

    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.switchForm('knight');
      d.teleport(-34.5, 2.2, 1);
      d.step(26, 0.25, 0.018);
      d.triggerAction('skill1');
      d.step(14, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_form_c_knight.png') });

    // 6. Sealed Spirit Gate Awakening (3/3 seals!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setZoomLevel(1);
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
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });
    await page.waitForTimeout(500);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    const sizes = await page.evaluate(() => {
      return ['v4-touch-down', 'v4-touch-jump', 'v4-touch-dash', 'v4-touch-skill', 'v4-touch-attack'].map((id) => {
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
