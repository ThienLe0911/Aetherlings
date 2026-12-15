import { describe, expect, test } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import {
  BattleSession,
  evaluateActionTiming,
  SWEET_SPOT_PROGRESS
} from '../../src/domain/battleEngine';
import {
  BEFRIEND_FOOD_ITEM_IDS,
  createInitialCaretakerState,
  feedCreature,
  getFavoriteFoodForElement,
  observeSpecies
} from '../../src/domain/befriendSystem';
import { RosterManager } from '../../src/domain/creatureProgression';
import { loadCreatureDataBundle, loadStarterVillageBundle } from '../../src/domain/dataLoader';
import { parseAndValidateSaveJson, validateSaveDataV1 } from '../../src/domain/saveSystem';

describe('Slice 8 — Befriending, Observation Journal & Battle Purify', () => {
  test('TC-S8-01: SaveDataV1 accepts legacy saves without caretakerState, preserves caretakerState roundtrip & rejects malformed', () => {
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.45);
    session.tick(0.45);

    const legacyRaw = JSON.parse(session.exportSaveJson()) as Record<string, unknown>;
    delete legacyRaw.caretakerState;
    expect(validateSaveDataV1(legacyRaw).valid).toBe(true);

    const caretaker = createInitialCaretakerState();
    caretaker.observedSpecies.push('breezeling');
    caretaker.creatureBonds['breezeling'] = 60;
    const validWithCaretaker = { ...legacyRaw, caretakerState: caretaker };
    expect(validateSaveDataV1(validWithCaretaker).valid).toBe(true);

    const badCaretaker = structuredClone(validWithCaretaker);
    badCaretaker.caretakerState.creatureBonds = { breezeling: -10 };
    expect(validateSaveDataV1(badCaretaker).valid).toBe(false);
  });

  test('TC-S8-02: Observing & feeding gentle Aetherlings increases bond (+25 base / +50 favorite) & recruits at 100 bond', () => {
    const cBundle = loadCreatureDataBundle();
    const sBundle = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 5);
    const state = createInitialCaretakerState();

    const obs = observeSpecies('breezeling', 'foraging', state);
    expect(obs.newlyObserved).toBe(true);
    expect(state.observedSpecies).toContain('breezeling');
    const favFood = getFavoriteFoodForElement('grass');
    expect(BEFRIEND_FOOD_ITEM_IDS.length).toBeGreaterThanOrEqual(4);

    // Feed mossbun (grass) with non-favorite food -> +25 bond, consumes 1 item
    const inv: Record<string, number> = { star_biscuit: 2, [favFood]: 2 };
    const r1 = feedCreature({
      speciesId: 'mossbun',
      level: 8,
      primaryElement: 'grass',
      itemId: 'star_biscuit',
      inventory: inv,
      state,
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items
    });
    expect(r1.ok).toBe(true);
    expect(r1.isFavorite).toBe(false);
    expect(r1.bondAfter).toBe(25);
    expect(inv.star_biscuit).toBe(1);
    expect(r1.befriended).toBe(false);

    // Feed mossbun with favorite food twice -> +50 each -> hits 100 & recruits!
    const r2 = feedCreature({
      speciesId: 'mossbun',
      level: 8,
      primaryElement: 'grass',
      itemId: favFood,
      inventory: inv,
      state,
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items
    });
    expect(r2.isFavorite).toBe(true);
    expect(r2.bondAfter).toBe(75);
    expect(r2.befriended).toBe(false);

    const r3 = feedCreature({
      speciesId: 'mossbun',
      level: 8,
      primaryElement: 'grass',
      itemId: favFood,
      inventory: inv,
      state,
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items
    });
    expect(r3.ok).toBe(true);
    expect(r3.bondAfter).toBe(100);
    expect(r3.befriended).toBe(true);
    expect(roster.party.some((m) => m.speciesId === 'mossbun')).toBe(true);
    expect(roster.getDexEntry('mossbun').caught).toBe(true);
  });

  test('TC-S8-03: Corrupted BattleSession supports choosePurify() to 100% -> purified, blocks on Trainer, and chill timing mode', () => {
    const cBundle = loadCreatureDataBundle();
    const sBundle = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 10);

    // Check 'chill' timing mode is more forgiving than 'relaxed'
    const cmd = cBundle.moves.moves[0].actionCommand;
    expect(evaluateActionTiming(cmd.perfectWindowMs * 0.85, cmd, 'chill', 'attack')).toBe('perfect');
    expect(evaluateActionTiming(999, cmd, 'chill', 'guard')).toBe('good');

    const corruptBattle = BattleSession.startWildBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      enemySpeciesId: 'mossbun',
      enemyLevel: 7,
      timingMode: 'chill',
      isCorrupted: true
    });
    expect(corruptBattle.isCorrupted).toBe(true);
    expect(corruptBattle.purifyProgress).toBe(0);

    // Lower enemy HP slightly so Purify fills quickly, and strike sweet spot
    corruptBattle.enemy.hp = Math.max(1, Math.floor(corruptBattle.enemy.maxHp * 0.4));
    expect(corruptBattle.choosePurify()).toBe(true);
    corruptBattle.timingProgress01 = SWEET_SPOT_PROGRESS;
    corruptBattle.submitActionTiming(false);
    expect(corruptBattle.purifyProgress).toBeGreaterThanOrEqual(60);

    if (corruptBattle.phase === 'enemy_guard_timing') {
      corruptBattle.timingProgress01 = SWEET_SPOT_PROGRESS;
      corruptBattle.submitActionTiming(false);
    }

    if (corruptBattle.phase === 'command_select') {
      expect(corruptBattle.choosePurify()).toBe(true);
      corruptBattle.timingProgress01 = SWEET_SPOT_PROGRESS;
      corruptBattle.submitActionTiming(false);
    }

    expect(corruptBattle.purifyProgress).toBe(100);
    expect(corruptBattle.phase).toBe('purified');
    expect(corruptBattle.checkBattleResolution()).toBe('purified');

    // Non-corrupted trainer battle rejects choosePurify cleanly without consuming turn
    const trainerBattle = BattleSession.startTrainerBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      trainerNameKey: 'npc.scout_huy.name',
      enemyParty: [{ speciesId: 'aquafin', level: 6 }],
      timingMode: 'standard'
    });
    expect(trainerBattle.choosePurify()).toBe(false);
    expect(trainerBattle.phase).toBe('command_select');
  });

  test('TC-S8-04: GameSessionController integrates Befriend modal & Export/Import persistence', () => {
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.45);
    session.tick(0.45);
    session.sim.inventory.star_biscuit = 3;
    session.switchToMap('emerald_meadow', 12, 10, 'right');

    const gentle = session.roaming.getStates().find((c) => c.temperament === 'gentle');
    expect(gentle).toBeDefined();
    session.sim.setPlayerPositionPx(gentle!.x - 12, gentle!.y, 'right');
    session.tick(0.016, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: true,
      settingsPressed: false
    });
    expect(session.getBefriendTarget()?.speciesId).toBe(gentle!.speciesId);

    const obsRes = session.observeActiveBefriendTarget();
    expect(obsRes).not.toBeNull();
    const json = session.exportSaveJson();
    const parsed = parseAndValidateSaveJson(json);
    expect(parsed.valid).toBe(true);
    if (parsed.valid) {
      expect(parsed.data.caretakerState?.observedSpecies).toContain(gentle!.speciesId);
    }
  });
});
