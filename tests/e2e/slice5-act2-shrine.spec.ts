import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 5 E2E: Act 2 Harbor Town, Tea House Quest, 3-Pillar Puzzle & Leader Marina', () => {
  test('TC-S5-06a: Desktop 1280x720 Sylvan Portal -> Harbor Town -> Tea House -> 3 Tidal Pillars -> Marina Boss & Reload Persistence', async ({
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

    // 1. Choose Starter, then warp to Sylvan Shrine, defeat Sylva & cross East Portal into Harbor Town
    await page.getByTestId('btn-hud-starter').click();
    await page.getByTestId('btn-pick-aquafin').click();
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('sylvan_shrine', 16, 10));
    await page.keyboard.press('e');
    await expect(page.getByTestId('battle-overlay')).toBeVisible();
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
      await page.waitForTimeout(80);
    }
    await page.getByTestId('battle-finish-btn').click();
    await expect(page.getByTestId('battle-overlay')).toBeHidden();

    // Cross East Portal (24, 10) -> transitions smoothly to Harbor Town
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(23, 10, 'right'));
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(550);
    await page.keyboard.up('ArrowRight');
    await expect(page.getByTestId('hud-area-name')).toHaveText('Thị Trấn Cảng Biển');

    // 2. Complete Tea House Side Quest (Fisher Tam -> Tea Master Mai) & capture Golden Dusk Harbor screenshot
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(10, 17, 'up'));
    await page.keyboard.press('e');
    await page.waitForTimeout(120);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(16, 9, 'up'));
    await page.keyboard.press('e');
    await page.waitForTimeout(120);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    const harborState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(harborState.flags).toContain('flag_sq_harbor_tea_done');
    expect(harborState.inventory.exp_share_ring).toBeGreaterThanOrEqual(1);
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice5_harbor_desktop.png` });

    // 3. Enter Tidal Grotto Shrine -> step on all 3 Tidal Pillars in order -> unlock Central Bridge!
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('tidal_grotto_shrine', 6, 7));
    await expect(page.getByTestId('hud-area-name')).toHaveText('Hang Đền Thủy Triều');

    // Pillar West (6, 6)
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(350);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    // Pillar South (6, 18)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(6, 19, 'up'));
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(350);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    // Pillar North (10, 5) -> unlocks Central Bridge!
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(10, 6, 'up'));
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(350);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    const puzzleState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(puzzleState.flags).toContain('flag_tidal_bridge_open');

    // Walk across newly opened Central Bridge (x=12 -> x=16 at y=11) into East Sanctum & screenshot
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(12, 11, 'right'));
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(900);
    await page.keyboard.up('ArrowRight');
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice5_tidal_shrine_desktop.png` });

    // 4. Challenge Leader Marina at (22, 12) from (21, 12) facing right
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(21, 12, 'right'));
    await page.keyboard.press('e');
    await expect(page.getByTestId('battle-overlay')).toBeVisible();
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
      await page.waitForTimeout(90);
    }
    await page.getByTestId('battle-finish-btn').click();
    await expect(page.getByTestId('battle-overlay')).toBeHidden();

    const postBoss = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(postBoss.flags).toContain('flag_badge_tidal');
    expect(postBoss.inventory.tidal_seal).toBe(1);
    expect(postBoss.defeatedTrainers).toContain('npc_leader_marina');

    // 5. Reload -> Continue restores Tidal Grotto Shrine with tidal_seal & unlocked bridge intact
    await page.reload();
    await page.getByTestId('btn-title-continue').click();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Hang Đền Thủy Triều');
    const reloaded = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(reloaded.mapId).toBe('tidal_grotto_shrine');
    expect(reloaded.inventory.tidal_seal).toBe(1);
    expect(reloaded.flags).toContain('flag_tidal_bridge_open');

    expect(errors).toEqual([]);
  });

  test('TC-S5-06b: Mobile 390x844 Harbor Town & Cliffside Coast layout + >= 48px touch controls', async ({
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
    await page.waitForTimeout(450);

    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('harbor_town', 12, 11));
    await expect(page.getByTestId('hud-area-name')).toHaveText('Thị Trấn Cảng Biển');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    const btnInteract = await page.getByTestId('touch-btn-interact').boundingBox();
    expect(btnInteract).not.toBeNull();
    expect(btnInteract!.width).toBeGreaterThanOrEqual(48);
    expect(btnInteract!.height).toBeGreaterThanOrEqual(48);

    await context.close();
    expect(errors).toEqual([]);
  });
});
