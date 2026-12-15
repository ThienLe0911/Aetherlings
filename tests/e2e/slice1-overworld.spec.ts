import { expect, test } from '@playwright/test';

const ARTIFACT_DIR =
  '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

test.describe('Slice 1 + CHG-03 E2E: Tiny RPG 32x32 Characters, Crisp Pixel x Stardew & HD Warm Lighting', () => {
  test('TC-S1-14, TC-CHG2-06 & TC-CHG3-04: Desktop 1280x720 Dual-Layer, 32x32 Characters, WindField, Iris <= 800ms, Dash, Ledge Jump & Relic Stone', async ({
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
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_pixel_title_desktop.png` });

    // Esc toggles Settings directly on Title Screen (MEDIUM-02)
    await page.getByTestId('btn-title-settings').click();
    await expect(page.getByTestId('settings-modal')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('settings-modal')).toBeHidden();

    await page.getByTestId('btn-start-journey').click();
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 850 });
    await page.waitForTimeout(450);

    // Verify Dual-Layer Crisp Pixel + HD Lighting telemetry & WindField & Critters
    const s1 = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(s1.screen).toBe('overworld');
    expect(s1.canvasWidth).toBeGreaterThanOrEqual(1280);
    expect(s1.canvasHeight).toBeGreaterThanOrEqual(720);
    expect(s1.pixelBufferWidth).toBe(480);
    expect(s1.pixelBufferHeight).toBe(270);
    expect(s1.pixelSmoothing).toBe(false);
    expect(s1.lightingPassSmoothing).toBe(true);
    expect(s1.activeLightCount).toBeGreaterThanOrEqual(10);
    expect(s1.critterCount).toBeGreaterThanOrEqual(4);

    const wind0 = s1.windTime;
    await page.waitForTimeout(220);
    const s2 = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(s2.windTime).toBeGreaterThan(wind0 + 0.1);

    // Capture primary scenic overworld shot around spawn (campfire, slimes, cottage, lab, braziers)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(15, 12, 'down'));
    await page.waitForTimeout(260);
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_pixel_overworld_desktop.png` });

    // Strike Ancient Relic Stone at (20, 17)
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
    await page.waitForTimeout(520);
    await page.keyboard.up('KeyS');
    await page.keyboard.up('ShiftLeft');

    const afterJump = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(afterJump.player.y).toBeGreaterThan(20 * 16);

    // Reverse jump north back over y=19 MUST BE BLOCKED (HIGH-01)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(22, 20, 'up'));
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyW');
    await page.keyboard.press('Space');
    await page.waitForTimeout(520);
    await page.keyboard.up('KeyW');
    await page.keyboard.up('ShiftLeft');

    const afterReverse = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(afterReverse.player.y).toBeGreaterThanOrEqual(20 * 16);

    expect(errors).toEqual([]);
  });

  test('TC-S1-15 & TC-CHG2-06 (Dialogue/Anti-softlock): Space opens 2-beat typewriter dialogue, live VI <-> EN switch, and safe stream island exit', async ({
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
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 850 });
    await page.waitForTimeout(400);

    // Stand facing Professor Linh (19, 10) from (19, 11) and press Space -> opens dialogue (no jump!)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(19, 11, 'up'));
    await page.keyboard.press('Space');

    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    await expect(page.getByTestId('dialogue-speaker')).toHaveText('Giáo sư Linh');

    // Verify 2-beat typewriter: while revealing, 1st press completes line1 without advancing to line2!
    await page.waitForTimeout(80);
    const midReveal = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(midReveal.player.z).toBe(0);
    expect(midReveal.dialogueLineKey).toBe('npc.prof_linh.line1');
    expect(midReveal.dialogueRevealing).toBe(true);

    // 1st press -> reveals full line1
    await page.keyboard.press('Space');
    await page.waitForTimeout(60);
    const afterRevealPress = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(afterRevealPress.dialogueLineKey).toBe('npc.prof_linh.line1');
    expect(afterRevealPress.dialogueRevealing).toBe(false);
    await expect(page.getByTestId('dialogue-text')).toContainText('Làng Khởi Nguyên');

    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_pixel_dialogue_desktop.png` });

    // 2nd press -> advances to line2; then skip reveal + close
    await page.keyboard.press('Space');
    await page.waitForTimeout(60);
    const onLine2 = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(onLine2.dialogueLineKey).toBe('npc.prof_linh.line2');
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('dialogue-box')).toBeHidden();

    // Open Settings -> Switch to English -> Close with Esc
    await page.getByTestId('btn-hud-settings').click();
    await expect(page.getByTestId('settings-modal')).toBeVisible();
    await page.getByTestId('btn-lang-en').click();
    await expect(page.getByTestId('hud-area-name')).toHaveText('Origin Village');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('settings-modal')).toBeHidden();

    // Talk again with Space -> now English!
    await page.keyboard.press('Space');
    await expect(page.getByTestId('dialogue-speaker')).toHaveText('Professor Linh');
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('dialogue-box')).toBeHidden();

    // Return safely from Stream Island (30, 21) -> west bank (28, 21) -> south to exit (28, 23) -> west past (27, 23)
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(30, 21, 'left'));
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyA');
    await page.keyboard.press('Space');
    await page.waitForTimeout(550);
    await page.keyboard.up('KeyA');
    await page.keyboard.up('ShiftLeft');

    await page.keyboard.down('KeyS');
    await page.waitForTimeout(550);
    await page.keyboard.up('KeyS');

    await page.keyboard.down('KeyA');
    await page.waitForTimeout(650);
    await page.keyboard.up('KeyA');

    const escaped = await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.getState());
    expect(escaped.player.x).toBeLessThan(27 * 16);

    // East Gate blocked safely without flag_chosen_starter
    await page.evaluate(() => window.__AETHERLINGS_DEBUG__!.teleportTile(38, 14, 'right'));
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(350);
    await page.keyboard.up('KeyD');
    await expect(page.getByTestId('dialogue-box')).toBeVisible();
    await page.keyboard.press('KeyE');
    await expect(page.getByTestId('dialogue-text')).toContainText('Emerald Meadow');
    expect(errors).toEqual([]);
  });

  test('TC-S1-16 & TC-CHG2-06: Mobile Touch viewports (390x844 portrait & 844x390 landscape) with >=48px buttons and touch D-Pad + Jump', async ({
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
    await expect(page.getByTestId('hud-overlay')).toBeVisible({ timeout: 850 });
    await page.waitForTimeout(450);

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

    // Jump at Ancient Relic Stone (20, 17)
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
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_pixel_mobile_portrait.png` });

    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(150);
    await expect(dpad).toBeVisible();
    await expect(jumpBtn).toBeVisible();
    await page.screenshot({ path: `${ARTIFACT_DIR}/slice1_pixel_mobile_landscape.png` });
    expect(errors).toEqual([]);

    await context.close();
  });
});
