import { describe, expect, it } from 'vitest';
import {
  createRegionStateFromSave,
  createV4ExplorationState,
  drainV4Events,
  extractSaveFromState,
  getV4TerrainY,
  startV4Attack,
  stepV4Exploration,
  triggerV4Dash
} from '../../src/v4/domain/explorationSim';
import { buildRegionBlueprint } from '../../src/v4/domain/regionCatalog';
import { createDefaultSave } from '../../src/v4/domain/saveSystem';
import { ForestAudioEngine } from '../../src/v4/engine/forestAudio';

describe('V7.3 Part 1 Slice 2 — Multi-Region Engine, Fungal Caverns, New Enemies & Boss #1', () => {
  it('AC-1: transitions ancient_canopy -> fungal_caverns preserving full campaign save state', () => {
    const s1 = createV4ExplorationState('moonlit', 'ancient_canopy');
    s1.essence = 95;
    s1.soulShards[0].collected = true;
    s1.loreStones[0].discovered = true;
    s1.gateState = 'open';
    const save1 = extractSaveFromState(s1, {
      ...createDefaultSave(),
      upgrades: { hp: 2, atk: 1, wisp: 0, dash: 0 }
    });

    const s2 = createRegionStateFromSave(save1, 'fungal_caverns', -38.5);
    expect(s2.regionId).toBe('fungal_caverns');
    expect(s2.essence).toBe(95);
    expect(s2.hero.maxHp).toBe(100 + 2 * 18);
    expect(s2.bonuses.bonusAtk).toBe(5);
    expect(s2.hero.x).toBeCloseTo(-38.5, 1);

    const save2 = extractSaveFromState(s2, save1);
    expect(save2.unlockedRegions).toContain('ancient_canopy');
    expect(save2.unlockedRegions).toContain('fungal_caverns');
    expect(save2.collectedShards).toContain('shard_c1_hollow');
    expect(save2.discoveredLore).toContain('lore_1');
  });

  it('AC-2: builds Fungal Caverns blueprint with 2 shrines, 3 shards, 3 seals, 3 lore & 2 chasms', () => {
    const bp = buildRegionBlueprint('fungal_caverns');
    expect(bp.sanctuaries.length).toBe(2);
    expect(bp.soulShards.length).toBe(3);
    expect(bp.seals.length).toBe(3);
    expect(bp.loreStones.length).toBe(3);
    expect(getV4TerrainY(-22.0, 'fungal_caverns')).toBe(-4.5);
    expect(getV4TerrainY(5.8, 'fungal_caverns')).toBe(-4.5);
    expect(bp.brambleWall.id).toBe('bramble_c2_crystal');
    expect(bp.portals.some((p) => p.targetRegion === 'ancient_canopy')).toBe(true);
    expect(bp.portals.some((p) => p.targetRegion === 'misty_marsh')).toBe(true);
  });

  it('AC-3: spore_stalker shoots enemy_spore & cavern_bat patrols airborne then swoops', () => {
    const s = createV4ExplorationState('moonlit', 'fungal_caverns');
    const stalker = s.wolves.find((w) => w.enemyKind === 'spore_stalker')!;
    stalker.shootCooldown = 0;
    s.hero.x = stalker.x - 6.0;
    s.hero.y = 0;
    for (let i = 0; i < 60; i += 1) {
      stepV4Exploration(s, { moveX: 0 }, 0.02);
    }
    expect(s.projectiles.some((p) => p.kind === 'enemy_spore' && p.fromEnemy)).toBe(true);

    const sBat = createV4ExplorationState('moonlit', 'fungal_caverns');
    const bat = sBat.wolves.find((w) => w.enemyKind === 'cavern_bat')!;
    sBat.hero.x = bat.x - 3.5;
    sBat.hero.y = 0;
    bat.attackCooldown = 0;
    for (let i = 0; i < 40; i += 1) {
      stepV4Exploration(sBat, { moveX: 0 }, 0.02);
    }
    expect(bat.y).toBeGreaterThan(0.75);
  });

  it('AC-4: boss_root_warden activates in arena, shifts to Phase 2 <= 50% HP & fires 3-wave fan', () => {
    const s = createV4ExplorationState('knight', 'fungal_caverns');
    s.gateState = 'open';
    const boss = s.wolves.find((w) => w.enemyKind === 'boss_root_warden')!;
    s.hero.x = boss.x - 2.2;
    s.hero.y = 0;
    s.hero.facing = 1;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(s.activeBossId).toBe('boss_root_warden');

    boss.hp = Math.round(boss.maxHp * 0.5) + 10;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 20; i += 1) {
      stepV4Exploration(s, { moveX: 0 }, 0.02);
    }
    expect(boss.bossPhase).toBe(2);
    const events = drainV4Events(s);
    expect(events.some((e) => e.type === 'boss_phase2')).toBe(true);

    // Phase 2 volley shoots 3 fan projectiles
    boss.shootCooldown = 0;
    boss.attackCooldown = 0;
    boss.aiState = 'chase';
    s.projectiles = [];
    for (let i = 0; i < 45; i += 1) {
      stepV4Exploration(s, { moveX: 0 }, 0.02);
      if (s.projectiles.some((p) => p.kind === 'boss_wave')) break;
    }
    const waves = s.projectiles.filter((p) => p.kind === 'boss_wave');
    expect(waves.length).toBe(3);
  });

  it('AC-5: defeating Boss #1 grants +140 Essence, unlocks shadow_dash & misty_marsh, and pierces enemies', () => {
    const s = createV4ExplorationState('knight', 'fungal_caverns');
    s.gateState = 'open';
    const boss = s.wolves.find((w) => w.enemyKind === 'boss_root_warden')!;
    boss.hp = 10;
    s.hero.x = boss.x - 2.0;
    s.hero.y = 0;
    s.hero.facing = 1;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);

    expect(boss.alive).toBe(false);
    expect(s.essence).toBeGreaterThanOrEqual(140);
    expect(s.defeatedBosses).toContain('boss_root_warden');
    expect(s.unlockedAbilities).toContain('shadow_dash');
    expect(s.activeBossId).toBeNull();

    const save = extractSaveFromState(s, createDefaultSave());
    expect(save.unlockedRegions).toContain('misty_marsh');
    expect(save.unlockedAbilities).toContain('shadow_dash');

    // Shadow Dash pierces an enemy & deals shadow burst damage while granting invulnerability
    const target = s.wolves.find((w) => w.enemyKind === 'briar_wolf')!;
    const prevHp = target.hp;
    s.hero.x = target.x - 1.2;
    s.hero.y = 0;
    s.hero.dashCooldown = 0;
    s.hero.dashTimer = 0;
    s.hero.facing = 1;
    expect(triggerV4Dash(s, 1)).toBe(true);
    expect(s.hero.iframeTimer).toBeGreaterThanOrEqual(0.4);
    for (let i = 0; i < 16; i += 1) stepV4Exploration(s, { moveX: 1 }, 0.016);
    expect(target.hp).toBeLessThan(prevHp);
  });

  it('AC-6: ForestAudioEngine switches region mood safely in headless env', () => {
    const audio = new ForestAudioEngine();
    expect(audio.getRegionMood()).toBe('ancient_canopy');
    audio.setRegionMood('fungal_caverns');
    expect(audio.getRegionMood()).toBe('fungal_caverns');
    expect(() => audio.playEvent({ type: 'boss_phase2' })).not.toThrow();
    audio.dispose();
  });
});
