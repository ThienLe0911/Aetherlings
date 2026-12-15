import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 7 E2E: Elemental Field Skills & Visible Roaming Creatures', () => {
  test('TC-S7-05a: Desktop 1280x720 Pyrokit burns Thorn Bush via F key, Roaming visible & persists across reload', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');

    await page.getByTestId('btn-start-journey').click();
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 900 });
    await page.waitForTimeout(450);

    // Choose Fire starter pyrokit
    await page.getByTestId('btn-hud-starter').click();
    await page.getByTestId('btn-pick-pyrokit').click();

    // Travel to Emerald Meadow -> verify roaming creatures exist
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('emerald_meadow', 18, 5));
    await expect(page.getByTestId('hud-area-name')).toHaveText('Đồng Cỏ Gió Xanh');
    const preState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(preState.roamingCount).toBeGreaterThanOrEqual(3);

    // Stand facing thorn bush (18, 4) from (18, 5) facing up -> press KeyF
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(18, 5, 'up'));
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice7_roaming_fieldskill_desktop.png` });
    await page.keyboard.press('KeyF');
    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    const clearedState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(clearedState.openedBlocks).toContain('meadow_thorn_bush');
    expect(clearedState.flags).toContain('flag_obstacle_meadow_thorn');

    // Reload -> Continue preserves cleared obstacle
    await page.reload();
    await page.getByTestId('btn-title-continue').click();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Đồng Cỏ Gió Xanh');
    const reloaded = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(reloaded.openedBlocks).toContain('meadow_thorn_bush');

    expect(errors).toEqual([]);
  });

  test('TC-S7-05b: Mobile 390x844 touch-btn-skill >= 48px without overflow & activates Field Skill', async ({
    browser
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.getByTestId('btn-start-journey').tap();
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 1200 });
    await page.waitForTimeout(700);

    const skillBtn = page.getByTestId('touch-btn-skill');
    await expect(skillBtn).toBeVisible();
    const box = await skillBtn.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeGreaterThanOrEqual(48);
    expect(box!.height).toBeGreaterThanOrEqual(48);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    await page.evaluate(() => {
      window.__AETHERLINGS_DEBUG__!.switchMap('emerald_meadow', 18, 5);
      window.__AETHERLINGS_DEBUG__!.teleportTile(18, 5, 'up');
    });
    await skillBtn.tap();
    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    const after = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(after.openedBlocks).toContain('meadow_thorn_bush');

    await context.close();
    expect(errors).toEqual([]);
  });
});
