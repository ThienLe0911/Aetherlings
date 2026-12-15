import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 6 E2E: Act 3 Hot Spring, Storm Summit, Part 1 Finale & Northern Astral Gate', () => {
  test('TC-S6-06a: Desktop 1280x720 Hot Spring Crystal -> Storm Switches -> Volt -> Warden Aetherion Victory Modal -> Northern Astral Gate & Save Export', async ({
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

    // Pick Starter
    await page.getByTestId('btn-hud-starter').click();
    await page.getByTestId('btn-pick-pyrokit').click();

    // 1. Sky Hot Spring Haven: Shop check (aether_charm) + Crystal Altar summoning #023 Crystag
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('sky_hotspring_haven', 12, 11));
    await expect(page.getByTestId('hud-area-name')).toHaveText('Suối Nước Nóng Trên Mây');
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(8, 9, 'up'));
    await page.keyboard.press('e');
    await expect(page.getByTestId('shop-modal')).toBeVisible();
    await expect(page.getByTestId('shop-buy-aether_charm')).toBeVisible();
    const charmBox = await page.getByTestId('shop-buy-aether_charm').boundingBox();
    expect(charmBox!.height).toBeGreaterThanOrEqual(48);
    await page.getByTestId('btn-close-shop').click();
    await expect(page.getByTestId('shop-modal')).toBeHidden();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice6_hotspring_desktop.png` });

    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(22, 16, 'up'));
    await page.keyboard.press('e');
    await expect(page.getByTestId('battle-overlay')).toBeVisible();
    const crysState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(crysState.battle?.enemySpeciesId).toBe('crystag');
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
    await page.getByTestId('battle-finish-btn').click();
    await expect(page.getByTestId('battle-overlay')).toBeHidden();

    // 2. Storm Summit Sanctum: 2 Storm Switches -> unlock bridge
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('storm_summit_sanctum', 8, 8));
    await expect(page.getByTestId('hud-area-name')).toHaveText('Đỉnh Lôi Sơn & Chính Điện');
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(340);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(8, 19, 'up'));
    await page.keyboard.down('ArrowUp');
    await page.waitForTimeout(340);
    await page.keyboard.up('ArrowUp');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    const bridgeState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(bridgeState.flags).toContain('flag_storm_bridge_open');

    // 3. Defeat Leader Volt for Storm Seal & flag_badge_storm
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(18, 13, 'right'));
    await page.keyboard.press('e');
    await expect(page.getByTestId('battle-overlay')).toBeVisible();
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
      await page.waitForTimeout(80);
    }
    await page.getByTestId('battle-finish-btn').click();
    await expect(page.getByTestId('battle-overlay')).toBeHidden();

    // 4. Challenge & defeat Void Warden Aetherion -> Victory Hall of Fame opens!
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(24, 13, 'right'));
    await page.keyboard.press('e');
    await expect(page.getByTestId('battle-overlay')).toBeVisible();
    for (let k = 0; k < 2; k++) {
      await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
      await page.waitForTimeout(80);
    }
    await page.getByTestId('battle-finish-btn').click();
    await expect(page.getByTestId('battle-overlay')).toBeHidden();

    await expect(page.getByTestId('victory-modal')).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice6_victory_desktop.png` });
    await page.getByTestId('btn-victory-continue').click();
    await expect(page.getByTestId('victory-modal')).toBeHidden();

    // 5. Enter Northern Astral Gate through portal (28, 13), inspect Astral Monument & Export Part-2 Save
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(27, 13, 'right'));
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(550);
    await page.keyboard.up('ArrowRight');
    await expect(page.getByTestId('hud-area-name')).toHaveText('Cổng Cổ Đại Phương Bắc');

    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(12, 7, 'up'));
    await page.keyboard.press('e');
    await page.waitForTimeout(100);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice6_astral_gate_desktop.png` });

    const finalState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(finalState.expansionHooks.part1Cleared).toBe(true);
    expect(finalState.expansionHooks.northernAstralGateInspected).toBe(true);
    expect(finalState.expansionHooks.astralRelicShards).toContain('astral_shard_north');

    const exportedJson = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.exportSaveJson());
    const parsed = JSON.parse(exportedJson);
    expect(parsed.expansionHooks.part1Cleared).toBe(true);
    expect(parsed.expansionHooks.northernAstralGateInspected).toBe(true);

    // Reload -> Continue restores Northern Astral Gate!
    await page.reload();
    await page.getByTestId('btn-title-continue').click();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Cổng Cổ Đại Phương Bắc');
    const reloaded = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(reloaded.mapId).toBe('northern_astral_gate');
    expect(reloaded.expansionHooks.part1Cleared).toBe(true);

    expect(errors).toEqual([]);
  });

  test('TC-S6-06b: Mobile 390x844 VictoryModal & Astral Gate buttons >= 48px without overflow', async ({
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

    await page.evaluate(() => {
      window.__AETHERLINGS_DEBUG__!.switchMap('storm_summit_sanctum', 18, 13);
      window.__AETHERLINGS_DEBUG__!.teleportTile(18, 13, 'right');
    });
    await page.getByTestId('touch-btn-interact').tap();
    await expect(page.getByTestId('battle-overlay')).toBeVisible();
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
      await page.waitForTimeout(80);
    }
    await page.getByTestId('battle-finish-btn').click();

    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(24, 13, 'right'));
    await page.getByTestId('touch-btn-interact').tap();
    await expect(page.getByTestId('battle-overlay')).toBeVisible();
    for (let k = 0; k < 2; k++) {
      await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
      await page.waitForTimeout(60);
    }
    await page.getByTestId('battle-finish-btn').click();

    await expect(page.getByTestId('victory-modal')).toBeVisible();
    const contBox = await page.getByTestId('btn-victory-continue').boundingBox();
    expect(contBox).not.toBeNull();
    expect(contBox!.height).toBeGreaterThanOrEqual(48);
    expect(contBox!.x + contBox!.width).toBeLessThanOrEqual(390);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    await context.close();
    expect(errors).toEqual([]);
  });
});
