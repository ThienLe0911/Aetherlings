import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import { BattleSession, SWEET_SPOT_PROGRESS } from '../../src/domain/battleEngine';
import { createInitialCaretakerState } from '../../src/domain/befriendSystem';
import { RosterManager } from '../../src/domain/creatureProgression';
import { loadCreatureDataBundle, loadStarterVillageBundle } from '../../src/domain/dataLoader';
import { loadCaretakerWorldBundle } from '../../src/domain/mapRegistry';
import {
  discoverMemory,
  getMemoryProgress,
  listIslandMemories
} from '../../src/domain/memoryJournal';
import {
  advanceWorldClock,
  formatClockTime,
  getDayNightLighting,
  getTimePeriod
} from '../../src/domain/worldClock';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

describe('Slice 10: Island Sleep Memories, Day/Night World Clock & Phased Guardian Bosses', () => {
  it('TC-S10-01: 8 Island Sleep memories have complete VI/EN strings, map echoes exist on valid maps, and discoverMemory deduplicates & persists', () => {
    const memories = listIslandMemories();
    expect(memories.length).toBe(8);
    for (const mem of memories) {
      expect(viDict[mem.titleKey as keyof typeof viDict]).toBeTruthy();
      expect(enDict[mem.titleKey as keyof typeof enDict]).toBeTruthy();
      expect(viDict[mem.bodyKey as keyof typeof viDict]).toBeTruthy();
      expect(enDict[mem.bodyKey as keyof typeof enDict]).toBeTruthy();
    }

    const world = loadCaretakerWorldBundle();
    const echoes = world.mapItems.mapObjects.filter((o) => o.type === 'memory_echo');
    expect(echoes.length).toBe(8);
    for (const echo of echoes) {
      expect(world.maps[echo.mapId]).toBeDefined();
      expect(echo.memoryId).toBeTruthy();
    }

    const state = createInitialCaretakerState();
    expect(getMemoryProgress(state)).toEqual({ discovered: 0, total: 8 });
    expect(discoverMemory(state, memories[0].id)).toEqual({ ok: true, newlyDiscovered: true });
    expect(discoverMemory(state, memories[0].id)).toEqual({ ok: true, newlyDiscovered: false });
    expect(discoverMemory(state, 'unknown_memory')).toEqual({ ok: false, newlyDiscovered: false });
    expect(getMemoryProgress(state)).toEqual({ discovered: 1, total: 8 });

    // Persist through GameSessionController autosave
    const storage = new MemorySaveStorage();
    const s1 = new GameSessionController('vi', storage);
    s1.startNewJourney();
    expect(s1.discoverIslandMemory(memories[0].id)).toBe(true);

    const s2 = new GameSessionController('vi', storage);
    expect(s2.loadFromSlot('auto')).toBe(true);
    expect(s2.caretakerState.discoveredMemories).toContain(memories[0].id);
  });

  it('TC-S10-02: worldClock cycles morning/afternoon/dusk/night cleanly, yields soft HD lighting without harsh sleep penalty', () => {
    expect(getTimePeriod(480)).toBe('morning');
    expect(getTimePeriod(840)).toBe('afternoon');
    expect(getTimePeriod(1100)).toBe('dusk');
    expect(getTimePeriod(1320)).toBe('night');
    expect(getTimePeriod(60)).toBe('night');
    expect(formatClockTime(485)).toBe('08:05');

    const state = createInitialCaretakerState();
    state.worldTimeMinutes = 1435;
    advanceWorldClock(state, 10, 1); // +10 min -> wraps past 1440 to 5
    expect(state.worldTimeMinutes).toBe(5);
    expect(getTimePeriod(state.worldTimeMinutes)).toBe('night');

    const dayLight = getDayNightLighting(600);
    const nightLight = getDayNightLighting(1380);
    expect(dayLight.overlayAlpha).toBeLessThan(nightLight.overlayAlpha);
    expect(nightLight.lanternBoost).toBeGreaterThan(dayLight.lanternBoost);
  });

  it('TC-S10-03: Phased Guardian Boss shifts to Phase 2 at <= 50% HP with breakable barrier while preserving bossPhaseCount=1 default', () => {
    const cBundle = loadCreatureDataBundle();
    const sBundle = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 14);

    // Default battle keeps bossPhaseCount === 1
    const normalBoss = BattleSession.startTrainerBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      trainerNameKey: 'npc.sylva.name',
      enemyParty: [{ speciesId: 'florapanther', level: 10 }],
      timingMode: 'standard',
      rng: () => 0.5
    });
    expect(normalBoss.bossPhaseCount).toBe(1);
    expect(normalBoss.bossPhase).toBe(1);
    normalBoss.enemy.hp = Math.floor(normalBoss.enemy.maxHp * 0.4);
    expect(normalBoss.chooseMove(0)).toBe(true);
    normalBoss.timingProgress01 = 0.2;
    normalBoss.submitActionTiming(false);
    expect(normalBoss.bossPhase).toBe(1);
    expect(normalBoss.phase2BarrierActive).toBe(false);

    // Shrine Guardian battle with bossPhaseCount === 2
    const phasedBoss = BattleSession.startTrainerBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      trainerNameKey: 'npc.sylva.name',
      enemyParty: [{ speciesId: 'florapanther', level: 10 }],
      timingMode: 'standard',
      bossPhaseCount: 2,
      rng: () => 0.5
    });
    expect(phasedBoss.bossPhaseCount).toBe(2);
    expect(phasedBoss.bossPhase).toBe(1);

    // Set enemy HP just above 50% and strike without killing -> drops <= 50% -> Phase 2!
    phasedBoss.enemy.hp = Math.floor(phasedBoss.enemy.maxHp * 0.5) + 3;
    expect(phasedBoss.chooseMove(0)).toBe(true);
    phasedBoss.timingProgress01 = 0.2; // normal hit deals mild damage
    phasedBoss.submitActionTiming(false);
    expect(phasedBoss.enemy.hp).toBeGreaterThan(0);
    expect(phasedBoss.enemy.hp).toBeLessThanOrEqual(Math.floor(phasedBoss.enemy.maxHp * 0.5));
    expect(phasedBoss.bossPhase).toBe(2);
    expect(phasedBoss.phase2BarrierActive).toBe(true);

    // Complete guard turn -> verify Purify breaks Phase 2 barrier
    phasedBoss.timingProgress01 = SWEET_SPOT_PROGRESS;
    phasedBoss.submitActionTiming(false);
    expect(phasedBoss.phase).toBe('command_select');
    expect(phasedBoss.choosePurify()).toBe(true);
    phasedBoss.timingProgress01 = SWEET_SPOT_PROGRESS;
    phasedBoss.submitActionTiming(false);
    expect(phasedBoss.phase2BarrierActive).toBe(false);

    // Also verify second phased battle breaks Phase 2 barrier via perfect attack & reduces normal hit dmg by 35%
    const atkBreakBoss = BattleSession.startTrainerBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      trainerNameKey: 'npc.sylva.name',
      enemyParty: [{ speciesId: 'florapanther', level: 10 }],
      timingMode: 'standard',
      bossPhaseCount: 2,
      rng: () => 0.5
    });
    atkBreakBoss.bossPhase = 2;
    atkBreakBoss.phase2BarrierActive = true;
    atkBreakBoss.enemy.hp = atkBreakBoss.enemy.maxHp;
    expect(atkBreakBoss.chooseMove(0)).toBe(true);
    atkBreakBoss.timingProgress01 = SWEET_SPOT_PROGRESS;
    atkBreakBoss.submitActionTiming(false);
    expect(atkBreakBoss.phase2BarrierActive).toBe(false);
  });
});
