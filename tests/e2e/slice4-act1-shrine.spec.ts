import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 4 E2E: Act 1 Starter Ceremony, Multi-Map Portals, Floor Switch & Leader Sylva', () => {
  test('TC-S4-09: Desktop 1280x720 Starter -> Emerald Meadow -> Glowshroom Bridge Switch -> Sylvan Shrine Boss & Reload Persistence', async ({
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

    // 1. Open Starter Ceremony via HUD button & pick Aquafin (#003)
    await expect(page.getByTestId('btn-hud-starter')).toBeVisible();
    await page.getByTestId('btn-hud-starter').click();
    await expect(page.getByTestId('starter-modal')).toBeVisible();
    await page.getByTestId('btn-pick-aquafin').click();
    await expect(page.getByTestId('starter-modal')).toBeHidden();
    await expect(page.getByTestId('btn-hud-starter')).toBeHidden();

    // 2. Step into East Gate (39, 14) -> transitions smoothly to Emerald Meadow
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(38, 14, 'right'));
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(550);
    await page.keyboard.up('ArrowRight');
    await expect(page.getByTestId('hud-area-name')).toHaveText('Đồng Cỏ Gió Xanh');
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice4_meadow_desktop.png` });

    // 3. Switch to Glowshroom Woods & step onto floor switch (15, 7) to unlock bridge
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('glowshroom_woods', 15, 8));
    await expect(page.getByTestId('hud-area-name')).toHaveText('Rừng Nấm Phát Quang');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(420);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    const woodState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(woodState.flags).toContain('flag_glowwood_bridge_a_open');

    // 4. Enter Sylvan Shrine & challenge Leader Sylva at (17, 10)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('sylvan_shrine', 16, 10));
    await expect(page.getByTestId('hud-area-name')).toHaveText('Đền Thảo Mộc');
    await page.keyboard.press('e');
    await expect(page.getByTestId('battle-overlay')).toBeVisible();

    // Defeat all 3 of Sylva's team
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
      await page.waitForTimeout(100);
    }
    await expect(page.getByTestId('battle-finish-btn')).toBeVisible();
    await page.getByTestId('battle-finish-btn').click();
    await expect(page.getByTestId('battle-overlay')).toBeHidden();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice4_shrine_desktop.png` });

    const shrineState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(shrineState.flags).toContain('flag_badge_forest');
    expect(shrineState.inventory.sylvan_seal).toBe(1);
    expect(shrineState.defeatedTrainers).toContain('npc_leader_sylva');

    // 5. Reload browser -> Continue Journey restores right inside Sylvan Shrine with Sylvan Seal!
    await page.reload();
    await page.getByTestId('btn-title-continue').click();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Đền Thảo Mộc');
    const reloaded = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(reloaded.mapId).toBe('sylvan_shrine');
    expect(reloaded.inventory.sylvan_seal).toBe(1);

    expect(errors).toEqual([]);
  });

  test('TC-S4-10: Mobile 390x844 & 844x390 StarterModal buttons >= 48px without overflow', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByTestId('btn-start-journey').click();
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 900 });
    await page.waitForTimeout(450);

    await page.getByTestId('btn-hud-starter').click();
    await expect(page.getByTestId('starter-modal')).toBeVisible();
    const pickBox = await page.getByTestId('btn-pick-pyrokit').boundingBox();
    expect(pickBox).not.toBeNull();
    expect(pickBox!.height).toBeGreaterThanOrEqual(48);
    expect(pickBox!.x + pickBox!.width).toBeLessThanOrEqual(390);

    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(180);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
    await page.getByTestId('btn-pick-verdapaw').click();
    await expect(page.getByTestId('starter-modal')).toBeHidden();

    expect(errors).toEqual([]);
  });
});
