import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 1 E2E: Overworld 2.5D, Crisp HUD, Bilingual VI/EN & Mobile Touch', () => {
  test('TC-S1-14: Desktop 1280x720 startup, Iris transition <= 800ms, pixel-perfect canvas, Dash, Ledge Jump & ? Block hit', async ({
    page
  }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');

    await expect(page.getByTestId('title-screen')).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_title_desktop.png` });

    await page.getByTestId('btn-start-journey').click();

    // Must enter overworld within <= 800ms
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 850 });
    await page.waitForTimeout(450); // allow Iris open half to finish cleanly

    // Check pixel-perfect canvas flags
    const initialState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(initialState.screen).toBe('overworld');
    expect(initialState.canvasSmoothing).toBe(false);

    const imgRendering = await page
      .locator('#world-canvas')
      .evaluate((el) => getComputedStyle(el).imageRendering);
    expect(['pixelated', 'crisp-edges']).toContain(imgRendering);

    // Position at Training Park ? Block (20, 17) and jump-strike with Space
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(20, 17, 'down'));
    await page.keyboard.press('Space');
    await page.waitForTimeout(380);

    await expect(page.getByTestId('hud-coins')).toContainText('50');
    await expect(page.getByTestId('hud-loot')).toContainText('1/3');
    await expect(page.getByTestId('hud-toast')).toBeVisible();

    // Dash + Jump south across the one-way rock ledge at y=19 (x=22, y=18 -> y>20)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(22, 18, 'down'));
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyS');
    await page.keyboard.press('Space');
    await page.waitForTimeout(550);
    await page.keyboard.up('KeyS');
    await page.keyboard.up('ShiftLeft');

    const afterJump = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(afterJump.player.y).toBeGreaterThan(20 * 16);

    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_overworld_desktop.png` });
    expect(errors).toEqual([]);
  });

  test('TC-S1-15: NPC Dialogue movement lock, live VI <-> EN switch preserving state, and safe East Gate guard', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByTestId('btn-start-journey').click();
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 850 });
    await page.waitForTimeout(400);

    // Stand facing Professor Linh (19, 10) from (19, 11)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(19, 11, 'up'));
    await page.keyboard.press('KeyE');

    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    await expect(page.getByTestId('dialogue-speaker')).toHaveText('Giáo sư Linh');

    const beforeMove = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(200);
    await page.keyboard.up('KeyA');
    const duringDlg = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(duringDlg.player.x).toBe(beforeMove.player.x);
    expect(duringDlg.player.y).toBe(beforeMove.player.y);

    // Advance & close dialogue
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('dialogue-box')).toBeHidden();

    // Open Settings -> Switch to English -> Close Settings
    await page.getByTestId('btn-hud-settings').click();
    await expect(page.getByTestId('settings-modal')).toBeVisible();
    await page.getByTestId('btn-lang-en').click();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Origin Village');
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_settings_en.png` });
    await page.getByTestId('btn-close-settings').click();

    const afterSwitch = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(afterSwitch.locale).toBe('en');
    expect(afterSwitch.player.x).toBe(beforeMove.player.x);
    expect(afterSwitch.player.y).toBe(beforeMove.player.y);

    // Talk again -> now in English!
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('dialogue-speaker')).toHaveText('Professor Linh');
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyE');

    // Walk right into East Gate at (38, 14) -> safely reminded & kept inside village
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(38, 14, 'right'));
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(350);
    await page.keyboard.up('KeyD');

    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    await expect(page.getByTestId('dialogue-text')).toContainText('Emerald Meadow');
    const gateState = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(gateState.player.x).toBeLessThan(39 * 16);
  });

  test('TC-S1-16: Mobile Touch viewports (390x844 portrait & 844x390 landscape) with >=48px buttons and touch D-Pad + Jump', async ({
    browser
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true
    });
    const page = await context.newPage();
    await page.goto('/');
    await page.getByTestId('btn-start-journey').tap();
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 850 });
    await page.waitForTimeout(400);

    const dpad = page.getByTestId('virtual-dpad');
    const jumpBtn = page.getByTestId('touch-btn-jump');
    const dashBtn = page.getByTestId('touch-btn-dash');
    const interactBtn = page.getByTestId('touch-btn-interact');

    await expect(dpad).toBeVisible();
    await expect(jumpBtn).toBeVisible();
    await expect(dashBtn).toBeVisible();
    await expect(interactBtn).toBeVisible();

    for (const btn of [jumpBtn, dashBtn, interactBtn]) {
      const box = await btn.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(48);
      expect(box!.height).toBeGreaterThanOrEqual(48);
    }

    const bodyTouchAction = await page.evaluate(() => getComputedStyle(document.body).touchAction);
    expect(bodyTouchAction).toBe('none');

    // Drag Virtual D-Pad rightward using pointer events & verify character moves right
    const startPos = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState().player);
    const dpadBox = (await dpad.boundingBox())!;
    const cx = dpadBox.x + dpadBox.width / 2;
    const cy = dpadBox.y + dpadBox.height / 2;

    await page.dispatchEvent('[data-testid="virtual-dpad"]', 'pointerdown', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: cx + 36,
      clientY: cy
    });
    await page.waitForTimeout(260);
    await page.dispatchEvent('[data-testid="virtual-dpad"]', 'pointerup', {
      pointerId: 1,
      pointerType: 'touch',
      clientX: cx + 36,
      clientY: cy
    });

    const movedPos = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState().player);
    expect(movedPos.x).toBeGreaterThan(startPos.x + 8);

    // Teleport under ? block (20, 17) and tap Jump touch button to open block!
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(20, 17, 'down'));
    await page.dispatchEvent('[data-testid="touch-btn-jump"]', 'pointerdown', {
      pointerId: 2,
      pointerType: 'touch'
    });
    await page.waitForTimeout(380);
    await page.dispatchEvent('[data-testid="touch-btn-jump"]', 'pointerup', {
      pointerId: 2,
      pointerType: 'touch'
    });

    await expect(page.getByTestId('hud-coins')).toContainText('50');
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_mobile_portrait.png` });

    // Also verify landscape mobile (844x390) layout renders cleanly
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(150);
    await expect(dpad).toBeVisible();
    await expect(jumpBtn).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_mobile_landscape.png` });

    await context.close();
  });
});
