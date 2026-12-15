import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import {
  BattleSession,
  calculateBattleDamage,
  calculateCaptureProbability,
  evaluateActionTiming
} from '../../src/domain/battleEngine';
import {
  awardExpAndProcessEvolution,
  createCreatureInstance,
  expForLevel,
  RosterManager
} from '../../src/domain/creatureProgression';
import {
  loadCreatureDataBundle,
  loadStarterVillageBundle,
  validateCreatureDataBundle,
  validateGameDataBundle
} from '../../src/domain/dataLoader';
import { getTypeMultiplier } from '../../src/domain/elementChart';
import { createI18n } from '../../src/i18n/i18n';

describe('Independent QA Edge & Negative Cases — Slice 2 (AC-S2-01..AC-S2-07)', () => {
  it('TC-QA-S2-01 (AC-S2-01): verifies atlas.json 24 creature regions, 6 elements in moves, i18n symmetry & negative schema validation', () => {
    const cBundle = loadCreatureDataBundle();
    const gBundle = loadStarterVillageBundle();
    const vi = createI18n('vi').rawDictionary();
    const en = createI18n('en').rawDictionary();

    // 100% VI/EN symmetry check
    expect(validateGameDataBundle(gBundle, vi, en).valid).toBe(true);
    expect(validateCreatureDataBundle(cBundle, vi, en).valid).toBe(true);

    // Sequential dex 1..24 and atlas region match
    const atlas = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'public/assets/sprites/atlas.json'), 'utf8')
    ) as {
      sheets: Record<string, { file: string; width: number; height: number }>;
      regions: Record<string, { sheet: string; x: number; y: number; w: number; h: number; frames: number }>;
    };

    expect(atlas.sheets.creatures_sheet).toEqual({
      file: 'creatures_sheet.png',
      width: 512,
      height: 96
    });

    const sortedDex = [...cBundle.creatures.creatures].sort((a, b) => a.dexNumber - b.dexNumber);
    expect(sortedDex.map((c) => c.dexNumber)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));

    for (const spec of sortedDex) {
      const region = atlas.regions[spec.spriteId];
      expect(region, `Missing atlas region for ${spec.spriteId}`).toBeDefined();
      expect(region.sheet).toBe('creatures_sheet.png');
      expect(region.w).toBe(32);
      expect(region.h).toBe(32);
      expect(region.frames).toBe(2);
      expect(region.x + region.w * region.frames).toBeLessThanOrEqual(512);
      expect(region.y + region.h).toBeLessThanOrEqual(96);
    }

    // All 6 elements exist in moves
    const moveElements = new Set(cBundle.moves.moves.map((m) => m.element));
    expect(moveElements).toEqual(new Set(['fire', 'water', 'grass', 'electric', 'earth', 'aether']));

    // Negative validation: duplicate dexNumber, non-positive HP, invalid evolution target, empty i18n
    const bad = loadCreatureDataBundle();
    bad.creatures.creatures[1].dexNumber = bad.creatures.creatures[0].dexNumber;
    bad.creatures.creatures[2].baseStats.hp = 0;
    bad.creatures.creatures[0].evolution = { targetId: 'ghost_species', minLevel: 15, requiredItemId: null };
    const badVi = { ...vi, [bad.creatures.creatures[3].nameKey]: '   ' };

    const report = validateCreatureDataBundle(bad, badVi, en);
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes('Duplicate dexNumber'))).toBe(true);
    expect(report.errors.some((e) => e.includes('non-positive baseStats'))).toBe(true);
    expect(report.errors.some((e) => e.includes('ghost_species'))).toBe(true);
    expect(report.errors.some((e) => e.includes(bad.creatures.creatures[3].nameKey))).toBe(true);
  });

  it('TC-QA-S2-02 (AC-S2-02): enforces status move 0 dmg, mismatched charm no-boost, min damage 1 & full 6-element chart', () => {
    const { creatures, moves } = loadCreatureDataBundle();
    const { items } = loadStarterVillageBundle();

    // 6-element key matchups
    expect(getTypeMultiplier('water', ['fire'])).toBeCloseTo(1.5, 2);
    expect(getTypeMultiplier('electric', ['water'])).toBeCloseTo(1.5, 2);
    expect(getTypeMultiplier('electric', ['earth'])).toBeCloseTo(0.67, 2);
    expect(getTypeMultiplier('earth', ['electric'])).toBeCloseTo(1.5, 2);
    expect(getTypeMultiplier('aether', ['aether'])).toBeCloseTo(1.25, 2);
    expect(getTypeMultiplier('fire', ['aether'])).toBeCloseTo(1.0, 2);

    const pyroSpec = creatures.creatures.find((c) => c.id === 'pyrokit')!;
    const mossSpec = creatures.creatures.find((c) => c.id === 'mossbun')!;
    const breezeSpec = creatures.creatures.find((c) => c.id === 'breezeling')!;

    const emberDash = moves.moves.find((m) => m.id === 'ember_dash')!;
    const quickPaw = moves.moves.find((m) => m.id === 'quick_paw')!;
    const mossShield = moves.moves.find((m) => m.id === 'moss_shield')!;

    const pyro = createCreatureInstance(pyroSpec, moves.moves, 12);
    const moss = createCreatureInstance(mossSpec, moves.moves, 12);

    // Status move must deal 0 damage
    expect(
      calculateBattleDamage(moss, mossSpec, pyro, pyroSpec, mossShield, 'perfect', 'normal', items.items)
    ).toBe(0);

    // Mismatched held charm (water boost on fire move) must NOT increase damage; matching charcoal_charm strictly increases it
    const baseDmg = calculateBattleDamage(pyro, pyroSpec, moss, mossSpec, emberDash, 'normal', 'normal', items.items);
    pyro.heldItemId = 'tidal_charm';
    const mismatchDmg = calculateBattleDamage(pyro, pyroSpec, moss, mossSpec, emberDash, 'normal', 'normal', items.items);
    expect(mismatchDmg).toBe(baseDmg);

    pyro.heldItemId = 'charcoal_charm';
    const matchDmg = calculateBattleDamage(pyro, pyroSpec, moss, mossSpec, emberDash, 'normal', 'normal', items.items);
    expect(matchDmg).toBeGreaterThan(baseDmg);

    const florapantherSpec = creatures.creatures.find((c) => c.id === 'florapanther')!;
    // Minimum damage floor === 1 when resisted + perfect guard pushes raw damage < 1
    const lv1Breeze = createCreatureInstance(breezeSpec, moves.moves, 1);
    const lv30Flora = createCreatureInstance(florapantherSpec, moves.moves, 30);
    lv30Flora.def = 300;
    expect(
      calculateBattleDamage(lv1Breeze, breezeSpec, lv30Flora, florapantherSpec, quickPaw, 'normal', 'perfect', items.items)
    ).toBe(1);
  });

  it('TC-QA-S2-03 (AC-S2-03): verifies Action Command exact window boundaries, update(5000) timeout auto-resolution & insufficient stamina guard', () => {
    const cmd = {
      pattern: 'shrink_ring' as const,
      approachDurationMs: 650,
      goodWindowMs: 200,
      perfectWindowMs: 80,
      perfectBonusMultiplier: 1.25,
      goodBonusMultiplier: 1.12
    };

    // Standard boundaries: perfectHalf=40, goodHalf=100
    expect(evaluateActionTiming(40, cmd, 'standard', 'attack')).toBe('perfect');
    expect(evaluateActionTiming(40.1, cmd, 'standard', 'attack')).toBe('good');
    expect(evaluateActionTiming(100, cmd, 'standard', 'attack')).toBe('good');
    expect(evaluateActionTiming(100.1, cmd, 'standard', 'attack')).toBe('normal');

    // Relaxed boundaries (x1.6): perfectHalf=64, goodHalf=160
    expect(evaluateActionTiming(64, cmd, 'relaxed', 'attack')).toBe('perfect');
    expect(evaluateActionTiming(64.1, cmd, 'relaxed', 'attack')).toBe('good');
    expect(evaluateActionTiming(160, cmd, 'relaxed', 'attack')).toBe('good');
    expect(evaluateActionTiming(160.1, cmd, 'relaxed', 'attack')).toBe('normal');
    expect(evaluateActionTiming(160.1, cmd, 'relaxed', 'guard')).toBe('good');

    const cBundle = loadCreatureDataBundle();
    const { items } = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 5);
    const lead = roster.party[0];

    // Insufficient stamina & invalid moveIndex checks
    const battle = BattleSession.startWildBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: items.items,
      enemySpeciesId: 'mossbun',
      enemyLevel: 5,
      timingMode: 'standard',
      rng: () => 0.5
    });

    lead.stamina = 2; // ember_dash (index 1) costs 5 STA
    expect(battle.chooseMove(1)).toBe(false);
    expect(lead.stamina).toBe(2);
    expect(battle.phase).toBe('command_select');
    expect(battle.chooseMove(-1)).toBe(false);
    expect(battle.chooseMove(9)).toBe(false);

    // Choose quick_paw (0 STA), let update(5000) timeout both attack_timing and enemy_guard_timing
    expect(battle.chooseMove(0)).toBe(true);
    expect(battle.phase).toBe('attack_timing');
    // Cannot choose move during attack_timing
    expect(battle.chooseMove(0)).toBe(false);

    battle.update(5000);
    expect(battle.lastTimingRole).toBe('attack');
    expect(battle.lastTimingGrade).toBe('normal');
    expect(battle.phase).toBe('enemy_guard_timing');

    battle.update(5000);
    expect(battle.lastTimingRole).toBe('guard');
    expect(battle.lastTimingGrade).toBe('normal');
    expect(battle.phase).toBe('command_select');

    // In relaxed mode, guard timeout auto-grades 'good'
    const relaxedRoster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 5);
    const relaxedBattle = BattleSession.startWildBattle({
      roster: relaxedRoster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: items.items,
      enemySpeciesId: 'mossbun',
      enemyLevel: 5,
      timingMode: 'relaxed',
      rng: () => 0.5
    });
    expect(relaxedBattle.chooseMove(0)).toBe(true);
    relaxedBattle.update(5000);
    expect(relaxedBattle.phase).toBe('enemy_guard_timing');
    relaxedBattle.update(5000);
    expect(relaxedBattle.lastTimingRole).toBe('guard');
    expect(relaxedBattle.lastTimingGrade).toBe('good');
    expect(relaxedBattle.phase).toBe('command_select');
  });

  it('TC-QA-S2-04 (AC-S2-04): verifies capture clamping [0.05..0.98], failed orb turn consumption, empty/invalid orb & Trainer run block', () => {
    const cBundle = loadCreatureDataBundle();
    const { items } = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves);

    const lowSpec = roster.createWild('aetherion', 25);
    expect(calculateCaptureProbability(lowSpec, 10, 0.5, 1.0)).toBe(0.05);

    const easySpec = roster.createWild('breezeling', 3);
    easySpec.hp = 1;
    easySpec.status = 'burn';
    expect(calculateCaptureProbability(easySpec, 255, 1.75, 1.0)).toBe(0.98);

    // Failed capture (rng = 0.99) consumes orb & advances to enemy_guard_timing without marking caught
    const inv: Record<string, number> = { aether_orb: 1, dew_potion: 2 };
    const wildBattle = BattleSession.startWildBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: items.items,
      enemySpeciesId: 'sparkmite',
      enemyLevel: 4,
      timingMode: 'standard',
      rng: () => 0.99
    });

    // Reject non-capture item passed as orb without consuming or changing phase
    const invalidOrbRes = wildBattle.chooseCaptureOrb('dew_potion', inv);
    expect(invalidOrbRes).toEqual({ captured: false, blockedByTrainerRule: false, sentToBox: false });
    expect(inv.dew_potion).toBe(2);
    expect(wildBattle.phase).toBe('command_select');

    // Real orb fails when rng = 0.99
    const failCapRes = wildBattle.chooseCaptureOrb('aether_orb', inv);
    expect(failCapRes).toEqual({ captured: false, blockedByTrainerRule: false, sentToBox: false });
    expect(inv.aether_orb).toBe(0);
    expect(roster.getDexEntry('sparkmite')).toEqual({ seen: true, caught: false });
    expect(wildBattle.phase).toBe('enemy_guard_timing');

    // Resolve enemy guard, then try throwing with 0 orbs remaining -> blocked cleanly
    wildBattle.update(5000);
    expect(wildBattle.phase).toBe('command_select');
    const emptyOrbRes = wildBattle.chooseCaptureOrb('aether_orb', inv);
    expect(emptyOrbRes).toEqual({ captured: false, blockedByTrainerRule: false, sentToBox: false });
    expect(wildBattle.phase).toBe('command_select');

    // Escaping wild battle works
    expect(wildBattle.chooseRun()).toBe(true);
    expect(wildBattle.phase).toBe('escaped');

    // Escaping Trainer battle MUST return false & remain in command_select
    const trainerBattle = BattleSession.startTrainerBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: items.items,
      trainerNameKey: 'npc.scout_an.name',
      enemyParty: [{ speciesId: 'mossbun', level: 4 }],
      timingMode: 'standard'
    });
    expect(trainerBattle.chooseRun()).toBe(false);
    expect(trainerBattle.phase).toBe('command_select');
    expect(trainerBattle.lastLog.key).toBe('battle.run_blocked_trainer');
  });

  it('TC-QA-S2-05 (AC-S2-05): handles multi-target Trainer enemy switching, auto-switch on faint & full Safe Retreat via GameSessionController', () => {
    const session = new GameSessionController('vi');
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);

    // Give player item & move player away from spawn to verify respawn warp on defeat
    session.sim.inventory.dew_potion = 3;
    session.sim.setPlayerPositionPx(25 * 16, 15 * 16, 'right');

    // Make lead strong enough to 1-shot Lv.2 enemies for multi-target trainer switching check
    session.roster.party[0].level = 12;
    session.roster.party[0].atk = 80;
    const preDefeatExp = session.roster.party[0].exp;

    const trainer = session.startTrainerBattle(
      'npc.scout_an.name',
      [
        { speciesId: 'breezeling', level: 2 },
        { speciesId: 'sparkmite', level: 3 }
      ],
      () => 0.5
    );

    expect(trainer.enemy.speciesId).toBe('breezeling');
    trainer.enemy.hp = 1;
    expect(trainer.chooseMove(0)).toBe(true);
    trainer.submitActionTiming(false);

    // Defeating enemy #1 MUST NOT end battle; must switch to enemy #2 in command_select
    expect(trainer.phase).toBe('command_select');
    expect(trainer.enemy.speciesId).toBe('sparkmite');
    expect(trainer.enemy.level).toBe(3);
    expect(trainer.lastExpResult).not.toBeNull();
    expect(session.roster.party[0].exp).toBeGreaterThan(preDefeatExp);

    // Defeating enemy #2 ends Trainer battle in 'victory'
    trainer.enemy.hp = 1;
    expect(trainer.chooseMove(0)).toBe(true);
    trainer.submitActionTiming(false);
    expect(trainer.phase).toBe('victory');
    session.finishBattle();
    expect(session.getScreen()).toBe('overworld');

    // Now test multi-member player faint auto-switch -> eventual defeat_safe_retreat -> finishBattle()
    const second = session.roster.createWild('aquafin', 4);
    session.roster.addCapturedCreature(second);
    session.roster.party[0].hp = 1;
    session.roster.party[1].hp = 1;
    const expLeadBeforeLoss = session.roster.party[0].exp;

    const toughBattle = session.startWildBattle('aetherion', 25, () => 0.5);
    expect(toughBattle.chooseMove(0)).toBe(true);
    toughBattle.submitActionTiming(true); // attack resolves -> enemy_guard_timing

    // First faint: party[0] reaches 0 HP -> auto-switches to party[1], stays in command_select
    expect(toughBattle.phase).toBe('enemy_guard_timing');
    toughBattle.submitActionTiming(true);
    expect(session.roster.party[0].hp).toBe(0);
    expect(toughBattle.activePartyIndex).toBe(1);
    expect(toughBattle.phase).toBe('command_select');

    // Second faint: party[1] reaches 0 HP -> triggers defeat_safe_retreat
    expect(toughBattle.chooseMove(0)).toBe(true);
    toughBattle.submitActionTiming(true);
    expect(toughBattle.phase).toBe('enemy_guard_timing');
    toughBattle.submitActionTiming(true);
    expect(session.roster.party[1].hp).toBe(0);
    expect(toughBattle.phase).toBe('defeat_safe_retreat');

    // finishBattle() heals 100%, preserves inventory & EXP, warps player to lastHavenRespawn
    session.finishBattle();
    expect(session.getScreen()).toBe('overworld');
    expect(session.battle).toBeNull();
    expect(session.roster.party[0].hp).toBe(session.roster.party[0].maxHp);
    expect(session.roster.party[0].stamina).toBe(session.roster.party[0].maxStamina);
    expect(session.roster.party[1].hp).toBe(session.roster.party[1].maxHp);
    expect(session.sim.inventory.dew_potion).toBe(3);
    expect(session.roster.party[0].exp).toBe(expLeadBeforeLoss);
    const ts = session.sim.map.tileSize;
    expect(session.sim.player.x).toBe(session.lastHavenRespawn.x * ts + ts * 0.5);
    expect(session.sim.player.y).toBe(session.lastHavenRespawn.y * ts + ts * 0.5);
  });

  it('TC-QA-S2-06 (AC-S2-05): verifies exact Lv.15 evolution threshold with exp_share_ring (+25%) vs without ring', () => {
    const cBundle = loadCreatureDataBundle();
    const { items } = loadStarterVillageBundle();

    const pyroSpec = cBundle.creatures.creatures.find((c) => c.id === 'pyrokit')!;
    const lv14Needed = expForLevel(15) - expForLevel(14); // 3528 - 3042 = 486

    // Without ring: 400 rawExp => 3442 < 3528 => stays Lv.14 pyrokit
    const noRing = createCreatureInstance(pyroSpec, cBundle.moves.moves, 14);
    const resNoRing = awardExpAndProcessEvolution(
      noRing,
      400,
      cBundle.creatures.creatures,
      cBundle.moves.moves,
      items.items
    );
    expect(lv14Needed).toBe(486);
    expect(resNoRing.expAwarded).toBe(400);
    expect(resNoRing.leveledUpTo).toBe(14);
    expect(resNoRing.evolvedTo).toBeNull();
    expect(noRing.speciesId).toBe('pyrokit');

    // With exp_share_ring: 400 * 1.25 = 500 EXP => 3542 >= 3528 => reaches exact Lv.15 & evolves to flarevulp
    const withRing = createCreatureInstance(pyroSpec, cBundle.moves.moves, 14);
    withRing.heldItemId = 'exp_share_ring';
    const resRing = awardExpAndProcessEvolution(
      withRing,
      400,
      cBundle.creatures.creatures,
      cBundle.moves.moves,
      items.items
    );
    expect(resRing.expAwarded).toBe(500);
    expect(resRing.leveledUpTo).toBe(15);
    expect(resRing.evolvedFrom).toBe('pyrokit');
    expect(resRing.evolvedTo).toBe('flarevulp');
    expect(withRing.speciesId).toBe('flarevulp');
    expect(withRing.moveIds).toContain('solar_flare');
    expect(withRing.moveIds.length).toBeLessThanOrEqual(4);
  });

  it('TC-QA-S2-07 (AC-S2-06, AC-S2-07): guards Box->Party at 4/4, invalid medicine/equip/switch without inventory loss & locks overworld movement in battle/menu', () => {
    const session = new GameSessionController('vi');
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);

    const roster = session.roster;
    const inv = session.sim.inventory;
    const itemsList = session.bundle.items.items;

    // Fill party to 4/4 + put 1 in box
    roster.addCapturedCreature(roster.createWild('aquafin', 4));
    roster.addCapturedCreature(roster.createWild('verdapaw', 4));
    roster.addCapturedCreature(roster.createWild('breezeling', 4));
    expect(roster.addCapturedCreature(roster.createWild('mossbun', 4))).toBe('box');
    expect(roster.party).toHaveLength(4);
    expect(roster.box).toHaveLength(1);

    // Box -> Party MUST fail when party is 4/4
    expect(roster.moveBoxToParty(0)).toBe(false);
    expect(roster.party).toHaveLength(4);
    expect(roster.box).toHaveLength(1);

    // Medicine negative cases: NEVER consume inventory
    inv.revive_leaf = 2;
    inv.dew_potion = 2;
    inv.stamina_tea = 2;

    // revive_leaf on alive member -> false, qty stays 2
    expect(roster.useMedicineItem('revive_leaf', 0, inv, itemsList)).toBe(false);
    expect(inv.revive_leaf).toBe(2);

    // dew_potion on full HP member -> false, qty stays 2
    expect(roster.useMedicineItem('dew_potion', 0, inv, itemsList)).toBe(false);
    expect(inv.dew_potion).toBe(2);

    // stamina_tea on full STA member -> false, qty stays 2
    expect(roster.useMedicineItem('stamina_tea', 0, inv, itemsList)).toBe(false);
    expect(inv.stamina_tea).toBe(2);

    // dew_potion & stamina_tea on fainted (0 HP) member -> false, qty stays 2
    roster.party[1].hp = 0;
    roster.party[1].stamina = 0;
    expect(roster.useMedicineItem('dew_potion', 1, inv, itemsList)).toBe(false);
    expect(roster.useMedicineItem('stamina_tea', 1, inv, itemsList)).toBe(false);
    expect(inv.dew_potion).toBe(2);
    expect(inv.stamina_tea).toBe(2);

    // revive_leaf on fainted (0 HP) member -> true, revives to 50% maxHp, qty becomes 1
    expect(roster.useMedicineItem('revive_leaf', 1, inv, itemsList)).toBe(true);
    expect(inv.revive_leaf).toBe(1);
    expect(roster.party[1].hp).toBe(Math.max(1, Math.round(roster.party[1].maxHp * 0.5)));

    // Held item negative & swap refund check
    expect(roster.equipHeldItem(0, 'dew_potion', inv, itemsList)).toBe(false);
    expect(inv.dew_potion).toBe(2);

    inv.charcoal_charm = 1;
    inv.exp_share_ring = 1;
    expect(roster.equipHeldItem(0, 'charcoal_charm', inv, itemsList)).toBe(true);
    expect(inv.charcoal_charm).toBe(0);
    expect(roster.equipHeldItem(0, 'exp_share_ring', inv, itemsList)).toBe(true);
    expect(inv.exp_share_ring).toBe(0);
    expect(inv.charcoal_charm).toBe(1); // refunded!
    expect(roster.party[0].heldItemId).toBe('exp_share_ring');

    // Overworld input lock while CompanionMenu is open
    const xBeforeMenu = session.sim.player.x;
    const yBeforeMenu = session.sim.player.y;
    session.setCompanionTab('party');
    session.tick(0.25, {
      moveX: 1,
      moveY: 1,
      dash: true,
      jumpPressed: true,
      interactPressed: false,
      settingsPressed: false
    });
    expect(session.sim.player.x).toBe(xBeforeMenu);
    expect(session.sim.player.y).toBe(yBeforeMenu);
    session.setCompanionTab(null);

    // Battle switching negative cases + overworld lock during battle
    roster.party[2].hp = 0;
    const battle = session.startWildBattle('mossbun', 4);
    // Cannot open CompanionMenu during battle
    session.setCompanionTab('dex');
    expect(session.getCompanionTab()).toBeNull();

    // Cannot switch to fainted (idx 2) or currently active (idx 0)
    expect(battle.chooseSwitchCreature(2)).toBe(false);
    expect(battle.chooseSwitchCreature(0)).toBe(false);
    expect(battle.phase).toBe('command_select');

    // Switching to alive bench creature (idx 1) succeeds & triggers enemy guard
    expect(battle.chooseSwitchCreature(1)).toBe(true);
    expect(battle.activePartyIndex).toBe(1);
    expect(battle.phase).toBe('enemy_guard_timing');

    // Overworld position does not change on tick during battle
    session.tick(0.25, {
      moveX: 1,
      moveY: 0,
      dash: true,
      jumpPressed: false,
      interactPressed: false,
      settingsPressed: false
    });
    expect(session.sim.player.x).toBe(xBeforeMenu);
    expect(session.sim.player.y).toBe(yBeforeMenu);
  });
});
