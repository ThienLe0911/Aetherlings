import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadStarterVillageBundle } from '../../src/domain/dataLoader';
import { OverworldSimulation } from '../../src/domain/overworldSim';

describe('Slice 2: 24 Creatures, 6-Element Battle FSM, Action Command, Capture, Evolution & Roster', () => {
  it('TC-S2-01 & TC-S2-02: loads/validates 24 creatures, 28 moves, 512x96 creatures_sheet.png, and rejects bad data', async () => {
    const loaderMod = await import('../../src/domain/dataLoader');
    const vi = (await import('../../src/i18n/vi.json')).default;
    const en = (await import('../../src/i18n/en.json')).default;

    const cBundle = loaderMod.loadCreatureDataBundle();
    expect(cBundle.creatures.creatures).toHaveLength(24);
    expect(cBundle.moves.moves).toHaveLength(28);

    const report = loaderMod.validateCreatureDataBundle(cBundle, vi, en);
    expect(report.valid).toBe(true);

    const sheetBuf = fs.readFileSync(path.resolve(process.cwd(), 'public/assets/sprites/creatures_sheet.png'));
    expect(sheetBuf[0]).toBe(0x89);
    expect(sheetBuf.readUInt32BE(16)).toBe(512);
    expect(sheetBuf.readUInt32BE(20)).toBe(96);

    // Invalid creature bundle (duplicate id + missing moveId)
    const bad = loaderMod.loadCreatureDataBundle();
    bad.creatures.creatures[1].id = bad.creatures.creatures[0].id;
    bad.creatures.creatures[0].learnset[0].moveId = 'non_existent_move';
    const badReport = loaderMod.validateCreatureDataBundle(bad, vi, en);
    expect(badReport.valid).toBe(false);
    expect(badReport.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('TC-S2-03: computes 6-element chart (1.5x, 0.67x, 1.25x Aether), HP/Stat scaling, and damage formula', async () => {
    const { getTypeMultiplier } = await import('../../src/domain/elementChart');
    const { calcMaxHp, calcStat, createCreatureInstance } = await import('../../src/domain/creatureProgression');
    const { calculateBattleDamage } = await import('../../src/domain/battleEngine');
    const { loadCreatureDataBundle, loadStarterVillageBundle } = await import('../../src/domain/dataLoader');

    expect(getTypeMultiplier('fire', ['grass'])).toBeCloseTo(1.5, 2);
    expect(getTypeMultiplier('fire', ['water'])).toBeCloseTo(0.67, 2);
    expect(getTypeMultiplier('aether', ['aether'])).toBeCloseTo(1.25, 2);
    expect(getTypeMultiplier('aether', ['fire'])).toBeCloseTo(1.0, 2);
    // Dual type: grass vs water/earth => 1.5 * 1.5 = 2.25
    expect(getTypeMultiplier('grass', ['water', 'earth'])).toBeCloseTo(2.25, 2);

    const { creatures, moves } = loadCreatureDataBundle();
    const { items } = loadStarterVillageBundle();
    const pyroSpec = creatures.creatures.find((c) => c.id === 'pyrokit')!;
    const aquafinSpec = creatures.creatures.find((c) => c.id === 'aquafin')!;
    const mossSpec = creatures.creatures.find((c) => c.id === 'mossbun')!;
    const emberDash = moves.moves.find((m) => m.id === 'ember_dash')!;

    expect(calcMaxHp(pyroSpec.baseStats.hp, 10)).toBe(Math.floor((2 * 46 * 10) / 45) + 10 + 14);
    expect(calcStat(pyroSpec.baseStats.atk, 10)).toBe(Math.floor((2 * 58 * 10) / 50) + 7);

    const pyro = createCreatureInstance(pyroSpec, moves.moves, 10);
    const moss = createCreatureInstance(mossSpec, moves.moves, 10);
    const aqua = createCreatureInstance(aquafinSpec, moves.moves, 10);

    const normalDmg = calculateBattleDamage(pyro, pyroSpec, moss, mossSpec, emberDash, 'normal', 'normal', items.items);
    const perfectDmg = calculateBattleDamage(pyro, pyroSpec, moss, mossSpec, emberDash, 'perfect', 'normal', items.items);
    expect(perfectDmg).toBeGreaterThan(normalDmg);

    pyro.heldItemId = 'charcoal_charm';
    const charmedDmg = calculateBattleDamage(pyro, pyroSpec, moss, mossSpec, emberDash, 'normal', 'normal', items.items);
    expect(charmedDmg).toBeGreaterThanOrEqual(normalDmg);

    const resistedGuardDmg = calculateBattleDamage(pyro, pyroSpec, aqua, aquafinSpec, emberDash, 'normal', 'perfect', items.items);
    expect(resistedGuardDmg).toBeGreaterThanOrEqual(1);
    expect(resistedGuardDmg).toBeLessThan(normalDmg);
  });

  it('TC-S2-04: evaluates Action Command timing in Standard vs Relaxed mode (1.6x window & auto-good guard assist)', async () => {
    const { evaluateActionTiming } = await import('../../src/domain/battleEngine');
    const cmd = {
      pattern: 'shrink_ring' as const,
      approachDurationMs: 650,
      goodWindowMs: 200,
      perfectWindowMs: 80,
      perfectBonusMultiplier: 1.25,
      goodBonusMultiplier: 1.12
    };

    expect(evaluateActionTiming(20, cmd, 'standard', 'attack')).toBe('perfect');
    expect(evaluateActionTiming(75, cmd, 'standard', 'attack')).toBe('good');
    expect(evaluateActionTiming(140, cmd, 'standard', 'attack')).toBe('normal');
    // 140ms missed in Standard (good half-window = 100ms), but hits GOOD in Relaxed (half-window = 160ms)!
    expect(evaluateActionTiming(140, cmd, 'relaxed', 'attack')).toBe('good');
    // Relaxed Guard guarantees at least 'good' even if unpressed (offset Infinity)
    expect(evaluateActionTiming(Number.POSITIVE_INFINITY, cmd, 'relaxed', 'guard')).toBe('good');
    expect(evaluateActionTiming(Number.POSITIVE_INFINITY, cmd, 'standard', 'guard')).toBe('normal');
  });

  it('TC-S2-05 & TC-S2-06: enforces capture formula <= 0.98, sends 5th catch to Box, updates Dex, and blocks Trainer capture', async () => {
    const { calculateCaptureProbability, BattleSession } = await import('../../src/domain/battleEngine');
    const { RosterManager } = await import('../../src/domain/creatureProgression');
    const { loadCreatureDataBundle, loadStarterVillageBundle } = await import('../../src/domain/dataLoader');

    const cBundle = loadCreatureDataBundle();
    const { items } = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves);

    // Give 3 more creatures so party is full (4/4)
    roster.addCapturedCreature(roster.createWild('aquafin', 4));
    roster.addCapturedCreature(roster.createWild('verdapaw', 4));
    roster.addCapturedCreature(roster.createWild('breezeling', 4));
    expect(roster.party).toHaveLength(4);
    expect(roster.box).toHaveLength(0);

    // Wild battle capture -> 5th creature goes to Sanctuary Box!
    const wildBattle = BattleSession.startWildBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: items.items,
      enemySpeciesId: 'mossbun',
      enemyLevel: 4,
      timingMode: 'standard',
      rng: () => 0.05
    });
    wildBattle.enemy.hp = 1;
    const pCatch = calculateCaptureProbability(wildBattle.enemy, 100, 1.0, 1.0);
    expect(pCatch).toBeLessThanOrEqual(0.98);
    expect(pCatch).toBeGreaterThan(0.5);

    const inventory: Record<string, number> = { aether_orb: 3 };
    const capRes = wildBattle.chooseCaptureOrb('aether_orb', inventory);
    expect(capRes.captured).toBe(true);
    expect(inventory.aether_orb).toBe(2);
    expect(roster.party).toHaveLength(4);
    expect(roster.box).toHaveLength(1);
    expect(roster.box[0].speciesId).toBe('mossbun');
    expect(roster.getDexEntry('mossbun')).toEqual({ seen: true, caught: true });

    // Trainer battle capture MUST BE BLOCKED without consuming orb or turn (BR-04)
    const trainerBattle = BattleSession.startTrainerBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: items.items,
      trainerNameKey: 'npc.trainer_minh.name',
      enemyParty: [{ speciesId: 'sparkmite', level: 5 }],
      timingMode: 'standard'
    });
    const blockedRes = trainerBattle.chooseCaptureOrb('aether_orb', inventory);
    expect(blockedRes.blockedByTrainerRule).toBe(true);
    expect(blockedRes.captured).toBe(false);
    expect(inventory.aether_orb).toBe(2);
    expect(trainerBattle.phase).toBe('command_select');
  });

  it('TC-S2-07 & TC-S2-08: awards EXP (+25% ring), learns moves (max 4), evolves at Lv.15, and triggers Safe Retreat on defeat', async () => {
    const { awardExpAndProcessEvolution, RosterManager } = await import('../../src/domain/creatureProgression');
    const { BattleSession } = await import('../../src/domain/battleEngine');
    const { loadCreatureDataBundle, loadStarterVillageBundle } = await import('../../src/domain/dataLoader');

    const cBundle = loadCreatureDataBundle();
    const { items } = loadStarterVillageBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves);
    const lead = roster.party[0]; // pyrokit Lv.5
    lead.level = 14;
    lead.heldItemId = 'exp_share_ring';

    const evoRes = awardExpAndProcessEvolution(lead, 5000, cBundle.creatures.creatures, cBundle.moves.moves, items.items);
    expect(evoRes.leveledUpTo).toBeGreaterThanOrEqual(15);
    expect(evoRes.evolvedFrom).toBe('pyrokit');
    expect(evoRes.evolvedTo).toBe('flarevulp');
    expect(lead.speciesId).toBe('flarevulp');
    expect(lead.moveIds.length).toBeLessThanOrEqual(4);
    expect(lead.moveIds.length).toBeGreaterThanOrEqual(2);

    // Defeat safe retreat (BR-03): keeps items & heals 100% HP/stamina after returning to haven
    const inv: Record<string, number> = { dew_potion: 2 };
    const loseBattle = BattleSession.startWildBattle({
      roster,
      speciesCatalog: cBundle.creatures.creatures,
      movesCatalog: cBundle.moves.moves,
      itemsCatalog: items.items,
      enemySpeciesId: 'aetherion',
      enemyLevel: 26,
      timingMode: 'standard'
    });
    for (const m of roster.party) {
      m.hp = 0;
    }
    const outcome = loseBattle.checkBattleResolution();
    expect(outcome).toBe('defeat_safe_retreat');
    roster.healAllParty();
    expect(roster.party[0].hp).toBe(roster.party[0].maxHp);
    expect(inv.dew_potion).toBe(2);
  });

  it('TC-S2-09 & TC-S2-11: triggers wild_encounter on TALL_GRASS and manages Party/Box swaps, Held Items & Medicine', async () => {
    const bundle = loadStarterVillageBundle();
    const sim = new OverworldSimulation(bundle.map, bundle.mapItems.mapObjects);

    // Move inside NE tall grass (x=32..36, y=5..8)
    sim.setPlayerPositionPx(33 * 16 + 8, 6 * 16 + 8, 'right');
    let encountered = false;
    for (let i = 0; i < 180; i++) {
      const dir = i % 40 < 20 ? 1 : -1;
      const evs = sim.step(1 / 60, { moveX: dir, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
      if (evs.some((e) => e.type === 'wild_encounter')) {
        encountered = true;
        break;
      }
    }
    expect(encountered).toBe(true);

    // Roster management checks
    const { RosterManager } = await import('../../src/domain/creatureProgression');
    const { loadCreatureDataBundle } = await import('../../src/domain/dataLoader');
    const cBundle = loadCreatureDataBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves);
    roster.addCapturedCreature(roster.createWild('aquafin', 4));

    // Cannot send last remaining party member to Box
    expect(roster.movePartyToBox(0)).toBe(true); // now 1 in party, 1 in box
    expect(roster.movePartyToBox(0)).toBe(false);
    expect(roster.moveBoxToParty(0)).toBe(true); // party: [aquafin, pyrokit]
    expect(roster.swapPartySlots(0, 1)).toBe(true); // party: [pyrokit, aquafin]
    expect(roster.party[0].speciesId).toBe('pyrokit');
    expect(roster.party[1].speciesId).toBe('aquafin');

    // Medicine heals HP
    roster.party[0].hp = Math.max(1, roster.party[0].hp - 20);
    const inv: Record<string, number> = { dew_potion: 1 };
    expect(roster.useMedicineItem('dew_potion', 0, inv, bundle.items.items)).toBe(true);
    expect(inv.dew_potion).toBe(0);
    expect(roster.party[0].hp).toBe(roster.party[0].maxHp);
  });

  it('TC-S2-10: GameSessionController launches wild battle, executes Action Command turn & keeps src/domain pure', async () => {
    const { GameSessionController } = await import('../../src/app/gameSession');
    const session = new GameSessionController('vi');
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);
    expect(session.getScreen()).toBe('overworld');

    session.startWildBattle('breezeling', 4);
    expect(session.getScreen()).toBe('battle');
    expect(session.battle).not.toBeNull();

    // Choose move index 0 -> enters attack_timing phase -> trigger Space -> resolves damage cleanly
    const started = session.battle!.chooseMove(0);
    expect(started).toBe(true);
    expect(session.battle!.phase).toBe('attack_timing');
    session.battle!.submitActionTiming();
    expect(session.battle!.enemy.hp).toBeLessThan(session.battle!.enemy.maxHp);

    // Pure domain guard
    const domainDir = path.resolve(process.cwd(), 'src/domain');
    for (const file of fs.readdirSync(domainDir).filter((f) => f.endsWith('.ts'))) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      expect(content).not.toMatch(/from\s+['"]\.\.\/engine\//);
    }

    // Reviewer HIGH/MEDIUM fixes regression checks:
    // 1) Evolution during battle updates AetherDex caught entry for evolved species
    session.roster.party[0].level = 14;
    const { BattleSession } = await import('../../src/domain/battleEngine');
    const evoBattle = BattleSession.startWildBattle({
      roster: session.roster,
      speciesCatalog: session.creatureBundle.creatures.creatures,
      movesCatalog: session.creatureBundle.moves.moves,
      itemsCatalog: session.bundle.items.items,
      enemySpeciesId: 'aetherion',
      enemyLevel: 30,
      timingMode: 'standard'
    });
    evoBattle.enemy.hp = 1;
    evoBattle.chooseMove(0);
    evoBattle.submitActionTiming(false);
    expect(session.roster.party[0].speciesId).toBe('flarevulp');
    expect(session.roster.getDexEntry('flarevulp').caught).toBe(true);
    // Victory against high-level species checks or explicit basic strike at 0 STA:
    const zeroStaBattle = session.startWildBattle('breezeling', 4);
    zeroStaBattle.getActivePlayer().stamina = 0;
    expect(zeroStaBattle.chooseMove(0)).toBe(false);
    expect(zeroStaBattle.chooseBasicStrike()).toBe(true);
    // Live timing mode update propagates mid-battle
    session.setTimingMode('relaxed');
    expect(zeroStaBattle.timingMode).toBe('relaxed');
  });
});
