import path from 'node:path';
import { expect, test } from '@playwright/test';

const ARTIFACT_DIR = '/Users/thienlehoang/.gemini/antigravity/brain/c5f1e8ca-fb43-4f2e-9933-80083cce72b1';

interface V4DebugApi {
  getState: () => {
    x: number;
    y: number;
    regionId: string;
    form: string;
    zone: string;
    action: string;
    attackPhase: string;
    seals: number;
    essence: number;
    shards: number;
    gateState: string;
    brambleBroken: boolean;
    mysteryRevealed: boolean;
    activeBossId: string | null;
    activeBossHp: number;
    activeBossPhase: number;
    unlockedAbilities: string[];
    defeatedBosses: string[];
    unlockedRegions: string[];
    modelsReady: boolean;
  };
  travelToRegion: (regionId: string, spawnX?: number) => void;
  openRegionGate: () => void;
  damageActiveBoss: (amount: number) => void;
  grantRelic: (rid: string, equip?: boolean) => void;
  claimStarAltar: () => void;
  dismissTitle: () => void;
  triggerVictory: () => void;
  teleport: (x: number, y?: number, facing?: 1 | -1) => void;
  switchForm: (f: 'moonlit' | 'knight') => boolean;
  setCameraWide: (wide: boolean) => void;
  setZoomLevel: (level: 0 | 1 | 2) => void;
  collectAllSeals: () => void;
  addEssence: (amount: number) => void;
  openMapModal: (tab?: 'map' | 'upgrades' | 'journal') => void;
  closeMapModal: () => void;
  openNpcDialog: () => void;
  closeNpcDialog: () => void;
  triggerBash: (dirX?: number, dirY?: number) => boolean;
  releaseBash: (dirX?: number, dirY?: number) => boolean;
  setCombo: (count: number) => void;
  setAtkLevel: (lv: number) => void;
  spawnBossPattern: () => void;
  grantQuestProgress: (kills?: number, staggers?: number) => void;
  triggerAction: (kind: 'jump' | 'attack' | 'skill1' | 'dash') => void;
  setPaused: (paused: boolean) => void;
  step: (frames: number, moveX?: number, dt?: number, downPressed?: boolean) => void;
}

declare global {
  interface Window {
    __AETHERLINGS_V4_DEBUG__?: V4DebugApi;
  }
}

