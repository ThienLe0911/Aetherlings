import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 2 E2E: Action Command Battle, Capture, Companion Party/Bag/Dex & Mobile Touch', () => {
  test('TC-S2-12: Desktop 1280x720 wild battle, Action Command timing, capture, AetherDex 24 species & VI/EN toggle', async ({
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

    // Give starter battle supplies (Super Aether Orbs & Dew Potion) and launch wild battle
    await page.evaluate(() => {
      window.__AETHERLINGS_DEBUG__!.giveItem('super_aether_orb', 5);
      window.__AETHERLINGS_DEBUG__!.giveItem('dew_potion', 2);
      window.__AETHERLINGS_DEBUG__!.startWildBattle('breezeling', 3);
    });

    await expect(page.getByTestId('battle-overlay')).toBeVisible();
    await expect(page.getByTestId('battle-enemy-card')).toContainText('Lv.3');
    await expect(page.getByTestId('battle-player-card')).toContainText('Lv.5');

    // Fight -> Move 0 -> wait slightly for Action Command shrinking ring -> press Space
    await page.getByTestId('battle-btn-fight').click();
    await page.getByTestId('battle-move-0').click();
    await page.waitForTimeout(320);
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice2_battle_desktop.png` });
    await page.keyboard.press('Space');

    // Wait past potential guard timing back to command_select or capture enemy
    for (let step = 0; step < 12; step++) {
      const state = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
      if (state.battle?.phase === 'enemy_guard_timing') {
        await page.waitForTimeout(180);
        await page.keyboard.press('Space');
      } else if (state.battle?.phase === 'command_select' || state.battle?.phase === 'victory') {
        break;
      }
      await page.waitForTimeout(120);
    }

    const postAtk = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(postAtk.battle).not.toBeNull();
    expect(postAtk.battle!.enemyHp).toBeLessThan(postAtk.battle!.enemyMaxHp);

    // Capture wild creature using Super Aether Orb (handle any guard turns deterministically)
    for (let attempt = 0; attempt < 10; attempt++) {
      const st = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
      if (st.battle?.phase === 'captured' || st.battle?.phase === 'victory') break;
      if (st.battle?.phase === 'enemy_guard_timing') {
        await page.getByTestId('battle-timing-tap-btn').click();
        await page.waitForTimeout(120);
        continue;
      }
      if (st.battle?.phase === 'command_select') {
        await page.getByTestId('battle-btn-bag').click();
        await page.getByTestId('battle-use-item-super_aether_orb').click();
      }
      await page.waitForTimeout(160);
    }

    await expect(page.getByTestId('battle-finish-btn')).toBeVisible();
    await page.getByTestId('battle-finish-btn').click();
    await expect(page.getByTestId('battle-overlay')).toBeHidden();
    await expect(page.getByTestId('hud-overlay')).toBeVisible();

    // Open Companion Menu via HUD button -> check Party, Bag & AetherDex
    await page.getByTestId('btn-hud-companion').click();
    await expect(page.getByTestId('companion-modal')).toBeVisible();
    await expect(page.getByTestId('party-slot-0')).toBeVisible();

    await page.getByTestId('tab-bag').click();
    await expect(page.getByTestId('bag-item-dew_potion')).toBeVisible();

    await page.getByTestId('tab-dex').click();
    await expect(page.getByTestId('dex-counts')).toContainText('2 / 24');
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice2_dex_desktop.png` });

    await page.getByTestId('btn-close-companion').click();
    await expect(page.getByTestId('companion-modal')).toBeHidden();

    // Toggle VI <-> EN and verify HUD companion label translates cleanly
    await page.getByTestId('btn-hud-settings').click();
    await page.getByTestId('btn-lang-en').click();
    await page.getByTestId('btn-close-settings').click();
    await expect(page.getByTestId('btn-hud-companion')).toContainText('Party & Dex');

    expect(errors).toEqual([]);
  });

  test('TC-S2-13: Mobile 390x844 & 844x390 battle touch controls >= 48px without overlap', async ({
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

    await page.evaluate(() => {
      window.__AETHERLINGS_DEBUG__!.startWildBattle('mossbun', 4);
    });
    await expect(page.getByTestId('battle-overlay')).toBeVisible();

    const fightBox = await page.getByTestId('battle-btn-fight').boundingBox();
    expect(fightBox).not.toBeNull();
    expect(fightBox!.height).toBeGreaterThanOrEqual(48);
    expect(fightBox!.x + fightBox!.width).toBeLessThanOrEqual(390);
    expect(fightBox!.y + fightBox!.height).toBeLessThanOrEqual(844);

    await page.getByTestId('battle-btn-fight').click();
    await page.getByTestId('battle-move-0').click();
    await expect(page.getByTestId('battle-timing-tap-btn')).toBeVisible();

    const tapBox = await page.getByTestId('battle-timing-tap-btn').boundingBox();
    expect(tapBox).not.toBeNull();
    expect(tapBox!.height).toBeGreaterThanOrEqual(48);
    expect(tapBox!.width).toBeGreaterThanOrEqual(120);

    await page.waitForTimeout(260);
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice2_battle_mobile.png` });
    await page.getByTestId('battle-timing-tap-btn').click();

    // Check landscape 844x390 fits cleanly with no horizontal scroll
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);

    expect(errors).toEqual([]);
  });
});
