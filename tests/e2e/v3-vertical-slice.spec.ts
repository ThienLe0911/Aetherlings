import path from 'node:path';
import { expect, test } from '@playwright/test';

const ARTIFACT_DIR = '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

interface V3DebugApi {
  getState: () => {
    x: number;
    y: number;
    form: string;
    action: string;
    attackPhase: string;
    attackProgress: number;
    comboCount: number;
    wideMode: boolean;
  };
  switchForm: (f: 'moonlit' | 'fox' | 'knight') => boolean;
  setCameraWide: (wide: boolean) => void;
  positionNearEnemy: (offset?: number) => void;
  triggerAttack: (kind?: 'combo' | 'skill1') => boolean;
  stepFrames: (count: number, dt?: number) => void;
}

declare global {
  interface Window {
    __AETHERLINGS_V3_DEBUG__?: V3DebugApi;
  }
}

test.describe('Aetherlings V3 — Wide Panoramic Ori Vertical Slice', () => {
  test('Desktop wide vista, 3 Ori Forms attack smears, 4-frame attack sequence strip', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="v3-btn-cam"]');
    await page.waitForTimeout(1200); // Allow all painted PNGs to load cleanly

    // 1. Wide Panoramic Vista
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v3_wide_vista_desktop.png') });

    // 2. Closer 4-frame attack sequence strip (Form A Moonlit Spirit)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V3_DEBUG__!;
      d.setCameraWide(false);
      d.switchForm('moonlit');
      d.positionNearEnemy(-2.9);
      d.stepFrames(22, 0.016); // let camera settle close & form flash fade
    });
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V3_DEBUG__!;
      d.positionNearEnemy(-2.9);
      d.triggerAttack('combo');
      d.stepFrames(2, 0.016); // anticipation
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v3_seq_1_anticipation.png') });

    await page.evaluate(() => window.__AETHERLINGS_V3_DEBUG__!.stepFrames(5, 0.016)); // active swing smear
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v3_seq_2_swing.png') });

    await page.evaluate(() => window.__AETHERLINGS_V3_DEBUG__!.stepFrames(5, 0.016)); // impact peak
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v3_seq_3_impact.png') });

    await page.evaluate(() => window.__AETHERLINGS_V3_DEBUG__!.stepFrames(7, 0.016)); // follow-through
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v3_seq_4_follow.png') });

    // 3. Signature Skill 1 frames for ALL 3 Forms A/B/C
    // Form A: Acrobatic 360 Spin Slash
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V3_DEBUG__!;
      d.positionNearEnemy(-2.6);
      d.switchForm('moonlit');
      d.stepFrames(22, 0.016);
      d.triggerAttack('skill1');
      d.stepFrames(8, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v3_slash_form_a.png') });

    // Form B: Dashing Crescent Lunge (with flowing scarf & wave projectile!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V3_DEBUG__!;
      d.positionNearEnemy(-3.8);
      d.switchForm('fox');
      d.stepFrames(24, 0.016);
      d.triggerAttack('skill1');
      d.stepFrames(8, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v3_slash_form_b.png') });

    // Form C: Twin-Dagger Cross-Slash X
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V3_DEBUG__!;
      d.positionNearEnemy(-2.8);
      d.switchForm('knight');
      d.stepFrames(24, 0.016);
      d.triggerAttack('skill1');
      d.stepFrames(8, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v3_slash_form_c.png') });

    expect(errors).toEqual([]);
  });

  test('Mobile landscape (844x390): zero overflow & >= 48px touch controls', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="v3-mobile-pad"]');
    await page.waitForTimeout(900);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    const sizes = await page.evaluate(() => {
      return ['v3-touch-jump', 'v3-touch-dash', 'v3-touch-skill', 'v3-touch-attack'].map((id) => {
        const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
        return { id, w: r.width, h: r.height };
      });
    });
    for (const s of sizes) {
      expect(s.w, s.id).toBeGreaterThanOrEqual(48);
      expect(s.h, s.id).toBeGreaterThanOrEqual(48);
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v3_mobile_landscape.png') });
    expect(errors).toEqual([]);
  });
});