test.describe('Aetherlings V7.0 Part 1 Slice 1 — 2 Approved Forms, Save/Load v2 & World Map', () => {
  test('Desktop: 2 forms only (no Phoenix), save/upgrade persistence, screenshots & gate', async ({
    page
  }) => {
    test.setTimeout(100000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForSelector('[data-testid="v4-seals-hud"]');
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });
    await page.waitForTimeout(700);

    // AC-1: Strictly 2 approved forms (Nguyệt Linh & Hộ Vệ Rừng), ZERO Phượng Linh button
    expect(await page.locator('[data-testid="v4-form-moonlit"]').count()).toBe(1);
    expect(await page.locator('[data-testid="v4-form-knight"]').count()).toBe(1);
    expect(await page.locator('[data-testid="v4-form-fox"]').count()).toBe(0);

    // 1. Default V7.0 Deep Chiaroscuro Forest View (Z=34.0)
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__?.dismissTitle());
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_wide_exploration.png') });

    // 2. Close-up Nguyệt Linh (KAI Moonlit) + Hell Wolf + exact 1:1 slash reach arc!
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setPaused(true);
      d.setZoomLevel(2);
      d.switchForm('moonlit');
      d.teleport(-27.2, 0, 1);
      d.step(30, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_m1_run_a.png') });

    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.triggerAction('attack');
      d.step(10, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_attack_reach_proof.png') });

    // 2b. V7.2.1 Mid-air Jump Right vs Jump Left proof (must face travel direction cleanly!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.switchForm('moonlit');
      d.teleport(-33.0, 0, 1);
      d.step(4, 1, 0.016);
      d.triggerAction('jump');
      d.step(14, 1, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_jump_right_proof.png') });

    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.switchForm('moonlit');
      d.teleport(-26.0, 0, -1);
      d.step(4, -1, 0.016);
      d.triggerAction('jump');
      d.step(14, -1, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_jump_left_proof.png') });

    // 3. Hộ Vệ Rừng (KAI Verdant Guardian) skill1 emerald-gold cleave wave!
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.switchForm('knight');
      d.teleport(-34.5, 2.2, 1);
      d.step(26, 0.25, 0.018);
      d.triggerAction('skill1');
      d.step(11, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_form_c_knight.png') });

    // 4. Tier 0 Sunken Root Hollow + hidden Soul Shard + 2 Hell Wolves above
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.switchForm('moonlit');
      d.teleport(9.5, -4.2, 1);
      d.step(30, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v5_sunken_hollow.png') });

    // 5. AC-4: Open World Map / Upgrade Altar Modal, purchase HP upgrade, reload & verify persistence!
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.addEssence(80);
      d.openMapModal('map');
    });
    await page.waitForSelector('[data-testid="v7-modal"].open');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_world_map_modal.png') });

    await page.click('[data-testid="v7-tab-upgrades"]');
    await page.click('[data-testid="v7-upg-hp"]');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_upgrades_modal.png') });
    await page.click('[data-testid="v7-modal-close"]');

    await page.reload();
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });
    const afterReload = await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.getState());
    expect(afterReload.essence).toBe(50); // 80 - 30 HP upgrade persisted across reload!

    expect(errors).toEqual([]);
  });

  test('Mobile landscape (844x390): >= 48px touch controls, 2 forms + Map btn & zero overflow', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/');
    await page.waitForSelector('[data-testid="v4-mobile"]');
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__?.dismissTitle());
    await page.waitForTimeout(350);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);

    const sizes = await page.evaluate(() => {
      return ['v4-touch-down', 'v4-touch-jump', 'v4-touch-dash', 'v8-touch-bash', 'v4-touch-skill', 'v4-touch-attack'].map((id) => {
        const r = document.querySelector(`[data-testid="${id}"]`)!.getBoundingClientRect();
        return { id, w: r.width, h: r.height };
      });
    });
    for (const s of sizes) {
      expect(s.w, s.id).toBeGreaterThanOrEqual(48);
      expect(s.h, s.id).toBeGreaterThanOrEqual(48);
    }

    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v4_mobile_landscape.png') });
    expect(errors).toEqual([]);
  });

  test('V7.3 Slice 2: Fungal Caverns, Boss #1 Root Warden HUD, Shadow Dash & Fast Travel persistence', async ({
    page
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });

    // Transition seamlessly to Region 2: Fungal Caverns
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setPaused(true);
      d.travelToRegion('fungal_caverns', -15.5);
      d.setZoomLevel(0);
      d.step(18, 0, 0.016);
    });
    const cavernState = await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.getState());
    expect(cavernState.regionId).toBe('fungal_caverns');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s2_caverns_wide.png') });

    // Open Boss Gate, enter Root Warden Arena, trigger Phase 2 & verify Boss HUD
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.openRegionGate();
      d.setZoomLevel(2);
      d.teleport(32.5, 0, 1);
      d.step(12, 1, 0.016);
      d.damageActiveBoss(280);
      d.step(4, 0, 0.016);
    });
    await expect(page.locator('[data-testid="v7-boss-hud"]')).toHaveClass(/visible/);
    const bossState = await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.getState());
    expect(bossState.activeBossId).toBe('boss_root_warden');
    expect(bossState.activeBossPhase).toBe(2);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s2_boss_arena.png') });

    // Defeat Boss #1 -> unlock Shadow Dash + Misty Marsh + open Map Modal
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.damageActiveBoss(400);
      d.openMapModal('map');
    });
    await page.waitForSelector('[data-testid="v7-modal"].open');
    await expect(page.locator('[data-testid="v7-ability-shadow_dash"]')).not.toHaveClass(/locked/);
    await expect(page.locator('[data-testid="v7-travel-ancient_canopy"]')).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s2_map_fast_travel.png') });

    // Reload & verify persistence of region, defeated boss & unlocked Shadow Dash!
    await page.reload();
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });
    const afterReload = await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.getState());
    expect(afterReload.regionId).toBe('fungal_caverns');
    expect(afterReload.defeatedBosses).toContain('boss_root_warden');
    expect(afterReload.unlockedAbilities).toContain('shadow_dash');
    expect(afterReload.unlockedRegions).toContain('misty_marsh');
    expect(afterReload.essence).toBeGreaterThanOrEqual(140);
    expect(errors).toEqual([]);
  });

  test('V7.4 Slice 3: Misty Marsh, Boss #2 Primal Wolf Poise HUD, Skyroot Spire Star Altar & Relics', async ({
    page
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });

    // Region 3: Misty Marsh wide shot (toxic pool, crumbling slabs, Mist Wraith)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setPaused(true);
      d.travelToRegion('misty_marsh', -16.5);
      d.setZoomLevel(0);
      d.step(16, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s3_marsh_wide.png') });

    // Boss #2 Primal Wolf Arena + Phase 2 + Poise bar
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.openRegionGate();
      d.setZoomLevel(2);
      d.teleport(32.5, 0, 1);
      d.step(10, 1, 0.016);
      d.damageActiveBoss(360);
      d.step(4, 0, 0.016);
    });
    await expect(page.locator('[data-testid="v7-boss-hud"]')).toHaveClass(/visible/);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s3_boss2_primal.png') });

    // Region 4: Skyroot Spire starry pinnacle + claim Star Altar -> star_flare
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.travelToRegion('skyroot_spire', 33.0);
      d.claimStarAltar();
      d.setZoomLevel(0);
      d.step(12, 0, 0.016);
    });
    const spireState = await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.getState());
    expect(spireState.unlockedAbilities).toContain('star_flare');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s3_spire_star.png') });

    // Relics UI equip & persistence
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.grantRelic('relic_vampire_petal', true);
      d.grantRelic('relic_long_blade', false);
      d.openMapModal('upgrades');
    });
    await page.click('[data-testid="v7-relic-relic_long_blade"]');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s3_relics_modal.png') });
    expect(errors).toEqual([]);
  });

  test('V7.5 Finale: Live Title Screen, Region 5 Sanctum + Minimap, 3-Phase Boss & Part 1 Victory', async ({
    page
  }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });
    await page.waitForTimeout(450);

    // 1. Live Title Screen directly atop the live 3D forest!
    await expect(page.locator('[data-testid="v7-title-screen"]')).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s4_title_screen.png') });
    await page.click('[data-testid="v7-start-btn"]');

    // 2. Region 5: Elderwood Sanctum + Live Minimap with '?' treasure markers
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.setPaused(true);
      d.travelToRegion('elderwood_sanctum', -18.0);
      d.setZoomLevel(0);
      d.step(14, 0, 0.016);
    });
    await expect(page.locator('[data-testid="v7-minimap"]')).toBeVisible();
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s4_sanctum_minimap.png') });

    // 3. Final Boss Elder Shade Phase III (Eclipse white-gold!)
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.openRegionGate();
      d.setZoomLevel(2);
      d.teleport(32.5, 0, 1);
      d.step(10, 1, 0.016);
      d.damageActiveBoss(360); // -> Phase II
      d.damageActiveBoss(340); // -> Phase III
      d.step(4, 0, 0.016);
    });
    await expect(page.locator('[data-testid="v7-boss-hud"]')).toContainText('PHA III');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s4_final_boss_p3.png') });

    // 4. Part 1 Victory Modal -> Sea of Mists Gate
    await page.evaluate(() => {
      window.__AETHERLINGS_V4_DEBUG__!.triggerVictory();
    });
    await expect(page.locator('[data-testid="v7-victory-modal"]')).toHaveClass(/open/);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v7_s4_part1_victory.png') });
    expect(errors).toEqual([]);
  });

  test('V8.0 Fun & Depth Overhaul Showcase: Bash, Combo HUD, 3 Unique Bosses, Biome Backdrops & Owl NPC', async ({
    page
  }) => {
    test.setTimeout(100000);
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.__AETHERLINGS_V4_DEBUG__?.getState().modelsReady === true, { timeout: 25000 });

    // 1. Ori Bash slow-mo aim arrow + Combo Rank HUD (x15 • HẠNG A) + evolved weapon
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.dismissTitle();
      d.setPaused(true);
      d.setZoomLevel(2);
      d.switchForm('moonlit');
      d.setAtkLevel(4);
      d.setCombo(15);
      d.teleport(-25.8, 5.4, 1);
      d.triggerBash(0.78, 0.62);
      d.step(1, 0, 0.016);
    });
    await page.waitForTimeout(120);
    await expect(page.locator('[data-testid="v8-combo-hud"]')).toHaveClass(/visible/);
    await expect(page.locator('[data-testid="v8-combo-hud"]')).toContainText('HẠNG A');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v8_bash_combo_hud.png') });

    // 2. Boss #1 Mushroom Sovereign + Crystal Cavern backdrop + Ground Root Spikes
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.releaseBash();
      d.setCombo(0);
      d.travelToRegion('fungal_caverns', 33.0);
      d.openRegionGate();
      d.setZoomLevel(2);
      d.teleport(33.0, 0, 1);
      d.step(6, 0, 0.016);
      d.spawnBossPattern();
      d.step(4, 0, 0.016);
    });
    await page.waitForTimeout(450);
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(2, 0, 0.016));
    await expect(page.locator('[data-testid="v7-boss-hud"]')).toContainText('Nấm Mẫu Khổng Lồ');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v8_boss1_mushroom_sovereign.png') });

    // 3. Misty Marsh backdrop + Shield Beetle + Secret Wall & Chest
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.travelToRegion('misty_marsh', -16.8);
      d.setZoomLevel(2);
      d.step(8, 0, 0.016);
    });
    await page.waitForTimeout(450);
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(2, 0, 0.016));
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v8_shield_beetle_pogo.png') });

    // 4. Skyroot Spire Starlight backdrop + Moving Platforms & Bash Lanterns
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.travelToRegion('skyroot_spire', -18.0);
      d.setZoomLevel(0);
      d.step(10, 0, 0.016);
    });
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v8_skyroot_spire_backdrop.png') });

    // 5. Boss #3 Eclipse Entity (Phase III) + Obsidian Eclipse Cathedral + Sweeping Beam
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.travelToRegion('elderwood_sanctum', 32.5);
      d.openRegionGate();
      d.setZoomLevel(2);
      d.teleport(32.5, 0, 1);
      d.step(6, 0, 0.016);
      d.damageActiveBoss(360);
      d.damageActiveBoss(340);
      d.spawnBossPattern();
      d.step(4, 0, 0.016);
    });
    await page.waitForTimeout(450);
    await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.step(2, 0, 0.016));
    await expect(page.locator('[data-testid="v7-boss-hud"]')).toContainText('Thực Thể Nhật Thực');
    await expect(page.locator('[data-testid="v7-boss-hud"]')).toContainText('PHA III');
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v8_boss3_eclipse_entity.png') });

    // 6. Ancient Owl Sage NPC Dialog + Side Quest reward claim
    await page.evaluate(() => {
      const d = window.__AETHERLINGS_V4_DEBUG__!;
      d.travelToRegion('ancient_canopy', -36.8);
      d.setZoomLevel(2);
      d.grantQuestProgress(8, 1);
      d.step(6, 0, 0.016);
      d.openNpcDialog();
    });
    await page.waitForTimeout(350);
    await expect(page.locator('[data-testid="v8-npc-dialog"]')).toHaveClass(/open/);
    const beforeEssence = await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.getState().essence);
    await page.click('[data-testid="v8-claim-quest-quest_slayer_8"]');
    const afterEssence = await page.evaluate(() => window.__AETHERLINGS_V4_DEBUG__!.getState().essence);
    expect(afterEssence).toBe(beforeEssence + 90);
    await page.screenshot({ path: path.join(ARTIFACT_DIR, 'v8_owl_npc_dialog.png') });

    expect(errors).toEqual([]);
  });
});
