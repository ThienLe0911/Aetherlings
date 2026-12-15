import fs from 'node:fs';
import path from 'node:path';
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
  findIslandMemory,
  getMemoryProgress,
  listIslandMemories
} from '../../src/domain/memoryJournal';
import { OverworldSimulation } from '../../src/domain/overworldSim';
import { validateSaveDataV1 } from '../../src/domain/saveSystem';
import { CollisionType, type Direction } from '../../src/domain/types';
import {
  advanceWorldClock,
  cycleWeatherForPeriod,
  formatClockTime,
  getDayNightLighting,
  getTimePeriod,
  normalizeWorldMinutes
} from '../../src/domain/worldClock';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

const IDLE_INPUT = {
  moveX: 0,
  moveY: 0,
  dash: false,
  jumpPressed: false,
  interactPressed: false,
  settingsPressed: false
};

describe('Independent QA Edge & Negative Cases — Slice 10 (AC-S10-01..AC-S10-04)', () => {
  it('TC-QA-S10-01 (AC-S10-01): 8 memory_echo_01..08 sit on 8 valid maps without overlaps, are reachable, and discoverMemory/getMemoryProgress resist invalid/duplicate inputs', () => {
    const memories = listIslandMemories();
    expect(memories).toHaveLength(8);

    const world = loadCaretakerWorldBundle();
    const echoes = world.mapItems.mapObjects.filter((o) => o.type === 'memory_echo');
    expect(echoes).toHaveLength(8);

    const echoUids = new Set(echoes.map((e) => e.uid));
    const echoMapIds = new Set(echoes.map((e) => e.mapId));
    expect(echoUids.size).toBe(8);
    expect(echoMapIds.size).toBe(8);
    for (let i = 1; i <= 8; i++) {
      expect(echoUids.has(`memory_echo_0${i}`)).toBe(true);
    }

    const dirs: Array<{ dx: number; dy: number; facing: Direction }> = [
      { dx: 0, dy: 1, facing: 'up' },
      { dx: 0, dy: -1, facing: 'down' },
      { dx: 1, dy: 0, facing: 'left' },
      { dx: -1, dy: 0, facing: 'right' }
    ];

    for (const mem of memories) {
      expect(mem.id).toBeTruthy();
      expect(viDict[mem.titleKey as keyof typeof viDict]).toBeTruthy();
      expect(enDict[mem.titleKey as keyof typeof enDict]).toBeTruthy();
      expect(viDict[mem.bodyKey as keyof typeof viDict]).toBeTruthy();
      expect(enDict[mem.bodyKey as keyof typeof enDict]).toBeTruthy();
      expect(viDict[mem.regionKey as keyof typeof viDict]).toBeTruthy();
      expect(enDict[mem.regionKey as keyof typeof enDict]).toBeTruthy();
      expect(findIslandMemory(mem.id)).toEqual(mem);

      const map = world.maps[mem.mapId];
      expect(map, `Missing map ${mem.mapId}`).toBeDefined();

      const echo = echoes.find((e) => e.memoryId === mem.id);
      expect(echo, `Missing memory_echo for ${mem.id}`).toBeDefined();
      expect(echo!.mapId).toBe(mem.mapId);

      // Bounds check
      expect(echo!.x).toBeGreaterThanOrEqual(0);
      expect(echo!.x).toBeLessThan(map.width);
      expect(echo!.y).toBeGreaterThanOrEqual(0);
      expect(echo!.y).toBeLessThan(map.height);

      // No overlap with portals, NPCs, or other mapObjects on the same map
      for (const portal of map.portals) {
        expect(
          portal.x === echo!.x && portal.y === echo!.y,
          `${echo!.uid} overlaps portal ${portal.id} on ${map.id}`
        ).toBe(false);
      }
      for (const npc of map.npcs) {
        expect(
          npc.x === echo!.x && npc.y === echo!.y,
          `${echo!.uid} overlaps NPC ${npc.id} on ${map.id}`
        ).toBe(false);
      }
      for (const other of world.mapItems.mapObjects) {
        if (other.mapId !== map.id || other.uid === echo!.uid) continue;
        expect(
          other.x === echo!.x && other.y === echo!.y,
          `${echo!.uid} overlaps mapObject ${other.uid} on ${map.id}`
        ).toBe(false);
      }

      // Check dialogueKeys exist in both VI and EN
      const dKeys = echo!.dialogueKeys ?? [];
      expect(dKeys.length).toBeGreaterThanOrEqual(1);
      for (const k of dKeys) {
        expect(viDict[k as keyof typeof viDict], `Missing vi key ${k}`).toBeTruthy();
        expect(enDict[k as keyof typeof enDict], `Missing en key ${k}`).toBeTruthy();
      }

      // At least one adjacent walkable tile allows interaction in OverworldSimulation
      let reachableAndInteractable = false;
      for (const d of dirs) {
        const ax = echo!.x + d.dx;
        const ay = echo!.y + d.dy;
        if (ax < 0 || ax >= map.width || ay < 0 || ay >= map.height) continue;
        const col = map.layers.collision[ay * map.width + ax];
        if (col !== CollisionType.WALKABLE) continue;

        const sim = new OverworldSimulation(map, world.mapItems.mapObjects);
        sim.loadMap(map, world.mapItems.mapObjects, ax, ay, d.facing);
        const events = sim.step(0.016, { ...IDLE_INPUT, interactPressed: true });
        if (
          events.some((e) => e.type === 'memory_echo_interacted' && e.memoryId === mem.id)
        ) {
          reachableAndInteractable = true;
          expect(sim.dialogue.isOpen()).toBe(true);
          break;
        }
      }
      expect(
        reachableAndInteractable,
        `${echo!.uid} on ${map.id} (${echo!.x}, ${echo!.y}) has no reachable walkable adjacent tile`
      ).toBe(true);
    }

    // Negative & deduplication tests for discoverMemory & getMemoryProgress
    const state = createInitialCaretakerState();
    expect(discoverMemory(state, '')).toEqual({ ok: false, newlyDiscovered: false });
    expect(discoverMemory(state, 'non_existent_memory')).toEqual({
      ok: false,
      newlyDiscovered: false
    });
    expect(discoverMemory(state, '__proto__')).toEqual({ ok: false, newlyDiscovered: false });
    expect(discoverMemory(state, 'constructor')).toEqual({ ok: false, newlyDiscovered: false });
    expect(findIslandMemory('__proto__')).toBeNull();
    expect(state.discoveredMemories).toEqual([]);

    const firstId = memories[0].id;
    expect(discoverMemory(state, firstId)).toEqual({ ok: true, newlyDiscovered: true });
    expect(discoverMemory(state, firstId)).toEqual({ ok: true, newlyDiscovered: false });
    expect(discoverMemory(state, firstId)).toEqual({ ok: true, newlyDiscovered: false });
    expect(state.discoveredMemories).toEqual([firstId]);

    // Foreign/duplicate ids in discoveredMemories must not inflate count beyond valid 0..8
    state.discoveredMemories.push('foreign_bogus_id', '__proto__', firstId);
    expect(getMemoryProgress(state)).toEqual({ discovered: 1, total: 8 });

    for (const mem of memories) {
      discoverMemory(state, mem.id);
    }
    expect(getMemoryProgress(state)).toEqual({ discovered: 8, total: 8 });
  });

  it('TC-QA-S10-02 (AC-S10-02): worldClock handles NaN/Infinity/negative wraps, exact 4-period boundaries, lighting order & weather roll clamping', () => {
    // normalizeWorldMinutes edge cases
    expect(normalizeWorldMinutes(Number.NaN)).toBe(480);
    expect(normalizeWorldMinutes(Number.POSITIVE_INFINITY)).toBe(480);
    expect(normalizeWorldMinutes(Number.NEGATIVE_INFINITY)).toBe(480);
    expect(normalizeWorldMinutes(-60)).toBe(1380);
    expect(normalizeWorldMinutes(1440)).toBe(0);
    expect(normalizeWorldMinutes(2900)).toBe(20);

    // formatClockTime boundaries
    expect(formatClockTime(0)).toBe('00:00');
    expect(formatClockTime(1439)).toBe('23:59');
    expect(formatClockTime(1440)).toBe('00:00');
    expect(formatClockTime(-60)).toBe('23:00');
    expect(formatClockTime(Number.NaN)).toBe('08:00');

    // Exact 4-period boundary transitions
    expect(getTimePeriod(0)).toBe('night');
    expect(getTimePeriod(359)).toBe('night');
    expect(getTimePeriod(360)).toBe('morning');
    expect(getTimePeriod(719)).toBe('morning');
    expect(getTimePeriod(720)).toBe('afternoon');
    expect(getTimePeriod(1049)).toBe('afternoon');
    expect(getTimePeriod(1050)).toBe('dusk');
    expect(getTimePeriod(1199)).toBe('dusk');
    expect(getTimePeriod(1200)).toBe('night');
    expect(getTimePeriod(1439)).toBe('night');

    // advanceWorldClock must ignore dtSeconds <= 0, NaN, Infinity, or rate <= 0
    const state = createInitialCaretakerState();
    state.worldTimeMinutes = 1195;
    expect(advanceWorldClock(state, 0)).toBe('dusk');
    expect(state.worldTimeMinutes).toBe(1195);
    expect(advanceWorldClock(state, -10)).toBe('dusk');
    expect(state.worldTimeMinutes).toBe(1195);
    expect(advanceWorldClock(state, Number.NaN)).toBe('dusk');
    expect(state.worldTimeMinutes).toBe(1195);
    expect(advanceWorldClock(state, Number.POSITIVE_INFINITY)).toBe('dusk');
    expect(state.worldTimeMinutes).toBe(1195);
    expect(advanceWorldClock(state, 10, 0)).toBe('dusk');
    expect(state.worldTimeMinutes).toBe(1195);

    // Advance across midnight -> no negative penalty, clean wrap
    expect(advanceWorldClock(state, 250, 1)).toBe('night');
    expect(state.worldTimeMinutes).toBe(5);

    // Day/night lighting across all 4 periods
    const morning = getDayNightLighting(480);
    const afternoon = getDayNightLighting(840);
    const dusk = getDayNightLighting(1100);
    const night = getDayNightLighting(1320);

    expect(morning.period).toBe('morning');
    expect(afternoon.period).toBe('afternoon');
    expect(dusk.period).toBe('dusk');
    expect(night.period).toBe('night');

    expect(night.overlayAlpha).toBeGreaterThan(dusk.overlayAlpha);
    expect(dusk.overlayAlpha).toBeGreaterThan(morning.overlayAlpha);
    expect(morning.overlayAlpha).toBeGreaterThan(afternoon.overlayAlpha);
    expect(night.lanternBoost).toBeGreaterThan(dusk.lanternBoost);
    expect(dusk.lanternBoost).toBeGreaterThan(morning.lanternBoost);
    expect(morning.lanternBoost).toBeGreaterThan(afternoon.lanternBoost);

    for (const light of [morning, afternoon, dusk, night]) {
      expect(light.overlayColor).toMatch(/^#[0-9a-fA-F]{6}$/);
    }

    // Weather roll clamping at < 0 and >= 1
    const validWeathers = new Set(['clear', 'breeze', 'light_rain', 'firefly_mist']);
    for (const period of ['morning', 'afternoon', 'dusk', 'night'] as const) {
      for (const roll of [-5, -0.001, 0, 0.5, 1, 1.5, 999]) {
        const w = cycleWeatherForPeriod(period, roll);
        expect(validWeathers.has(w)).toBe(true);
      }
      expect(cycleWeatherForPeriod(period, 1)).toBe('clear');
      expect(cycleWeatherForPeriod(period, 5)).toBe('clear');
    }
    expect(cycleWeatherForPeriod('night', -1)).toBe('firefly_mist');
    expect(cycleWeatherForPeriod('dusk', -1)).toBe('breeze');
    expect(cycleWeatherForPeriod('morning', -1)).toBe('breeze');
  });

  it('TC-QA-S10-03 (AC-S10-03): Phased Boss triggers ONLY on final party member >0 & <=50% HP, reduces normal hits by 35%, breaks on good/perfect/purify, and never traps lethal blows or non-barrier purify', () => {
    const cBundle = loadCreatureDataBundle();
    const sBundle = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 18);

    // 1. Multi-enemy Shrine Guardian battle (3 enemies) with bossPhaseCount: 2
    const guardian = BattleSession.startTrainerBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      trainerNameKey: 'npc.sylva.name',
      enemyParty: [
        { speciesId: 'briarhare', level: 8 },
        { speciesId: 'sporecap', level: 8 },
        { speciesId: 'florapanther', level: 10 }
      ],
      timingMode: 'standard',
      bossPhaseCount: 2,
      rng: () => 0.5
    });

    // Enemy 0: drop <= 50% (>0) MUST NOT activate Phase 2
    expect(guardian.enemy.speciesId).toBe('briarhare');
    guardian.enemy.maxHp = 200;
    guardian.enemy.hp = 101;
    expect(guardian.chooseBasicStrike()).toBe(true);
    guardian.timingProgress01 = 0.1; // normal grade -> gentle hit leaving HP > 0 & <= 50%
    guardian.submitActionTiming(false);
    expect(guardian.enemy.hp).toBeGreaterThan(0);
    expect(guardian.enemy.hp).toBeLessThanOrEqual(100);
    expect(guardian.bossPhase).toBe(1);
    expect(guardian.phase2BarrierActive).toBe(false);
    // Purify must be rejected when neither corrupted nor barrier active (and not lose turn)
    guardian.timingProgress01 = SWEET_SPOT_PROGRESS;
    guardian.submitActionTiming(false);
    expect(guardian.phase).toBe('command_select');
    expect(guardian.choosePurify()).toBe(false);
    expect(guardian.phase).toBe('command_select');

    // Defeat enemy 0 -> advances to enemy 1
    guardian.enemy.hp = 1;
    expect(guardian.chooseBasicStrike()).toBe(true);
    guardian.timingProgress01 = SWEET_SPOT_PROGRESS;
    guardian.submitActionTiming(false);
    expect(guardian.enemy.speciesId).toBe('sporecap');
    expect(guardian.phase).toBe('command_select');

    // Enemy 1: drop <= 50% (>0) MUST STILL NOT activate Phase 2
    guardian.enemy.maxHp = 200;
    guardian.enemy.hp = 101;
    expect(guardian.chooseBasicStrike()).toBe(true);
    guardian.timingProgress01 = 0.1;
    guardian.submitActionTiming(false);
    expect(guardian.enemy.hp).toBeGreaterThan(0);
    expect(guardian.enemy.hp).toBeLessThanOrEqual(100);
    expect(guardian.bossPhase).toBe(1);
    expect(guardian.phase2BarrierActive).toBe(false);

    // Defeat enemy 1 -> advances to enemy 2 (final Guardian)
    guardian.timingProgress01 = SWEET_SPOT_PROGRESS;
    guardian.submitActionTiming(false);
    guardian.enemy.hp = 1;
    expect(guardian.chooseBasicStrike()).toBe(true);
    guardian.timingProgress01 = SWEET_SPOT_PROGRESS;
    guardian.submitActionTiming(false);
    expect(guardian.enemy.speciesId).toBe('florapanther');
    expect(guardian.bossPhase).toBe(1);

    // Enemy 2 (final): drop <= 50% (>0) MUST trigger Phase 2 + Barrier!
    guardian.enemy.maxHp = 200;
    guardian.enemy.hp = 101;
    expect(guardian.chooseBasicStrike()).toBe(true);
    guardian.timingProgress01 = 0.1;
    guardian.submitActionTiming(false);
    expect(guardian.enemy.hp).toBeGreaterThan(0);
    expect(guardian.enemy.hp).toBeLessThanOrEqual(100);
    expect(guardian.bossPhase).toBe(2);
    expect(guardian.phase2BarrierActive).toBe(true);
    expect(guardian.lastLog.key).toBe('battle.boss_phase2_shift');

    // Complete enemy guard turn
    guardian.timingProgress01 = SWEET_SPOT_PROGRESS;
    guardian.submitActionTiming(false);
    expect(guardian.phase).toBe('command_select');

    // Compare normal attack damage WITH barrier vs WITHOUT barrier (same setup)
    const baselineNoBarrier = BattleSession.startTrainerBattle({
      roster: new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 18),
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      trainerNameKey: 'npc.sylva.name',
      enemyParty: [{ speciesId: 'florapanther', level: 10 }],
      timingMode: 'standard',
      bossPhaseCount: 2,
      rng: () => 0.5
    });
    baselineNoBarrier.enemy.hp = 500;
    baselineNoBarrier.enemy.maxHp = 500;
    expect(baselineNoBarrier.chooseBasicStrike()).toBe(true);
    baselineNoBarrier.timingProgress01 = 0.1; // normal
    const unreducedRes = baselineNoBarrier.submitActionTiming(false);
    expect(unreducedRes.grade).toBe('normal');

    guardian.enemy.hp = 500;
    guardian.enemy.maxHp = 500;
    expect(guardian.chooseBasicStrike()).toBe(true);
    guardian.timingProgress01 = 0.1; // normal while barrier active
    const reducedRes = guardian.submitActionTiming(false);
    expect(reducedRes.grade).toBe('normal');
    expect(reducedRes.damage).toBe(Math.max(1, Math.floor(unreducedRes.damage * 0.65)));
    expect(guardian.phase2BarrierActive).toBe(true); // normal hit does NOT break barrier

    // Complete guard turn -> test 'good' Action Command breaks barrier!
    guardian.timingProgress01 = SWEET_SPOT_PROGRESS;
    guardian.submitActionTiming(false);
    expect(guardian.chooseBasicStrike()).toBe(true);
    const cmd = guardian.getActiveTimingCommand();
    const targetOffsetMs = (cmd.perfectWindowMs + cmd.goodWindowMs) * 0.25;
    guardian.timingProgress01 = SWEET_SPOT_PROGRESS - targetOffsetMs / cmd.approachDurationMs;
    const expectedOffset = Math.abs(guardian.timingProgress01 - SWEET_SPOT_PROGRESS) * cmd.approachDurationMs;
    expect(expectedOffset).toBeGreaterThan(cmd.perfectWindowMs * 0.5);
    expect(expectedOffset).toBeLessThanOrEqual(cmd.goodWindowMs * 0.5);
    const goodRes = guardian.submitActionTiming(false);
    expect(goodRes.grade).toBe('good');
    expect(guardian.phase2BarrierActive).toBe(false);

    // Also verify 'perfect' Action Command breaks barrier on a separate phased boss
    const perfectBoss = BattleSession.startTrainerBattle({
      roster: new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 18),
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      trainerNameKey: 'npc.sylva.name',
      enemyParty: [{ speciesId: 'florapanther', level: 10 }],
      timingMode: 'standard',
      bossPhaseCount: 2,
      rng: () => 0.5
    });
    perfectBoss.enemy.maxHp = 200;
    perfectBoss.enemy.hp = 101;
    expect(perfectBoss.chooseBasicStrike()).toBe(true);
    perfectBoss.timingProgress01 = 0.1;
    perfectBoss.submitActionTiming(false);
    expect(perfectBoss.phase2BarrierActive).toBe(true);
    perfectBoss.timingProgress01 = SWEET_SPOT_PROGRESS;
    perfectBoss.submitActionTiming(false);
    expect(perfectBoss.chooseBasicStrike()).toBe(true);
    perfectBoss.timingProgress01 = SWEET_SPOT_PROGRESS;
    const perfectRes = perfectBoss.submitActionTiming(false);
    expect(perfectRes.grade).toBe('perfect');
    expect(perfectBoss.phase2BarrierActive).toBe(false);

    // Once barrier is broken, choosePurify() MUST return false (no turn loss)
    guardian.timingProgress01 = SWEET_SPOT_PROGRESS;
    guardian.submitActionTiming(false);
    expect(guardian.phase).toBe('command_select');
    expect(guardian.choosePurify()).toBe(false);
    expect(guardian.phase).toBe('command_select');

    // 2. Lethal blow on Phase 1 final boss (HP drops straight to 0) -> wins cleanly without Phase 2 trap
    const overleveledRoster = new RosterManager(
      cBundle.creatures.creatures,
      cBundle.moves.moves,
      'pyrokit',
      35
    );
    const oneShotBoss = BattleSession.startTrainerBattle({
      roster: overleveledRoster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      trainerNameKey: 'npc.sylva.name',
      enemyParty: [{ speciesId: 'briarhare', level: 3 }],
      timingMode: 'standard',
      bossPhaseCount: 2,
      rng: () => 0.5
    });
    expect(oneShotBoss.chooseMove(0)).toBe(true);
    oneShotBoss.timingProgress01 = SWEET_SPOT_PROGRESS;
    oneShotBoss.submitActionTiming(false);
    expect(oneShotBoss.enemy.hp).toBe(0);
    expect(oneShotBoss.phase).toBe('victory');
    expect(oneShotBoss.bossPhase).toBe(1);
    expect(oneShotBoss.phase2BarrierActive).toBe(false);
  });

  it('TC-QA-S10-04 (AC-S10-01, AC-S10-03, AC-S10-04, BR-01): pure domain isolation, XSS-safe UI, VI/EN symmetry, Save validation & GameSessionController integration', () => {
    const rootDir = path.resolve(__dirname, '../..');

    // 1. memoryJournal.ts & worldClock.ts must be 100% pure (no UI/engine/app imports or DOM globals)
    for (const rel of ['src/domain/memoryJournal.ts', 'src/domain/worldClock.ts']) {
      const code = fs.readFileSync(path.join(rootDir, rel), 'utf-8');
      expect(code, `${rel} imports UI/engine/app`).not.toMatch(/from\s+['"]\.\.\/(ui|engine|app)/);
      expect(code, `${rel} references DOM globals`).not.toMatch(
        /\b(document|window|localStorage|HTMLElement|innerHTML)\b/
      );
    }

    // 2. companionMenu.ts (tab memories) & victoryModal.ts must remain XSS-safe (createElement + textContent only)
    const companionCode = fs.readFileSync(path.join(rootDir, 'src/ui/companionMenu.ts'), 'utf-8');
    const memoriesMethodMatch = companionCode.match(
      /private renderMemoriesTab\(\): void \{[\s\S]*?\n  \}/
    );
    expect(memoriesMethodMatch).not.toBeNull();
    expect(memoriesMethodMatch![0]).not.toMatch(
      /\b(innerHTML|outerHTML|insertAdjacentHTML|eval\s*\(|new\s+Function)\b/
    );
    expect(memoriesMethodMatch![0]).toContain('createElement');
    expect(memoriesMethodMatch![0]).toContain('textContent');

    const victoryCode = fs.readFileSync(path.join(rootDir, 'src/ui/victoryModal.ts'), 'utf-8');
    expect(victoryCode).not.toMatch(
      /\b(innerHTML|outerHTML|insertAdjacentHTML|eval\s*\(|new\s+Function)\b/
    );
    expect(victoryCode).toContain('createElement');
    expect(victoryCode).toContain('textContent');

    // 3. vi.json & en.json 100% symmetric keys with non-empty values
    const viKeys = Object.keys(viDict).sort();
    const enKeys = Object.keys(enDict).sort();
    expect(viKeys).toEqual(enKeys);
    for (const key of viKeys) {
      expect(typeof viDict[key as keyof typeof viDict]).toBe('string');
      expect((viDict[key as keyof typeof viDict] as string).trim().length).toBeGreaterThan(0);
      expect((enDict[key as keyof typeof enDict] as string).trim().length).toBeGreaterThan(0);
    }
    for (const requiredKey of [
      'menu.tab_memories',
      'memory.journal_progress',
      'memory.locked_title',
      'memory.locked_hint',
      'memory.discovered_toast',
      'memory.victory_chip',
      'battle.boss_phase2_badge',
      'battle.boss_phase2_label',
      'battle.boss_phase2_shift',
      'battle.barrier_broken'
    ]) {
      expect(viDict[requiredKey as keyof typeof viDict]).toBeTruthy();
      expect(enDict[requiredKey as keyof typeof enDict]).toBeTruthy();
    }

    // 4. GameSessionController integration: touching memory_echo updates discoveredMemories + autosaves,
    //    worldClock advances cleanly on tick without penalty, and all 4 Shrine Guardians get bossPhaseCount === 2
    const startCleanSession = () => {
      const s = new GameSessionController('vi', new MemorySaveStorage());
      s.startNewJourney();
      s.tick(0.4, IDLE_INPUT);
      s.tick(0.4, IDLE_INPUT);
      s.chooseStarter('pyrokit');
      return s;
    };

    const session = startCleanSession();
    expect(session.getScreen()).toBe('overworld');

    // Touch memory_echo_01 in starter_village at (14, 9) from (14, 10) facing up
    session.switchToMap('starter_village', 14, 10, 'up');
    const memEvents = session.tick(0.016, { ...IDLE_INPUT, interactPressed: true });
    expect(memEvents.some((e) => e.type === 'memory_echo_interacted')).toBe(true);
    expect(session.sim.dialogue.isOpen()).toBe(true);
    expect(session.caretakerState.discoveredMemories).toContain('mem_01_caretaker_oath');

    // Close dialogue & verify worldTimeMinutes advances on tick without harming HP/stamina
    while (session.sim.dialogue.isOpen()) {
      session.tick(0.016, { ...IDLE_INPUT, interactPressed: true });
    }
    session.caretakerState.worldTimeMinutes = 1438;
    const hpBefore = session.roster.party[0].hp;
    session.tick(5, IDLE_INPUT); // +6 min -> wraps across midnight to 4
    expect(session.caretakerState.worldTimeMinutes).toBeLessThan(20);
    expect(session.roster.party[0].hp).toBe(hpBefore);

    // Check all 4 Shrine Guardian NPCs trigger bossPhaseCount === 2, while regular trainer gets 1
    const trainerExpectations = [
      { mapId: 'emerald_meadow', npcId: 'npc_scout_huy', expectedPhaseCount: 1 },
      { mapId: 'sylvan_shrine', npcId: 'npc_leader_sylva', expectedPhaseCount: 2 },
      { mapId: 'tidal_grotto_shrine', npcId: 'npc_leader_marina', expectedPhaseCount: 2 },
      { mapId: 'storm_summit_sanctum', npcId: 'npc_leader_volt', expectedPhaseCount: 2 },
      { mapId: 'storm_summit_sanctum', npcId: 'npc_boss_aetherion', expectedPhaseCount: 2 }
    ];
    for (const t of trainerExpectations) {
      const tSession = startCleanSession();
      const mapCfg = tSession.worldBundle.maps[t.mapId];
      const npc = mapCfg.npcs.find((n) => n.id === t.npcId);
      expect(npc, `Missing trainer ${t.npcId} on ${t.mapId}`).toBeDefined();
      tSession.switchToMap(t.mapId, npc!.x, npc!.y + 1, 'up');
      if (npc!.requiresFlagOnChallenge) {
        tSession.sim.worldFlags.add(npc!.requiresFlagOnChallenge);
      }
      tSession.tick(0.016, { ...IDLE_INPUT, interactPressed: true });
      expect(tSession.getScreen(), `${t.npcId} did not start battle`).toBe('battle');
      expect(
        tSession.battle?.bossPhaseCount,
        `${t.npcId} should have bossPhaseCount=${t.expectedPhaseCount}`
      ).toBe(t.expectedPhaseCount);
    }

    // 5. Save validation rejects corrupted Slice 10 caretakerState fields
    const validPayload = JSON.parse(session.exportSaveJson());
    expect(validateSaveDataV1(validPayload).valid).toBe(true);

    const badTime = structuredClone(validPayload);
    badTime.caretakerState.worldTimeMinutes = 1441;
    expect(validateSaveDataV1(badTime).valid).toBe(false);

    const badWeather = structuredClone(validPayload);
    badWeather.caretakerState.weatherState = 'meteor_storm';
    expect(validateSaveDataV1(badWeather).valid).toBe(false);

    const badMemories = structuredClone(validPayload);
    badMemories.caretakerState.discoveredMemories = [123];
    expect(validateSaveDataV1(badMemories).valid).toBe(false);
  });
});
