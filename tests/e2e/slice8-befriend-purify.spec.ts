import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 8 E2E: Befriending Observation Modal & Corrupted Purify', () => {
  test('TC-S8-05a: Desktop 1280x720 gentle creature observe & feed recruits, corrupted battle purify & persists', async ({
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

    // Pick grass starter so partyCount starts at 1
    await page.getByTestId('btn-hud-starter').click();
    await page.getByTestId('btn-pick-verdapaw').click();

    // Give treats & travel to Emerald Meadow which spawns gentle roaming creatures
    await page.evaluate(() => {
      const dbg = window.__AETHERLINGS_DEBUG__!;
      dbg.giveItem('star_biscuit', 5);
      dbg.giveItem('honey_berry', 5);
      dbg.switchMap('emerald_meadow', 10, 10);
    });
    await expect(page.getByTestId('hud-area-name')).toHaveText('Đồng Cỏ Gió Xanh');

    // Locate a gentle roaming creature and stand right next to it
    const gentleCreature = await page.evaluate(() => {
      const list = window.__AETHERLINGS_DEBUG__!.getState().roamingList;
      return list.find((r) => r.temperament === 'gentle') ?? null;
    });
    expect(gentleCreature).not.toBeNull();

    await page.evaluate((pos) => {
      window.__AETHERLINGS_DEBUG__!.teleportPx(pos.x, pos.y, 'down');
    }, { x: gentleCreature!.x, y: gentleCreature!.y });
    await page.keyboard.press('KeyE');

    const modal = page.getByTestId('befriend-modal');
    await expect(modal).toBeVisible();

    const observeBtn = page.getByTestId('btn-observe-creature');
    const starBtn = page.getByTestId('btn-feed-star_biscuit');
    const closeBtn = page.getByTestId('btn-befriend-close');
    for (const btn of [observeBtn, starBtn, closeBtn]) {
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(48);
    }

    await observeBtn.click();
    await expect(observeBtn).toBeDisabled();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice8_befriend_desktop.png` });

    // Feed until befriended & recruited (modal auto-closes on recruitment)
    for (let i = 0; i < 6; i++) {
      if (!(await modal.isVisible())) break;
      await starBtn.click();
      await page.waitForTimeout(100);
    }
    await expect(modal).toBeHidden();

    const afterBefriend = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(afterBefriend.roster.partyCount).toBe(2);
    expect(afterBefriend.caretakerState.observedSpecies).toContain(gentleCreature!.speciesId);

    // Start a corrupted battle and verify Purify flow
    await page.evaluate(() => {
      window.__AETHERLINGS_DEBUG__!.startWildBattle('sparkmite', 3, true);
    });
    await expect(page.getByTestId('battle-overlay')).toBeVisible();

    const purifyBtn = page.getByTestId('battle-btn-purify');
    await expect(purifyBtn).toBeVisible();
    const purifyBox = await purifyBtn.boundingBox();
    expect(purifyBox).not.toBeNull();
    expect(purifyBox!.height).toBeGreaterThanOrEqual(48);

    // Run purify cycles until enemy is purified (<= 4 rounds)
    for (let round = 0; round < 5; round++) {
      const state = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
      if (!state.battle || state.battle.phase === 'purified') break;

      if (state.battle.phase === 'command_select') {
        await page.getByTestId('battle-btn-purify').click();
      }
      // Wait for sweet spot (~0.75-0.85 progress) and tap
      await page.waitForFunction(() => {
        const b = window.__AETHERLINGS_DEBUG__?.getState().battle;
        return !b || b.phase !== 'attack_timing' || b.timingProgress01 >= 0.72;
      });
      if (await page.getByTestId('battle-timing-tap-btn').isVisible()) {
        await page.getByTestId('battle-timing-tap-btn').click();
      }

      const afterTap = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState().battle);
      if (afterTap && afterTap.phase === 'enemy_guard_timing') {
        await page.waitForFunction(() => {
          const b = window.__AETHERLINGS_DEBUG__?.getState().battle;
          return !b || b.phase !== 'enemy_guard_timing' || b.timingProgress01 >= 0.72;
        });
        if (await page.getByTestId('battle-timing-tap-btn').isVisible()) {
          await page.getByTestId('battle-timing-tap-btn').click();
        }
      }
    }

    await expect(page.getByTestId('battle-finish-btn')).toBeVisible({ timeout: 3000 });
    const purifiedState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(purifiedState.battle?.phase).toBe('purified');
    expect(purifiedState.battle?.purifyProgress).toBe(100);
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice8_purify_battle_desktop.png` });

    await page.getByTestId('battle-finish-btn').click();
    await expect(page.getByTestId('battle-overlay')).toBeHidden();

    // Verify Settings also exposes Chill timing mode with >= 48px touch target
    await page.getByTestId('btn-hud-settings').click();
    const chillBtn = page.getByTestId('btn-timing-chill');
    await expect(chillBtn).toBeVisible();
    const chillBox = await chillBtn.boundingBox();
    expect(chillBox).not.toBeNull();
    expect(chillBox!.height).toBeGreaterThanOrEqual(48);
    await chillBtn.click();
    await page.getByTestId('btn-close-settings').click();

    // Reload and confirm autosave persisted observedSpecies & recruited companion
    await page.reload();
    await page.getByTestId('btn-title-continue').click();
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 1200 });
    const reloaded = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(reloaded.caretakerState.observedSpecies).toContain(gentleCreature!.speciesId);
    expect(reloaded.roster.partyCount).toBe(2);

    expect(errors).toEqual([]);
  });

  test('TC-S8-05b: Mobile 390x844 befriend modal touch targets >= 48px without overflow', async ({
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

    await page.evaluate(() => {
      const dbg = window.__AETHERLINGS_DEBUG__!;
      dbg.giveItem('star_biscuit', 2);
      dbg.switchMap('emerald_meadow', 10, 10);
    });

    const gentle = await page.evaluate(() => {
      const list = window.__AETHERLINGS_DEBUG__!.getState().roamingList;
      return list.find((r) => r.temperament === 'gentle') ?? null;
    });
    expect(gentle).not.toBeNull();

    await page.evaluate((pos) => {
      window.__AETHERLINGS_DEBUG__!.teleportPx(pos.x, pos.y, 'down');
    }, { x: gentle!.x, y: gentle!.y });
    await page.getByTestId('touch-btn-interact').tap();

    await expect(page.getByTestId('befriend-modal')).toBeVisible();
    for (const id of ['btn-observe-creature', 'btn-feed-star_biscuit', 'btn-befriend-close']) {
      const box = await page.getByTestId(id).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(48);
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);

    await context.close();
  });
});
