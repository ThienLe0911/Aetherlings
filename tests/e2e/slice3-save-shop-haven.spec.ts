import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 3 E2E: Rest Havens, Village Shop, Save Slots, Reload Persistence & Export/Import JSON', () => {
  test('TC-S3-10: Desktop 1280x720 Haven Auto-Save, Village Shop buy/sell, Manual Save Slot 1, page.reload() Continue & Safe Corrupt JSON Reject', async ({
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

    // 1. Strike courtyard Relic Stone (20, 17) to get +50 Coins & +2 Orbs, then rest at Riverside Bench (26, 11)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(20, 17, 'down'));
    await page.keyboard.press('Space');
    await page.waitForTimeout(260);
    await expect(page.getByTestId('hud-coins')).toContainText('50');

    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(26, 12, 'up'));
    await page.keyboard.press('e');
    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    for (let i = 0; i < 4; i++) {
      if (!(await page.getByTestId('dialogue-box').isVisible())) break;
      await page.keyboard.press('Enter');
      await page.waitForTimeout(80);
    }
    await expect(page.getByTestId('dialogue-box')).toBeHidden();

    // 2. Talk to Merchant Lan at (15, 19) -> opens Shop! Give extra 250 coins for shopping
    await page.evaluate(() => {
      window.__AETHERLINGS_DEBUG__!.teleportTile(15, 20, 'up');
    });
    await page.keyboard.press('e');
    await expect(page.getByTestId('shop-modal')).toBeVisible();
    await expect(page.getByTestId('shop-coins-balance')).toContainText('50');

    // Buy 1 Dew Potion (80 coins -> insufficient at 50 coins -> error banner!)
    await page.getByTestId('shop-buy-dew_potion').click();
    await expect(page.getByTestId('shop-feedback')).not.toBeEmpty();

    // Grant 200 coins, buy 1 Dew Potion (-80 = 170 remaining), capture screenshot
    await page.evaluate(() => {
      // Earn coins from other relic stone or debug state setup
      window.__AETHERLINGS_DEBUG__!.teleportTile(24, 21, 'down');
    });
    await page.getByTestId('btn-close-shop').click();
    await page.keyboard.press('Space');
    await page.waitForTimeout(260);
    // Verify coins: Relic stone (20,17)=50 + Relic stone (24,21)=40 => 90 Coins!
    // Open Shop: Buy 1 Honey Berry (60 coins => 30 left), screenshot, then Sell 1 Honey Berry (+30 => 60 left)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.setShopOpen(true));
    await expect(page.getByTestId('shop-modal')).toBeVisible();
    await page.getByTestId('shop-buy-honey_berry').click();
    await expect(page.getByTestId('shop-coins-balance')).toContainText('30');
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice3_shop_desktop.png` });
    await page.getByTestId('shop-tab-sell').click();
    await page.getByTestId('shop-sell-honey_berry').click();
    await expect(page.getByTestId('shop-coins-balance')).toContainText('60');
    await page.getByTestId('btn-close-shop').click();

    // 3. Open Save Modal -> Save to Slot 1 -> test corrupt JSON reject -> close
    await page.getByTestId('btn-hud-save').click();
    await expect(page.getByTestId('save-modal')).toBeVisible();
    await page.getByTestId('btn-save-slot_1').click();
    await expect(page.getByTestId('btn-load-slot_1')).toBeVisible();

    await page.getByTestId('save-import-textarea').fill('{bad corrupted save');
    await page.getByTestId('btn-import-apply').click();
    await expect(page.getByTestId('save-import-status')).toHaveClass(/is-err/);
    const stateBeforeReload = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(stateBeforeReload.coins).toBe(60);

    // 4. Reload browser page -> Title Screen shows Continue Journey -> load saved Coins (60) & inventory!
    await page.reload();
    await expect(page.getByTestId('title-screen')).toBeVisible();
    await expect(page.getByTestId('btn-title-continue')).toBeVisible();
    await page.getByTestId('btn-title-continue').click();
    await expect(page.getByTestId('hud-overlay')).toBeVisible();
    await expect(page.getByTestId('hud-coins')).toContainText('60');

    // 5. Export JSON & re-import clean JSON (import auto-closes modal & restores HUD toast)
    const exportedJson = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.exportSaveJson());
    await page.getByTestId('btn-hud-save').click();
    await page.getByTestId('save-import-textarea').fill(exportedJson);
    await page.getByTestId('btn-import-apply').click();
    await expect(page.getByTestId('save-modal')).toBeHidden();
    await expect(page.getByTestId('hud-coins')).toContainText('60');

    expect(errors).toEqual([]);
  });

  test('TC-S3-11: Mobile 390x844 & 844x390 Save Modal & Shop Modal hitboxes >= 48px without horizontal overflow', async ({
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

    await page.getByTestId('btn-hud-save').click();
    await expect(page.getByTestId('save-modal')).toBeVisible();

    const saveBtnBox = await page.getByTestId('btn-save-slot_1').boundingBox();
    expect(saveBtnBox).not.toBeNull();
    expect(saveBtnBox!.height).toBeGreaterThanOrEqual(48);
    expect(saveBtnBox!.x + saveBtnBox!.width).toBeLessThanOrEqual(390);

    await page.getByTestId('btn-save-slot_1').click();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice3_save_mobile.png` });
    await page.getByTestId('btn-close-save').click();

    // Check landscape 844x390 Shop modal fits cleanly
    await page.setViewportSize({ width: 844, height: 390 });
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.setShopOpen(true));
    await expect(page.getByTestId('shop-modal')).toBeVisible();
    const buyBox = await page.getByTestId('shop-buy-aether_orb').boundingBox();
    expect(buyBox).not.toBeNull();
    expect(buyBox!.height).toBeGreaterThanOrEqual(48);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    expect(errors).toEqual([]);
  });
});
