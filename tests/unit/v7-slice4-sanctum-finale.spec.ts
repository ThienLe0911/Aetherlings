import { describe, expect, it } from 'vitest';
import {
  createV4ExplorationState,
  drainV4Events,
  extractSaveFromState,
  startV4Attack,
  stepV4Exploration
} from '../../src/v4/domain/explorationSim';
import { buildRegionBlueprint } from '../../src/v4/domain/regionCatalog';
import { createDefaultSave, deserializeSave, serializeSave } from '../../src/v4/domain/saveSystem';
import { ForestAudioEngine } from '../../src/v4/engine/forestAudio';

describe('V7.5 Part 1 Finale — Region 5 Elderwood Sanctum, 3-Phase Final Boss & Victory', () => {
  it('AC-1: builds Elderwood Sanctum with 2 shrines, 3 seals, 3 final lore stones & Sea of Mists portal', () => {
    const bp = buildRegionBlueprint('elderwood_sanctum');
    expect(bp.sanctuaries.length).toBe(2);
    expect(bp.seals.length).toBe(3);
    expect(bp.loreStones.length).toBe(3);
    expect(bp.portals.some((p) => p.targetRegion === 'skyroot_spire')).toBe(true);
    expect(bp.portals.some((p) => p.id === 'portal_c5_to_part2')).toBe(true);
  });

  it('AC-2: Final Boss Elder Shade transitions through Phases I -> II -> III and fires 5-wave fan in Phase III', () => {
    const s = createV4ExplorationState('knight', 'elderwood_sanctum');
    s.gateState = 'open';
    const boss = s.wolves.find((w) => w.enemyKind === 'boss_elder_shade')!;
    s.hero.x = boss.x - 2.2;
    s.hero.y = 0;
    s.hero.facing = 1;

    // Trigger Phase 2 (<= 66% HP)
    boss.hp = Math.round(boss.maxHp * 0.66) + 10;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(boss.bossPhase).toBe(2);
    expect(drainV4Events(s).some((e) => e.type === 'boss_phase2')).toBe(true);

    // Trigger Phase 3 (<= 33% HP)
    boss.hp = Math.round(boss.maxHp * 0.33) + 10;
    s.hero.action = 'idle';
    startV4Attack(s, 'combo');
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(boss.bossPhase).toBe(3);
    expect(drainV4Events(s).some((e) => e.type === 'boss_phase3')).toBe(true);

    // Phase 3 shoots 5 fan projectiles (give hero room/HP to observe volley cleanly)
    boss.shootCooldown = 0;
    boss.attackCooldown = 0;
    boss.aiState = 'chase';
    boss.staggeredTimer = 0;
    s.hero.hp = 500;
    s.hero.iframeTimer = 3.0;
    s.hero.x = boss.x - 6.5;
    s.projectiles = [];
    for (let i = 0; i < 60; i += 1) {
      stepV4Exploration(s, { moveX: 0 }, 0.02);
      if (s.projectiles.some((p) => p.kind === 'boss_wave')) break;
    }
    expect(s.projectiles.filter((p) => p.kind === 'boss_wave').length).toBe(5);
  });

  it('AC-3: defeating Elder Shade awards +300 Essence, completes Part 1 & Sea of Mists portal triggers victory', () => {
    const s = createV4ExplorationState('knight', 'elderwood_sanctum');
    s.gateState = 'open';
    const boss = s.wolves.find((w) => w.enemyKind === 'boss_elder_shade')!;
    boss.hp = 10;
    s.hero.x = boss.x - 2.0;
    s.hero.y = 0;
    s.hero.facing = 1;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);

    expect(boss.alive).toBe(false);
    expect(s.essence).toBeGreaterThanOrEqual(300);
    expect(s.part1Completed).toBe(true);
    expect(s.defeatedBosses).toContain('boss_elder_shade');

    // Walk into Sea of Mists Gate -> part1_victory!
    s.portalCooldown = 0;
    s.hero.x = 43.8;
    s.hero.y = 0;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(drainV4Events(s).some((e) => e.type === 'part1_victory')).toBe(true);

    // Persists part1Completed safely across JSON round-trip
    const saved = extractSaveFromState(s, createDefaultSave());
    const reloaded = deserializeSave(serializeSave(saved));
    expect(reloaded.part1Completed).toBe(true);
    expect(reloaded.defeatedBosses).toContain('boss_elder_shade');
  });

  it('AC-4: ForestAudioEngine supports elderwood_sanctum mood & finale SFX safely in headless env', () => {
    const audio = new ForestAudioEngine();
    audio.setRegionMood('elderwood_sanctum');
    expect(audio.getRegionMood()).toBe('elderwood_sanctum');
    expect(() => audio.playEvent({ type: 'boss_phase3' })).not.toThrow();
    expect(() => audio.playEvent({ type: 'part1_victory' })).not.toThrow();
    audio.dispose();
  });
});
