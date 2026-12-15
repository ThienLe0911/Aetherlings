import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 9 E2E: Living Sanctuary Garden, Waystone Teleport & Campfire Cooking', () => {
  test('TC-S9-05a: Desktop 1280x720 2-way teleport, plant/water in Sanctuary, Campfire Cooking & reload persistence', async ({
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
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 1200 });
    await page.waitForTimeout(350);

    // Pick starter so party & inventory are ready
    await page.getByTestId('btn-hud-starter').click();
    await page.getByTestId('btn-pick-aquafin').click();

    // Travel to Harbor Town (Safe Haven) and verify btn-hud-sanctuary >= 48px
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('harbor_town', 11, 9));
    await expect(page.getByTestId('hud-area-name')).toHaveText('Thị Trấn Cảng Biển');

    const sanctuaryHudBtn = page.getByTestId('btn-hud-sanctuary');
    await expect(sanctuaryHudBtn).toBeVisible();
    const hudBox = await sanctuaryHudBtn.boundingBox();
    expect(hudBox).not.toBeNull();
    expect(hudBox!.height).toBeGreaterThanOrEqual(48);

    // 1. Teleport to Sanctuary Garden via Waystone button
    await sanctuaryHudBtn.click();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Vườn Căn Cứ Tự Chăm');
    const afterTp = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(afterTp.mapId).toBe('sanctuary_garden');
    expect(afterTp.caretakerState.returnWaystone?.mapId).toBe('harbor_town');

    // 2. Stand in front of sanctuary_garden_board (12, 6) from (12, 7) facing up & press KeyE
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(12, 7, 'up'));
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('garden-modal')).toBeVisible();

    const plantBtn = page.getByTestId('btn-plant-0');
    const gardenCloseBtn = page.getByTestId('btn-garden-close');
    for (const btn of [plantBtn, gardenCloseBtn]) {
      const b = await btn.boundingBox();
      expect(b).not.toBeNull();
      expect(b!.height).toBeGreaterThanOrEqual(48);
    }

    await plantBtn.click();
    const waterBtn = page.getByTestId('btn-water-0');
    await expect(waterBtn).toBeVisible();
    await waterBtn.click();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice9_sanctuary_desktop.png` });
    await gardenCloseBtn.click();
    await expect(page.getByTestId('garden-modal')).toBeHidden();

    // 3. Give crops, walk to sanctuary_cooking_fire (17, 6) from (17, 7) facing up & cook meadow_berry_tart
    await page.evaluate(() => {
      const dbg = window.__AETHERLINGS_DEBUG__!;
      dbg.giveItem('meadow_berry', 4);
      dbg.giveItem('honey_berry', 2);
      dbg.teleportTile(17, 7, 'up');
    });
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('cooking-modal')).toBeVisible();

    const cookBtn = page.getByTestId('btn-cook-meadow_berry_tart');
    await expect(cookBtn).toBeVisible();
    const cookBox = await cookBtn.boundingBox();
    expect(cookBox).not.toBeNull();
    expect(cookBox!.height).toBeGreaterThanOrEqual(48);

    await cookBtn.click();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice9_cooking_desktop.png` });
    await page.getByTestId('btn-cooking-close').click();
    await expect(page.getByTestId('cooking-modal')).toBeHidden();

    const postCook = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(postCook.caretakerState.activeMealBuff?.buffType).toBe('bond_boost');
    expect(postCook.caretakerState.gardenPlots[0].seedId).toBe('meadow_berry_seed');

    // 4. Return to Harbor Town via btn-hud-sanctuary
    await page.getByTestId('btn-hud-sanctuary').click();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Thị Trấn Cảng Biển');
    const returned = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(returned.mapId).toBe('harbor_town');
    expect(returned.caretakerState.returnWaystone).toBeNull();

    // 5. Reload & verify persistence
    await page.reload();
    await page.getByTestId('btn-title-continue').click();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Thị Trấn Cảng Biển');
    const reloaded = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(reloaded.caretakerState.gardenPlots[0].seedId).toBe('meadow_berry_seed');
    expect(reloaded.caretakerState.activeMealBuff?.buffType).toBe('bond_boost');

    expect(errors).toEqual([]);
  });

  test('TC-S9-05b: Mobile 390x844 & 844x390 Sanctuary HUD, GardenModal & CookingModal >= 48px without horizontal overflow', async ({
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
    await page.waitForTimeout(450);

    // Verify no overflow on Portrait 390x844 with btn-hud-sanctuary visible
    const sanctuaryBtn = page.getByTestId('btn-hud-sanctuary');
    await expect(sanctuaryBtn).toBeVisible();
    const sBox = await sanctuaryBtn.boundingBox();
    expect(sBox).not.toBeNull();
    expect(sBox!.height).toBeGreaterThanOrEqual(48);

    const overflowPortrait = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowPortrait).toBe(false);

    // Tap to enter Sanctuary Garden & open GardenModal
    await sanctuaryBtn.tap();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Vườn Căn Cứ Tự Chăm');
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.openGardenModal(true));
    await expect(page.getByTestId('garden-modal')).toBeVisible();

    for (const id of ['btn-garden-close', 'btn-collect-basket', 'btn-plant-0']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(48);
    }

    await page.getByTestId('btn-garden-close').tap();
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.openCookingModal(true));
    await expect(page.getByTestId('cooking-modal')).toBeVisible();

    for (const id of ['btn-cooking-close', 'btn-cook-meadow_berry_tart']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(48);
    }
    await page.getByTestId('btn-cooking-close').tap();

    // Rotate to Landscape 844x390 and confirm zero horizontal overflow
    await page.setViewportSize({ width: 844, height: 390 });
    const overflowLandscape = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowLandscape).toBe(false);
    expect(errors).toEqual([]);

    await context.close();
  });
});
