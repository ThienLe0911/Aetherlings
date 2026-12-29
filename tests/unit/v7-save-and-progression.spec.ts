import { describe, expect, it } from 'vitest';
import {
  applySaveToState,
  createV4ExplorationState,
  drainV4Events,
  extractSaveFromState,
  startV4Attack,
  stepV4Exploration,
  switchV4Form
} from '../../src/v4/domain/explorationSim';
import {
  V7_SAVE_SCHEMA,
  computeCompletionPercent,
  computeHeroBonuses,
  createDefaultSave,
  deserializeSave,
  formatPlayTime,
  purchaseUpgrade,
  serializeSave
} from '../../src/v4/domain/saveSystem';

describe('V7.0 Part 1 Slice 1 — Save/Load v2, Shrines, Shards, Essence & Upgrades', () => {
  it('safely falls back on corrupt JSON or mismatched schemaVersion', () => {
    expect(deserializeSave('{broken').schemaVersion).toBe(V7_SAVE_SCHEMA);
    expect(deserializeSave(null).activeShrineId).toBe('sanctuary_brook');
    expect(deserializeSave(JSON.stringify({ schemaVersion: 1, essence: 999 })).essence).toBe(0);
    // Maps any legacy/invalid form back to moonlit
    const legacyForm = deserializeSave(
      JSON.stringify({ ...createDefaultSave(), heroForm: 'fox', essence: 50 })
    );
    expect(legacyForm.heroForm).toBe('moonlit');
    expect(legacyForm.essence).toBe(50);
  });

  it('purchases upgrades, rejects insufficient essence, computes bonuses & completion %', () => {
    const base = createDefaultSave();
    expect(purchaseUpgrade(base, 'hp').ok).toBe(false);

    const funded = { ...base, essence: 100 };
    const r1 = purchaseUpgrade(funded, 'hp');
    expect(r1.ok).toBe(true);
    expect(r1.cost).toBe(30);
    expect(r1.save.essence).toBe(70);
    expect(r1.save.upgrades.hp).toBe(1);

    const r2 = purchaseUpgrade(r1.save, 'atk');
    expect(r2.ok).toBe(true);
    expect(r2.save.essence).toBe(40);
    expect(r2.save.upgrades.atk).toBe(1);

    const bonuses = computeHeroBonuses({
      upgrades: r2.save.upgrades,
      collectedShards: ['s1', 's2', 's3']
    });
    expect(bonuses.bonusMaxHp).toBe(18 + 20);
    expect(bonuses.bonusAtk).toBe(5 + 4);

    const roundTrip = deserializeSave(serializeSave(r2.save));
    expect(roundTrip.upgrades.hp).toBe(1);
    expect(roundTrip.upgrades.atk).toBe(1);
    expect(roundTrip.essence).toBe(40);

    expect(computeCompletionPercent(base)).toBeGreaterThan(0);
    expect(computeCompletionPercent(base)).toBeLessThan(20);
    expect(formatPlayTime(3661)).toBe('1:01:01');
  });

  it('heals at Sanctuary Shrines, collects Soul Shards, drops Essence on wolf KO, and syncs save', () => {
    const s = createV4ExplorationState('moonlit');
    s.hero.hp = 40;
    s.hero.x = s.sanctuaries[0].x;
    s.hero.y = s.sanctuaries[0].y;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(s.hero.hp).toBe(s.hero.maxHp);
    expect(drainV4Events(s).some((e) => e.type === 'sanctuary_rest')).toBe(true);

    // Collect hidden Soul Shard in Tier 0 hollow
    const sh = s.soulShards[0];
    s.hero.x = sh.x;
    s.hero.y = sh.y - 0.8;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(sh.collected).toBe(true);
    expect(drainV4Events(s).some((e) => e.type === 'shard_collect')).toBe(true);

    // Defeat wolf -> awards Essence
    const w = s.wolves[0];
    switchV4Form(s, 'knight');
    s.hero.x = w.x - 1.6;
    s.hero.y = 0;
    s.hero.facing = 1;
    w.hp = 5;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(w.alive).toBe(false);
    expect(s.essence).toBeGreaterThanOrEqual(15);

    // Extract & re-apply into fresh state
    const saved = extractSaveFromState(s, createDefaultSave());
    expect(saved.collectedShards).toContain(sh.id);
    expect(saved.essence).toBe(s.essence);

    const fresh = createV4ExplorationState('moonlit');
    applySaveToState(fresh, saved);
    expect(fresh.essence).toBe(s.essence);
    expect(fresh.soulShards[0].collected).toBe(true);
    expect(fresh.hero.form).toBe('knight');
  });
});
