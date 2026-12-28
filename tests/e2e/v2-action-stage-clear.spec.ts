import path from 'node:path';
import { expect, test } from '@playwright/test';

const ARTIFACT_DIR = '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

interface DebugState {
  mode: string;
  modal: string;
  stageId: string;
  form: string;
  hp: number;
  maxHp: number;
  x: number;
  z: number;
  phase: string;
  waveIndex: number;
  enemies: number;
  portalActive: boolean;
  essences: number;
  essencesEarned: number;
  webgl: boolean;
  boss: { id: string; hp: number; maxHp: number; phase: number; shield: number } | null;
}

interface DebugApi {
  getState: () => DebugState;
  switchForm: (form: 'moonlit' | 'fox' | 'knight') => boolean;
  startStage: (stageId: string) => void;
  clearWave: () => void;
  triggerBossPhase2: () => void;
  grantEssences: (amount: number) => void;
  enterPortal: () => void;
}

declare global {
  interface Window {
    __AETHERLINGS_V2_DEBUG__?: DebugApi;
  }
}

test.describe('Aetherlings V2 — Action Stage-Clear E2E', () => {
  test('Desktop full loop: Title, 3 Ori Forms A/B/C, combat, portal, bonfire, Boss Phase 2 & SaveDataV2 persistence', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="v2-title-overlay"]');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v2_title_desktop.png') });

    // Start game
    await page.click('[data-testid="btn-start-v2"]');
    await page.waitForSelector('[data-testid="v2-story-banner"]');
    await page.click('[data-testid="btn-story-close"]');
    await page.waitForTimeout(450);

    const s0 = await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.getState());
    expect(s0.stageId).toBe('1-1');
    expect(s0.form).toBe('moonlit');

    // Form A screenshot
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v2_form_a_moonlit.png') });

    // Trigger Attack, Skill 1, Dash
    await page.keyboard.press(' ');
    await page.waitForTimeout(160);
    await page.keyboard.press('e');
    await page.waitForTimeout(180);

    // Switch to Form B (Spirit Fox)
    await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.switchForm('fox'));
    await page.waitForTimeout(450);
    const sFox = await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.getState());
    expect(sFox.form).toBe('fox');
    await page.keyboard.press('e');
    await page.waitForTimeout(140);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v2_form_b_fox.png') });

    // Switch to Form C (Grove Wisp Knight)
    await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.switchForm('knight'));
    await page.waitForTimeout(450);
    const sKnight = await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.getState());
    expect(sKnight.form).toBe('knight');
    await page.keyboard.press('r');
    await page.waitForTimeout(160);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v2_form_c_knight.png') });

    // Clear all waves & enter portal
    await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.clearWave());
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.clearWave());
    await page.waitForTimeout(350);
    const sPortal = await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.getState());
    expect(sPortal.portalActive).toBe(true);

    await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.enterPortal());
    await page.waitForSelector('[data-testid="v2-result-clear"]');

    // Open Bonfire & purchase upgrade
    await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.grantEssences(120));
    await page.click('[data-testid="result-btn-bonfire"]');
    await page.waitForSelector('[data-testid="v2-bonfire-modal"]');
    await page.click('[data-testid="btn-upgrade-atkLevel"]');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v2_bonfire_desktop.png') });
    await page.click('[data-testid="btn-bonfire-close"]');

    // Start Boss Stage 1-3 (Hollow Stag-Lord) and trigger Phase 2
    await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.startStage('1-3'));
    await page.waitForTimeout(350);
    await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.triggerBossPhase2());
    await page.waitForTimeout(380);
    const sBoss = await page.evaluate(() => window.__AETHERLINGS_V2_DEBUG__!.getState());
    expect(sBoss.boss?.id).toBe('stag_lord');
    expect(sBoss.boss?.phase).toBe(2);
    expect(sBoss.boss?.shield).toBeGreaterThan(0);
    await expect(page.locator('[data-testid="v2-boss-bar"]')).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v2_boss_phase2_desktop.png') });

    // Reload and confirm SaveDataV2 persisted
    await page.reload();
    await page.waitForSelector('[data-testid="v2-title-overlay"]');
    await expect(page.locator('[data-testid="btn-new-game-v2"]')).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('Mobile portrait (390x844) & landscape (844x390): >= 48px touch targets & zero horizontal overflow', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    // Portrait
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="btn-start-v2"]');
    await page.click('[data-testid="btn-start-v2"]');
    await page.waitForSelector('[data-testid="v2-story-banner"]');
    await page.click('[data-testid="btn-story-close"]');
    await page.waitForTimeout(450);

    const portraitOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(portraitOverflow).toBeLessThanOrEqual(1);

    const touchSizes = await page.evaluate(() => {
      const ids = ['touch-attack', 'touch-dash', 'touch-skill1', 'touch-skill2', 'touch-heal', 'touch-form'];
      return ids.map((id) => {
        const el = document.querySelector(`[data-testid="${id}"]`);
        if (!el) return { id, w: 0, h: 0 };
        const r = el.getBoundingClientRect();
        return { id, w: r.width, h: r.height };
      });
    });
    for (const s of touchSizes) {
      expect(s.w, `${s.id} width`).toBeGreaterThanOrEqual(48);
      expect(s.h, `${s.id} height`).toBeGreaterThanOrEqual(48);
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v2_mobile_portrait.png') });

    // Landscape
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(400);
    const landscapeOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(landscapeOverflow).toBeLessThanOrEqual(1);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v2_mobile_landscape.png') });

    expect(errors).toEqual([]);
  });
});
