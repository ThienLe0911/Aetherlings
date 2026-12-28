import { describe, expect, it } from 'vitest';
import {
  UPGRADE_ORDER,
  UPGRADE_SPECS,
  createDefaultUpgrades,
  getUpgradeCost,
  purchaseBonfireUpgrade
} from '../../src/v2/domain/bonfireUpgrades';
import { BOSS_DEFINITIONS } from '../../src/v2/domain/bosses';
import {
  STAGES,
  createCombatState,
  damageEnemy,
  drainCombatEvents,
  stepCombat
} from '../../src/v2/domain/combatSim';
import { createEnemyFromArchetype } from '../../src/v2/domain/enemies';
import { getFormStats } from '../../src/v2/domain/forms';

describe('V2-2 & V2-3: 12 Stages, 4 Enemy Archetypes, 4 Phased Bosses & Bonfire Upgrades', () => {
  it('defines 12 stages across 4 chapters, 4 biomes, and 4 boss stages (V2-2 AC-1)', () => {
    expect(STAGES).toHaveLength(12);
    const ids = STAGES.map((s) => s.id);
    expect(ids).toEqual([
      '1-1', '1-2', '1-3',
      '2-1', '2-2', '2-3',
      '3-1', '3-2', '3-3',
      '4-1', '4-2', '4-3'
    ]);
    const biomes = new Set(STAGES.map((s) => s.biome));
    expect(biomes.size).toBe(4);
    const bossStages = STAGES.filter((s) => s.isBossStage);
    expect(bossStages.map((s) => s.id)).toEqual(['1-3', '2-3', '3-3', '4-3']);
  });

  it('creates all 4 enemy archetypes with proper shields and chapter scaling (V2-2 AC-2)', () => {
    const stalker = createEnemyFromArchetype('e1', 'stalker', 0, 0, 1);
    const spore = createEnemyFromArchetype('e2', 'spore', 0, 0, 1);
    const golem = createEnemyFromArchetype('e3', 'golem', 0, 0, 1);
    const weaver = createEnemyFromArchetype('e4', 'weaver', 0, 0, 1);
    const golemCh4 = createEnemyFromArchetype('e5', 'golem', 0, 0, 4);

    expect(stalker.shield).toBe(0);
    expect(spore.shield).toBe(0);
    expect(golem.shield).toBeGreaterThan(0);
    expect(weaver.shield).toBeGreaterThan(0);
    expect(golemCh4.maxHp).toBeGreaterThan(golem.maxHp);
  });

  it('spawns next wave, unlocks portal on final clear, and grants stage reward on enter (V2-2 AC-3)', () => {
    const state = createCombatState('1-1');
    expect(state.totalWaves).toBe(2);
    expect(state.waveIndex).toBe(0);

    // Clear wave 1
    for (const e of [...state.enemies]) damageEnemy(state, e, 9999, 9999, 1, 0);
    stepCombat(state, { moveX: 0, moveZ: 0 }, 0.05);
    expect(state.waveIndex).toBe(1);
    expect(state.portalActive).toBe(false);
    expect(state.enemies.length).toBeGreaterThan(0);

    // Clear wave 2
    for (const e of [...state.enemies]) damageEnemy(state, e, 9999, 9999, 1, 0);
    stepCombat(state, { moveX: 0, moveZ: 0 }, 0.05);
    expect(state.portalActive).toBe(true);
    expect(state.phase).toBe('portal_open');

    // Step into portal
    state.player.x = state.portalX;
    state.player.z = state.portalZ;
    stepCombat(state, { moveX: 0, moveZ: 0 }, 0.05);
    expect(state.phase).toBe('stage_clear');
    expect(state.essencesEarned).toBeGreaterThanOrEqual(state.stage.essenceReward);
  });

  it('orders 4 bosses with escalating HP and shields across chapters (V2-3 AC-1)', () => {
    const list = [
      BOSS_DEFINITIONS.stag_lord,
      BOSS_DEFINITIONS.spore_sovereign,
      BOSS_DEFINITIONS.runic_colossus,
      BOSS_DEFINITIONS.aetherion_reborn
    ];
    for (let i = 1; i < list.length; i += 1) {
      expect(list[i].maxHp).toBeGreaterThan(list[i - 1].maxHp);
      expect(list[i].phase2Shield).toBeGreaterThan(list[i - 1].phase2Shield);
    }
  });

  it('triggers boss Phase 2 once at <= 50% HP and staggers on shield break (V2-3 AC-2, AC-3)', () => {
    const state = createCombatState('1-3');
    const boss = state.enemies.find((e) => e.isBoss);
    expect(boss).toBeDefined();
    if (!boss) return;

    drainCombatEvents(state);
    damageEnemy(state, boss, Math.ceil(boss.maxHp * 0.55), 0, 1, 0);
    expect(boss.phase).toBe(2);
    expect(boss.shield).toBe(BOSS_DEFINITIONS.stag_lord.phase2Shield);
    const events1 = drainCombatEvents(state);
    expect(events1.filter((ev) => ev.type === 'boss_phase2')).toHaveLength(1);

    // Hit again - should NOT re-trigger phase 2
    damageEnemy(state, boss, 20, 0, 1, 0);
    const events2 = drainCombatEvents(state);
    expect(events2.filter((ev) => ev.type === 'boss_phase2')).toHaveLength(0);

    // Break shield completely
    damageEnemy(state, boss, 30, 999, 1, 0);
    expect(boss.shield).toBe(0);
    expect(boss.aiState).toBe('stagger');
    const events3 = drainCombatEvents(state);
    expect(events3.some((ev) => ev.type === 'shield_break')).toBe(true);
  });

  it('handles bonfire upgrade purchases, rejection on low essence, and max level cap (V2-3 AC-4)', () => {
    expect(UPGRADE_ORDER).toHaveLength(5);
    const baseUpgrades = createDefaultUpgrades();
    const baseStats = getFormStats('moonlit', baseUpgrades);

    // Insufficient essence
    const failLow = purchaseBonfireUpgrade(baseUpgrades, 5, 'atkLevel');
    expect(failLow.ok).toBe(false);
    expect(failLow.essences).toBe(5);

    // Valid purchase
    const cost = getUpgradeCost('atkLevel', 0)!;
    const bought = purchaseBonfireUpgrade(baseUpgrades, cost + 20, 'atkLevel');
    expect(bought.ok).toBe(true);
    expect(bought.upgrades.atkLevel).toBe(1);
    expect(bought.essences).toBe(20);
    const boostedStats = getFormStats('moonlit', bought.upgrades);
    expect(boostedStats.atk).toBeGreaterThan(baseStats.atk);

    // Max level rejection
    const maxed = { ...baseUpgrades, potionLevel: UPGRADE_SPECS.potionLevel.maxLevel };
    expect(getUpgradeCost('potionLevel', maxed.potionLevel)).toBeNull();
    const failMax = purchaseBonfireUpgrade(maxed, 9999, 'potionLevel');
    expect(failMax.ok).toBe(false);
  });
});
