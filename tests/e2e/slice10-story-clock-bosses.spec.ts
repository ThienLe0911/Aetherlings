import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  process.env.AETHERLINGS_ARTIFACT_DIR ?? 'test-results/slice10-artifacts';

test.describe('Slice 10 E2E: Island Sleep Memories, Day/Night Weather & Phased Guardian Bosses', () => {
  test('TC-S10-05a: Desktop 1280x720 Memory Echo, Night/Rain Clock, Memories Journal & Phased Boss Phase 2', async ({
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

    await page.getByTestId('btn-hud-starter').click();
    await page.getByTestId('btn-pick-pyrokit').click();

    // 1. Discover Memory Echo #1 in starter_village at (14, 9) from (14, 10) facing up
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(14, 10, 'up'));
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');

    const postMem = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(postMem.caretakerState.discoveredMemories).toContain('mem_01_caretaker_oath');

    // 2. Switch to Night (22:00) + light_rain and inspect Memories Tab
    await page.evaluate(() => {
      const dbg = window.__AETHERLINGS_DEBUG__!;
      dbg.setWorldTimeMinutes(1320);
      dbg.setWeatherState('light_rain');
    });
    await expect(page.getByTestId('hud-clock')).toContainText('22:00');

    await page.getByTestId('btn-hud-companion').click();
    const memTab = page.getByTestId('tab-memories');
    await expect(memTab).toBeVisible();
    const memBox = await memTab.boundingBox();
    expect(memBox).not.toBeNull();
    expect(memBox!.height).toBeGreaterThanOrEqual(48);

    await memTab.click();
    await expect(page.getByTestId('memories-progress')).toContainText('1/8');
    await expect(page.getByTestId('memory-card-mem_01_caretaker_oath')).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice10_night_memories_desktop.png` });
    await page.getByTestId('btn-close-companion').click();

    // 3. Challenge Shrine Guardian Sylva at sylvan_shrine -> trigger Boss Phase 2 & break barrier
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.switchMap('sylvan_shrine', 16, 10));
    await expect(page.getByTestId('hud-area-name')).toHaveText('Đền Thảo Mộc');
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('battle-overlay')).toBeVisible();

    // Defeat Sylva's first 2 companions cleanly so the 3rd (final) enters
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
    await page.waitForTimeout(80);
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.defeatCurrentBattleEnemy());
    await page.waitForTimeout(80);

    // Lower final boss just above 50% and strike without killing -> triggers Phase 2 barrier
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.setBattleEnemyHpRatio(0.54));
    await page.getByTestId('battle-btn-fight').click();
    await page.getByTestId('battle-move-0').click();
    // Submit immediately before sweet spot so damage doesn't skip 50% -> 0
    await page.getByTestId('battle-timing-tap-btn').click();
    await page.waitForFunction(() => {
      const b = window.__AETHERLINGS_DEBUG__?.getState().battle;
      return !b || b.phase !== 'enemy_guard_timing' || b.timingProgress01 >= 0.7;
    });
    if (await page.getByTestId('battle-timing-tap-btn').isVisible()) {
      await page.getByTestId('battle-timing-tap-btn').click();
    }

    const phase2State = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(phase2State.battle?.bossPhase).toBe(2);
    expect(phase2State.battle?.phase2BarrierActive).toBe(true);

    const purifyBtn = page.getByTestId('battle-btn-purify');
    await expect(purifyBtn).toBeVisible();
    const purifyBox = await purifyBtn.boundingBox();
    expect(purifyBox).not.toBeNull();
    expect(purifyBox!.height).toBeGreaterThanOrEqual(48);
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice10_phased_boss_desktop.png` });

    // Break Phase 2 barrier via Purify!
    await purifyBtn.click();
    await page.waitForFunction(() => {
      const b = window.__AETHERLINGS_DEBUG__?.getState().battle;
      return !b || b.phase !== 'attack_timing' || b.timingProgress01 >= 0.72;
    });
    if (await page.getByTestId('battle-timing-tap-btn').isVisible()) {
      await page.getByTestId('battle-timing-tap-btn').click();
    }
    const postBarrier = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(postBarrier.battle?.phase2BarrierActive).toBe(false);

    // 4. Reload & verify discoveredMemories persisted
    await page.reload();
    await page.getByTestId('btn-title-continue').click();
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 1200 });
    const reloaded = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(reloaded.caretakerState.discoveredMemories).toContain('mem_01_caretaker_oath');

    expect(errors).toEqual([]);
  });

  test('TC-S10-05b: Mobile 390x844 & 844x390 hud-clock & Memories tab >= 48px without horizontal overflow', async ({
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

    await expect(page.getByTestId('hud-clock')).toBeVisible();
    const overflowPortrait = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowPortrait).toBe(false);

    await page.getByTestId('btn-hud-companion').tap();
    const memTab = page.getByTestId('tab-memories');
    await expect(memTab).toBeVisible();
    const box = await memTab.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(48);
    await memTab.tap();
    await expect(page.getByTestId('memories-progress')).toBeVisible();
    await page.getByTestId('btn-close-companion').tap();

    await page.setViewportSize({ width: 844, height: 390 });
    const overflowLandscape = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowLandscape).toBe(false);
    expect(errors).toEqual([]);

    await context.close();
  });
});
