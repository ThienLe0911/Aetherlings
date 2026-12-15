import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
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
  getHabitBehaviorKey,
  observeSpecies
} from '../../src/domain/befriendSystem';
import { MAX_PARTY_SIZE, RosterManager } from '../../src/domain/creatureProgression';
import { loadCreatureDataBundle, loadStarterVillageBundle } from '../../src/domain/dataLoader';
import {
  parseAndValidateSaveJson,
  serializeSaveDataV1,
  validateSaveDataV1
} from '../../src/domain/saveSystem';
import type { ElementType, TimingMode } from '../../src/domain/types';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

const ALL_ELEMENTS: readonly ElementType[] = [
  'fire',
  'water',
  'grass',
  'electric',
  'earth',
  'aether'
];

function createValidSaveObject(): Record<string, unknown> {
  const session = new GameSessionController('vi', new MemorySaveStorage());
  session.startNewJourney();
  session.tick(0.45);
  session.tick(0.45);
  return JSON.parse(session.exportSaveJson()) as Record<string, unknown>;
}

describe('Independent QA Edge & Negative Cases — Slice 8 (AC-S8-01..AC-S8-04)', () => {
  it('TC-QA-S8-01 (AC-S8-02): observeSpecies is idempotent across repeated observations and all 6 element favorites map to valid food items', () => {
    const sBundle = loadStarterVillageBundle();
    const state = createInitialCaretakerState();

    // First observation of mossbun
    const first = observeSpecies('mossbun', 'resting', state, 'grass');
    expect(first.newlyObserved).toBe(true);
    expect(first.habitKey).toBe('befriend.habit_resting');
    expect(first.favoriteFoodId).toBe(getFavoriteFoodForElement('grass'));
    expect(state.observedSpecies).toEqual(['mossbun']);

    // Repeated observations of the same species with different behaviors MUST NOT duplicate
    const second = observeSpecies('mossbun', 'foraging', state, 'grass');
    expect(second.newlyObserved).toBe(false);
    expect(second.habitKey).toBe('befriend.habit_foraging');
    expect(state.observedSpecies).toEqual(['mossbun']);

    const third = observeSpecies('mossbun', 'wandering', state, 'grass');
    expect(third.newlyObserved).toBe(false);
    expect(third.habitKey).toBe('befriend.habit_wandering');
    expect(state.observedSpecies).toEqual(['mossbun']);

    // Observing a second distinct species adds it once without affecting existing entries
    const other = observeSpecies('breezeling', 'wandering', state, 'aether');
    expect(other.newlyObserved).toBe(true);
    expect(state.observedSpecies).toEqual(['mossbun', 'breezeling']);

    const otherRepeat = observeSpecies('breezeling', 'resting', state, 'aether');
    expect(otherRepeat.newlyObserved).toBe(false);
    expect(state.observedSpecies).toEqual(['mossbun', 'breezeling']);
    expect(new Set(state.observedSpecies).size).toBe(state.observedSpecies.length);

    // Every habit behavior key & every element favorite food must be valid
    expect(getHabitBehaviorKey('resting')).toBe('befriend.habit_resting');
    expect(getHabitBehaviorKey('foraging')).toBe('befriend.habit_foraging');
    expect(getHabitBehaviorKey('wandering')).toBe('befriend.habit_wandering');

    const itemIds = new Set(sBundle.items.items.map((i) => i.id));
    for (const foodId of BEFRIEND_FOOD_ITEM_IDS) {
      expect(itemIds.has(foodId), `Food item '${foodId}' missing from items.config.json`).toBe(
        true
      );
    }
    for (const el of ALL_ELEMENTS) {
      const fav = getFavoriteFoodForElement(el);
      expect((BEFRIEND_FOOD_ITEM_IDS as readonly string[]).includes(fav)).toBe(true);
      expect(itemIds.has(fav)).toBe(true);
    }
  });

  it('TC-QA-S8-02a (AC-S8-02): feedCreature rejects missing/zero/negative inventory & unknown species without deducting inventory or adding bond', () => {
    const cBundle = loadCreatureDataBundle();
    const sBundle = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 5);
    const state = createInitialCaretakerState();

    // 1. Missing item in inventory
    const invMissing: Record<string, number> = { honey_berry: 2 };
    const rMissing = feedCreature({
      speciesId: 'mossbun',
      level: 5,
      primaryElement: 'grass',
      itemId: 'star_biscuit',
      inventory: invMissing,
      state,
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items
    });
    expect(rMissing.ok).toBe(false);
    expect(rMissing.errorKey).toBe('befriend.no_food');
    expect(rMissing.bondDelta).toBe(0);
    expect(rMissing.befriended).toBe(false);
    expect(invMissing.honey_berry).toBe(2);
    expect(invMissing.star_biscuit).toBeUndefined();
    expect(state.creatureBonds['mossbun']).toBeUndefined();

    // 2. Item with quantity 0
    const invZero: Record<string, number> = { star_biscuit: 0 };
    const rZero = feedCreature({
      speciesId: 'mossbun',
      level: 5,
      primaryElement: 'grass',
      itemId: 'star_biscuit',
      inventory: invZero,
      state,
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items
    });
    expect(rZero.ok).toBe(false);
    expect(rZero.errorKey).toBe('befriend.no_food');
    expect(invZero.star_biscuit).toBe(0);
    expect(state.creatureBonds['mossbun']).toBeUndefined();

    // 3. Corrupted negative inventory quantity
    const invNeg: Record<string, number> = { honey_berry: -2 };
    const rNeg = feedCreature({
      speciesId: 'mossbun',
      level: 5,
      primaryElement: 'grass',
      itemId: 'honey_berry',
      inventory: invNeg,
      state,
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items
    });
    expect(rNeg.ok).toBe(false);
    expect(invNeg.honey_berry).toBe(-2);
    expect(state.creatureBonds['mossbun']).toBeUndefined();

    // 4. Unknown speciesId with valid food -> must NOT consume food
    const invUnknownSp: Record<string, number> = { honey_berry: 3 };
    const rUnknownSp = feedCreature({
      speciesId: 'non_existent_species',
      level: 5,
      primaryElement: 'grass',
      itemId: 'honey_berry',
      inventory: invUnknownSp,
      state,
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items
    });
    expect(rUnknownSp.ok).toBe(false);
    expect(invUnknownSp.honey_berry).toBe(3);
  });

  it('TC-QA-S8-02b (AC-S8-02): feedCreature rejects items outside BEFRIEND_FOOD_ITEM_IDS without deducting inventory or adding bond', () => {
    const cBundle = loadCreatureDataBundle();
    const sBundle = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 5);
    const state = createInitialCaretakerState();

    // Non-food item NOT in BEFRIEND_FOOD_ITEM_IDS (e.g. capture orb / medicine / key item / bogus item)
    for (const nonFoodId of ['aether_orb', 'revive_leaf', 'sylvan_seal', 'random_rock']) {
      const invNonFood: Record<string, number> = { [nonFoodId]: 3 };
      const rNonFood = feedCreature({
        speciesId: 'mossbun',
        level: 5,
        primaryElement: 'grass',
        itemId: nonFoodId,
        inventory: invNonFood,
        state,
        roster,
        speciesCatalog: cBundle.creatures.creatures,
        movesCatalog: cBundle.moves.moves,
        itemsCatalog: sBundle.items.items
      });
      expect(
        rNonFood.ok,
        `Non-food item '${nonFoodId}' should be rejected by feedCreature`
      ).toBe(false);
      expect(rNonFood.errorKey).toBeTruthy();
      expect(rNonFood.bondDelta).toBe(0);
      expect(invNonFood[nonFoodId]).toBe(3);
      expect(state.creatureBonds['mossbun'] ?? 0).toBe(0);
    }
  });

  it('TC-QA-S8-03 (AC-S8-02): feedCreature sends newly befriended creature to Sanctuary Box when party is at MAX_PARTY_SIZE (4), marks caught, clamps bond at 100, and applies bondMultiplier', () => {
    const cBundle = loadCreatureDataBundle();
    const sBundle = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 5);
    const state = createInitialCaretakerState();

    // Fill party up to MAX_PARTY_SIZE (4)
    expect(MAX_PARTY_SIZE).toBe(4);
    for (const spId of ['aquafin', 'verdapaw', 'sparkmite']) {
      const spec = cBundle.creatures.creatures.find((c) => c.id === spId)!;
      const dest = roster.addCapturedCreature(
        roster.createWild(spec.id, 4)
      );
      expect(dest).toBe('party');
    }
    expect(roster.party.length).toBe(MAX_PARTY_SIZE);
    expect(roster.box.length).toBe(0);
    expect(roster.getDexEntry('mossbun').caught).toBe(false);

    // Pre-seed bond = 80 and feed favorite food with 1.5x multiplier -> 80 + 75 clamps to 100
    state.creatureBonds['mossbun'] = 80;
    const favGrass = getFavoriteFoodForElement('grass'); // honey_berry
    const inv: Record<string, number> = { [favGrass]: 1 };

    const res = feedCreature({
      speciesId: 'mossbun',
      level: 9,
      primaryElement: 'grass',
      itemId: favGrass,
      inventory: inv,
      state,
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      bondMultiplier: 1.5
    });

    expect(res.ok).toBe(true);
    expect(res.isFavorite).toBe(true);
    expect(res.bondDelta).toBe(75);
    expect(res.bondAfter).toBe(100);
    expect(res.befriended).toBe(true);
    expect(res.sentToBox).toBe(true);

    // Last item removed cleanly from inventory map
    expect(inv[favGrass]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(inv, favGrass)).toBe(false);

    // Party stayed at 4, new creature went into box and was marked caught
    expect(roster.party.length).toBe(MAX_PARTY_SIZE);
    expect(roster.box.length).toBe(1);
    expect(roster.box[0].speciesId).toBe('mossbun');
    expect(roster.box[0].level).toBe(9);
    expect(roster.getDexEntry('mossbun').caught).toBe(true);

    // Bond multiplier < 1 is clamped safely to >= 1
    state.creatureBonds['breezeling'] = 0;
    const inv2: Record<string, number> = { star_biscuit: 2 };
    const res2 = feedCreature({
      speciesId: 'breezeling',
      level: 4,
      primaryElement: 'grass',
      itemId: 'star_biscuit',
      inventory: inv2,
      state,
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      bondMultiplier: 0.2
    });
    expect(res2.ok).toBe(true);
    expect(res2.bondDelta).toBe(25);
    expect(res2.bondAfter).toBe(25);
    expect(inv2.star_biscuit).toBe(1);
    expect(roster.getDexEntry('breezeling').seen).toBe(true);
    expect(roster.getDexEntry('breezeling').caught).toBe(false);
  });

  it('TC-QA-S8-04 (AC-S8-03): BattleSession choosePurify rejects non-corrupted & trainer battles, clamps purifyProgress to 100, rewards EXP/bond, and chill timing mode expands window by exact 1.85x', () => {
    const cBundle = loadCreatureDataBundle();
    const sBundle = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 10);

    // 1. Exact 1.85x timing window verification for 'chill' vs 'relaxed' vs 'standard'
    const cmd = {
      pattern: 'shrink_ring' as const,
      approachDurationMs: 700,
      goodWindowMs: 200,
      perfectWindowMs: 100,
      perfectBonusMultiplier: 1.25,
      goodBonusMultiplier: 1.12
    };
    const chillPerfectHalf = cmd.perfectWindowMs * 0.5 * 1.85; // 92.5 ms
    const chillGoodHalf = cmd.goodWindowMs * 0.5 * 1.85; // 185 ms

    expect(evaluateActionTiming(chillPerfectHalf, cmd, 'chill', 'attack')).toBe('perfect');
    expect(evaluateActionTiming(-chillPerfectHalf, cmd, 'chill', 'attack')).toBe('perfect');
    expect(evaluateActionTiming(chillPerfectHalf, cmd, 'relaxed', 'attack')).toBe('good'); // 80ms < 92.5ms
    expect(evaluateActionTiming(chillPerfectHalf, cmd, 'standard', 'attack')).toBe('good'); // 50ms < 92.5ms <= 100ms

    expect(evaluateActionTiming(chillPerfectHalf + 0.01, cmd, 'chill', 'attack')).toBe('good');
    expect(evaluateActionTiming(chillGoodHalf, cmd, 'chill', 'attack')).toBe('good');
    expect(evaluateActionTiming(chillGoodHalf, cmd, 'relaxed', 'attack')).toBe('normal'); // 160ms < 185ms
    expect(evaluateActionTiming(chillGoodHalf + 0.01, cmd, 'chill', 'attack')).toBe('normal');

    // Guard role in chill always evaluates >= 'good' even on huge offset
    expect(evaluateActionTiming(9999, cmd, 'chill', 'guard')).toBe('good');
    expect(evaluateActionTiming(0, cmd, 'chill', 'guard')).toBe('perfect');

    // 2. Non-corrupted wild battle rejects choosePurify cleanly without changing phase
    const normalWild = BattleSession.startWildBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      enemySpeciesId: 'mossbun',
      enemyLevel: 5,
      timingMode: 'chill'
    });
    expect(normalWild.isCorrupted).toBe(false);
    expect(normalWild.choosePurify()).toBe(false);
    expect(normalWild.phase).toBe('command_select');
    expect(normalWild.purifyProgress).toBe(0);

    // 2b. Trainer boss battle rejects choosePurify cleanly without losing turn
    const trainerBoss = BattleSession.startTrainerBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      trainerNameKey: 'npc.warden_linh.name',
      enemyParty: [{ speciesId: 'aquafin', level: 12 }],
      timingMode: 'chill'
    });
    expect(trainerBoss.isCorrupted).toBe(false);
    expect(trainerBoss.choosePurify()).toBe(false);
    expect(trainerBoss.phase).toBe('command_select');

    // 3. Corrupted battle: choosePurify rejected outside command_select, doesn't damage enemy, clamps at 100
    const corrupt = BattleSession.startWildBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: sBundle.items.items,
      enemySpeciesId: 'aquafin',
      enemyLevel: 6,
      timingMode: 'chill',
      isCorrupted: true
    });
    const enemyHpBefore = corrupt.enemy.hp;
    expect(corrupt.choosePurify()).toBe(true);
    expect(corrupt.phase).toBe('attack_timing');
    // Calling choosePurify again while already in attack_timing must be rejected
    expect(corrupt.choosePurify()).toBe(false);

    // At 100% HP (> 60%): normal (timedOut) purify adds round(35 * 1.0) = 35
    corrupt.submitActionTiming(true);
    expect(corrupt.purifyProgress).toBe(35);
    expect(corrupt.enemy.hp).toBe(enemyHpBefore);
    expect(corrupt.lastDamageDealt).toBe(0);
    expect(corrupt.phase).toBe('enemy_guard_timing');

    // Guard step returns to command_select
    corrupt.timingProgress01 = SWEET_SPOT_PROGRESS;
    corrupt.submitActionTiming(false);
    expect(corrupt.phase).toBe('command_select');

    // Lower enemy HP to 50% (<= 60% threshold): basePurify becomes 55; perfect -> +77
    // 35 + 77 = 112 -> must clamp to 100 and transition to 'purified' with EXP awarded
    corrupt.enemy.hp = Math.max(1, Math.floor(corrupt.enemy.maxHp * 0.5));
    expect(corrupt.choosePurify()).toBe(true);
    corrupt.timingProgress01 = SWEET_SPOT_PROGRESS;
    corrupt.submitActionTiming(false);

    expect(corrupt.purifyProgress).toBe(100);
    expect(corrupt.phase).toBe('purified');
    expect(corrupt.checkBattleResolution()).toBe('purified');
    expect(corrupt.lastExpResult).not.toBeNull();
    expect(corrupt.lastExpResult!.expAwarded).toBeGreaterThan(0);
    // Calling choosePurify after battle already ended in 'purified' must return false
    expect(corrupt.choosePurify()).toBe(false);

    // 4. GameSessionController finishBattle on 'purified' adds +40 bond (clamped to 100)
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.45);
    session.tick(0.45);
    session.caretakerState.creatureBonds['aquafin'] = 75;
    session.startWildBattle('aquafin', 5, undefined, true);
    session.battle!.enemy.hp = 1;
    for (let step = 0; step < 3 && session.battle?.phase !== 'purified'; step++) {
      if (session.battle!.phase === 'command_select') {
        expect(session.choosePurifyBattle()).toBe(true);
      }
      session.battle!.timingProgress01 = SWEET_SPOT_PROGRESS;
      session.triggerBattleTiming();
      if (session.battle?.phase === 'enemy_guard_timing') {
        session.battle.timingProgress01 = SWEET_SPOT_PROGRESS;
        session.triggerBattleTiming();
      }
    }
    expect(session.battle?.phase).toBe('purified');
    session.finishBattle();
    expect(session.getScreen()).toBe('overworld');
    expect(session.caretakerState.creatureBonds['aquafin']).toBe(100);
  });

  it('TC-QA-S8-05 (AC-S8-01): validateSaveDataV1 supports legacy saves without caretakerState, preserves chill/caretakerState, and rejects all malformed caretakerState or timingMode variants', () => {
    const baseSave = createValidSaveObject();

    // 1. Legacy v1 save without caretakerState -> valid
    const legacy = structuredClone(baseSave);
    delete legacy.caretakerState;
    expect(validateSaveDataV1(legacy).valid).toBe(true);

    // Importing legacy save into GameSessionController succeeds cleanly
    const importedSession = new GameSessionController('en', new MemorySaveStorage());
    const importRes = importedSession.importSaveJson(JSON.stringify(legacy));
    expect(importRes.ok).toBe(true);
    expect(importedSession.caretakerState.observedSpecies).toEqual([]);
    expect(importedSession.caretakerState.creatureBonds).toEqual({});

    // 2. Boundary valid caretakerState + timingMode: 'chill'
    const validChill = structuredClone(baseSave) as {
      settings: { timingMode: TimingMode };
      caretakerState: ReturnType<typeof createInitialCaretakerState>;
    };
    validChill.settings.timingMode = 'chill';
    validChill.caretakerState.creatureBonds = { mossbun: 0, pyrokit: 100 };
    validChill.caretakerState.observedSpecies = ['mossbun', 'pyrokit'];
    validChill.caretakerState.worldTimeMinutes = 1440;
    validChill.caretakerState.weatherState = 'firefly_mist';
    const roundtrip = parseAndValidateSaveJson(
      serializeSaveDataV1(validChill as unknown as Parameters<typeof serializeSaveDataV1>[0])
    );
    expect(roundtrip.valid).toBe(true);
    if (roundtrip.valid) {
      expect(roundtrip.data.settings.timingMode).toBe('chill');
      expect(roundtrip.data.caretakerState?.creatureBonds).toEqual({ mossbun: 0, pyrokit: 100 });
    }

    // 3. Invalid timingMode values
    for (const badMode of ['ultra_chill', 'easy', '', null, 123]) {
      const bad = structuredClone(baseSave) as { settings: { timingMode: unknown } };
      bad.settings.timingMode = badMode;
      expect(validateSaveDataV1(bad).valid, `timingMode=${String(badMode)} should fail`).toBe(
        false
      );
    }

    // 4. Malformed caretakerState cases
    const badPayloads: Array<[string, (c: Record<string, unknown>) => void]> = [
      ['caretakerState is null', (s) => { s.caretakerState = null; }],
      ['caretakerState is array', (s) => { s.caretakerState = []; }],
      [
        'creatureBonds is array',
        (s) => {
          (s.caretakerState as Record<string, unknown>).creatureBonds = [];
        }
      ],
      [
        'creatureBonds has > 100',
        (s) => {
          (s.caretakerState as Record<string, unknown>).creatureBonds = { mossbun: 101 };
        }
      ],
      [
        'creatureBonds has string',
        (s) => {
          (s.caretakerState as Record<string, unknown>).creatureBonds = { mossbun: '50' };
        }
      ],
      [
        'creatureBonds has NaN',
        (s) => {
          (s.caretakerState as Record<string, unknown>).creatureBonds = { mossbun: Number.NaN };
        }
      ],
      [
        'observedSpecies contains non-string',
        (s) => {
          (s.caretakerState as Record<string, unknown>).observedSpecies = ['mossbun', 42];
        }
      ],
      [
        'observedSpecies is not array',
        (s) => {
          (s.caretakerState as Record<string, unknown>).observedSpecies = 'mossbun';
        }
      ],
      [
        'discoveredMemories contains null',
        (s) => {
          (s.caretakerState as Record<string, unknown>).discoveredMemories = [null];
        }
      ],
      [
        'weatherState invalid',
        (s) => {
          (s.caretakerState as Record<string, unknown>).weatherState = 'thunderstorm';
        }
      ],
      [
        'worldTimeMinutes > 1440',
        (s) => {
          (s.caretakerState as Record<string, unknown>).worldTimeMinutes = 1441;
        }
      ],
      [
        'worldTimeMinutes < 0',
        (s) => {
          (s.caretakerState as Record<string, unknown>).worldTimeMinutes = -1;
        }
      ],
      [
        'gardenPlots growthPct > 100',
        (s) => {
          (s.caretakerState as Record<string, unknown>).gardenPlots = [
            { plotIndex: 0, seedId: null, cropId: null, growthPct: 120, watered: false }
          ];
        }
      ],
      [
        'returnWaystone invalid facing',
        (s) => {
          (s.caretakerState as Record<string, unknown>).returnWaystone = {
            mapId: 'emerald_meadow',
            x: 5,
            y: 5,
            facing: 'northeast'
          };
        }
      ],
      [
        'harvestBasket negative qty',
        (s) => {
          (s.caretakerState as Record<string, unknown>).harvestBasket = { honey_berry: -1 };
        }
      ]
    ];

    for (const [label, mutate] of badPayloads) {
      const candidate = structuredClone(baseSave);
      mutate(candidate);
      const res = validateSaveDataV1(candidate);
      expect(res.valid, `Malformed caretakerState (${label}) should fail`).toBe(false);
    }
  });

  it('TC-QA-S8-06 (AC-S8-04, Architecture): Slice 8 VI/EN i18n keys are symmetric with matching placeholders, befriendModal avoids innerHTML, and domain remains pure', () => {
    const viMap = viDict as Record<string, string>;
    const enMap = enDict as Record<string, string>;
    expect(Object.keys(viMap).sort()).toEqual(Object.keys(enMap).sort());

    const placeholders = (text: string) =>
      Array.from(text.matchAll(/\{([a-zA-Z0-9_]+)\}/g))
        .map((m) => m[1])
        .sort();

    const slice8Keys = [
      'settings.timing_chill',
      'battle.timing_chill_badge',
      'battle.btn_purify',
      'battle.purify_meter',
      'battle.log_purify_step',
      'battle.purified_success',
      'battle.purified_summary',
      'battle.purified_toast',
      'befriend.title',
      'befriend.bond_label',
      'befriend.observe_btn',
      'befriend.observed_badge',
      'befriend.unobserved_hint',
      'befriend.fav_hint',
      'befriend.habit_resting',
      'befriend.habit_foraging',
      'befriend.habit_wandering',
      'befriend.feed_btn',
      'befriend.no_food',
      'befriend.fed_favorite',
      'befriend.fed_normal',
      'befriend.recruited_toast'
    ];

    for (const key of slice8Keys) {
      expect(viMap[key]?.trim().length, `Missing VI key '${key}'`).toBeGreaterThan(0);
      expect(enMap[key]?.trim().length, `Missing EN key '${key}'`).toBeGreaterThan(0);
      expect(placeholders(viMap[key]), `Placeholder mismatch on '${key}'`).toEqual(
        placeholders(enMap[key])
      );
    }

    // XSS-safe DOM check on befriendModal.ts & purity check on befriendSystem.ts
    const befriendModalSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/ui/befriendModal.ts'),
      'utf8'
    );
    expect(befriendModalSrc).not.toMatch(/\.innerHTML\s*=/);

    const befriendDomainSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/domain/befriendSystem.ts'),
      'utf8'
    );
    expect(befriendDomainSrc).not.toMatch(
      /\b(window|document|localStorage|sessionStorage|HTMLElement|fetch)\b/
    );
  });
});
