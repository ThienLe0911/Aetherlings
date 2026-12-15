import { describe, expect, test } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import { loadPart1WorldBundle, validateWorldMapsBundle } from '../../src/domain/mapRegistry';
import { OverworldSimulation } from '../../src/domain/overworldSim';
import { QuestTracker } from '../../src/domain/questEngine';
import { CollisionType } from '../../src/domain/types';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

function makeIdleInput() {
  return {
    moveX: 0,
    moveY: 0,
    dash: false,
    jumpPressed: false,
    interactPressed: false,
    settingsPressed: false
  };
}

function makeOverworldSession(): GameSessionController {
  const session = new GameSessionController('vi', new MemorySaveStorage());
  session.startNewJourney();
  session.tick(0.4);
  session.tick(0.4);
  return session;
}

describe('Slice 5 — Act 2: Harbor Town, Cliffside Coast & Tidal Grotto Shrine', () => {
  test('TC-S5-01: Part 1 bundle loads 8 maps through Tidal Shrine & validates cleanly', () => {
    const bundle = loadPart1WorldBundle();
    expect(Object.keys(bundle.maps)).toEqual(
      expect.arrayContaining([
        'starter_village',
        'emerald_meadow',
        'traveler_campfire',
        'glowshroom_woods',
        'sylvan_shrine',
        'harbor_town',
        'cliffside_coast',
        'tidal_grotto_shrine'
      ])
    );

    const report = validateWorldMapsBundle(bundle, viDict, enDict);
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
  });

  test('TC-S5-02: East portal in sylvan_shrine requires flag_badge_forest & Harbor Bench rests', () => {
    const bundle = loadPart1WorldBundle();
    const shrine = bundle.maps['sylvan_shrine'];
    const eastPortal = shrine.portals.find((p) => p.id === 'shrine_to_harbor');
    expect(eastPortal).toBeDefined();
    expect(eastPortal?.requiredFlag).toBe('flag_badge_forest');
    expect(eastPortal?.targetMapId).toBe('harbor_town');

    const sim = new OverworldSimulation(shrine, bundle.mapItems.mapObjects);
    sim.setPlayerPositionPx((eastPortal!.x + 0.5) * 16, (eastPortal!.y + 0.5) * 16, 'right');
    const blockedEvents = sim.step(0.016, makeIdleInput());
    expect(blockedEvents.some((e) => e.type === 'portal_blocked')).toBe(true);
    sim.dialogue.close();

    sim.worldFlags.add('flag_badge_forest');
    sim.setPlayerPositionPx((eastPortal!.x + 0.5) * 16, (eastPortal!.y + 0.5) * 16, 'right');
    const openEvents = sim.step(0.016, makeIdleInput());
    expect(openEvents.some((e) => e.type === 'portal_triggered' && e.portal.targetMapId === 'harbor_town')).toBe(true);

    // Rest Haven on harbor_town heals party & updates respawn
    const session = makeOverworldSession();
    const active = session.roster.party[0];
    active.hp = 4;
    active.stamina = 1;
    session.switchToMap('harbor_town', 12, 11, 'down');
    const bench = bundle.mapItems.mapObjects.find((o) => o.mapId === 'harbor_town' && o.type === 'rest_bench');
    expect(bench).toBeDefined();
    session.sim.setPlayerPositionPx(bench!.x * 16 + 8, (bench!.y + 1) * 16 + 4, 'up');
    session.tick(0.016, {
      ...makeIdleInput(),
      interactPressed: true
    });
    expect(active.hp).toBe(active.maxHp);
    expect(session.lastHavenRespawn.mapId).toBe('harbor_town');
  });

  test('TC-S5-03: Side Quests sq_01 (Tea House), sq_02 (Coastal Relic), sq_03 (10-Dex) work cleanly', () => {
    const bundle = loadPart1WorldBundle();
    const session = makeOverworldSession();

    // sq_01_harbor_tea: fisher Tam gives dew_tea_leaf -> Mai exchanges for exp_share_ring + 250 Coins
    session.switchToMap('harbor_town', 10, 10, 'down');
    const fisher = bundle.maps['harbor_town'].npcs.find((n) => n.id === 'npc_fisher_tam');
    const mai = bundle.maps['harbor_town'].npcs.find((n) => n.id === 'npc_tea_master_mai');
    expect(fisher).toBeDefined();
    expect(mai).toBeDefined();

    // Talking to Mai before leaf does not complete quest
    session.sim.setPlayerPositionPx(mai!.x * 16 + 8, (mai!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.sim.worldFlags.has('flag_sq_harbor_tea_done')).toBe(false);
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true }); // advance/close dialogue
    session.sim.dialogue.close();

    // Talk to Fisher Tam to receive dew_tea_leaf
    session.sim.setPlayerPositionPx(fisher!.x * 16 + 8, (fisher!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.sim.inventory['dew_tea_leaf']).toBe(1);
    session.sim.dialogue.close();

    // Deliver dew_tea_leaf to Mai -> consumes leaf, grants exp_share_ring + 250 Coins
    const coinsBefore = session.sim.coins;
    session.sim.setPlayerPositionPx(mai!.x * 16 + 8, (mai!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.sim.worldFlags.has('flag_sq_harbor_tea_done')).toBe(true);
    expect(session.sim.inventory['dew_tea_leaf'] ?? 0).toBe(0);
    expect(session.sim.inventory['exp_share_ring']).toBeGreaterThanOrEqual(1);
    expect(session.sim.coins).toBe(coinsBefore + 250);
    session.sim.dialogue.close();

    // sq_03_dex_10: Prof. Khoa requires 10 seen/caught species in AetherDex
    const khoa = bundle.maps['harbor_town'].npcs.find((n) => n.id === 'npc_dex_researcher_khoa');
    expect(khoa).toBeDefined();
    session.sim.setPlayerPositionPx(khoa!.x * 16 + 8, (khoa!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.sim.worldFlags.has('flag_sq_dex_10_done')).toBe(false);
    session.sim.dialogue.close();

    for (const sp of [
      'aquafin', 'verdapaw', 'breezeling', 'mossbun', 'sparkmite',
      'sporecap', 'pebblecrab', 'mistjelly', 'embermole', 'voltlynx'
    ]) {
      session.roster.markSeen(sp);
    }
    session.sim.setPlayerPositionPx(khoa!.x * 16 + 8, (khoa!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.sim.worldFlags.has('flag_sq_dex_10_done')).toBe(true);
    expect(session.sim.inventory['super_aether_orb']).toBeGreaterThanOrEqual(5);
    session.sim.dialogue.close();

    // sq_02_relic_collector: Scholar An on cliffside_coast rewards tidal_charm when flag_coast_relic_found is set
    session.switchToMap('cliffside_coast', 6, 10, 'down');
    const scholar = bundle.maps['cliffside_coast'].npcs.find((n) => n.id === 'npc_relic_scholar_an');
    expect(scholar).toBeDefined();
    session.sim.setPlayerPositionPx(scholar!.x * 16 + 8, (scholar!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.sim.worldFlags.has('flag_sq_relic_collector_done')).toBe(false);
    session.sim.dialogue.close();

    session.sim.worldFlags.add('flag_coast_relic_found');
    session.sim.setPlayerPositionPx(scholar!.x * 16 + 8, (scholar!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.sim.worldFlags.has('flag_sq_relic_collector_done')).toBe(true);
    expect(session.sim.inventory['tidal_charm']).toBeGreaterThanOrEqual(1);
  });

  test('TC-S5-04: Tidal Grotto 3-pillar puzzle stays locked until ALL 3 switches triggered & persists', () => {
    const bundle = loadPart1WorldBundle();
    const shrine = bundle.maps['tidal_grotto_shrine'];
    const gate = bundle.mapItems.mapObjects.find(
      (o) => o.mapId === 'tidal_grotto_shrine' && o.unlockWhenAllFlags && o.unlockWhenAllFlags.length === 3
    );
    expect(gate).toBeDefined();
    const pillars = bundle.mapItems.mapObjects.filter(
      (o) => o.mapId === 'tidal_grotto_shrine' && o.type === 'floor_switch'
    );
    expect(pillars.length).toBe(3);

    const sim = new OverworldSimulation(shrine, bundle.mapItems.mapObjects);
    const bridgeTile = gate!.unlockTiles![0];
    expect(sim.map.layers.collision[bridgeTile.y * sim.map.width + bridgeTile.x]).not.toBe(CollisionType.WALKABLE);

    // Step on pillar 1 & 2 (out of order: 3 then 1) -> bridge MUST remain locked
    sim.setPlayerPositionPx(pillars[2].x * 16 + 8, pillars[2].y * 16 + 8, 'down');
    sim.step(0.016, makeIdleInput());
    sim.dialogue.close();
    expect(sim.worldFlags.has('flag_tidal_bridge_open')).toBe(false);
    expect(sim.map.layers.collision[bridgeTile.y * sim.map.width + bridgeTile.x]).not.toBe(CollisionType.WALKABLE);

    sim.setPlayerPositionPx(pillars[0].x * 16 + 8, pillars[0].y * 16 + 8, 'down');
    sim.step(0.016, makeIdleInput());
    sim.dialogue.close();
    expect(sim.worldFlags.has('flag_tidal_bridge_open')).toBe(false);
    expect(sim.map.layers.collision[bridgeTile.y * sim.map.width + bridgeTile.x]).not.toBe(CollisionType.WALKABLE);

    // Step on remaining pillar 2 -> ALL 3 set -> bridge opens!
    sim.setPlayerPositionPx(pillars[1].x * 16 + 8, pillars[1].y * 16 + 8, 'down');
    sim.step(0.016, makeIdleInput());
    sim.dialogue.close();
    expect(sim.worldFlags.has('flag_tidal_bridge_open')).toBe(true);
    for (const ut of gate!.unlockTiles!) {
      expect(sim.map.layers.collision[ut.y * sim.map.width + ut.x]).toBe(CollisionType.WALKABLE);
    }

    // Reloading map preserves unlocked bridge
    sim.loadMap(shrine, bundle.mapItems.mapObjects, 14, 18, 'up');
    expect(sim.map.layers.collision[bridgeTile.y * sim.map.width + bridgeTile.x]).toBe(CollisionType.WALKABLE);
  });

  test('TC-S5-05: Defeating Tidal Leader Marina awards tidal_seal, flag_badge_tidal & quest progression', () => {
    const bundle = loadPart1WorldBundle();
    const marina = bundle.maps['tidal_grotto_shrine'].npcs.find((n) => n.id === 'npc_leader_marina');
    expect(marina).toBeDefined();
    expect(marina?.trainerTeam?.length).toBe(3);
    expect(marina?.givesItemIdOnWin).toBe('tidal_seal');
    expect(marina?.setsFlagOnWin).toBe('flag_badge_tidal');

    const tracker = new QuestTracker();
    const before = tracker.getActiveObjective(
      new Set(['flag_chosen_starter', 'flag_glowwood_bridge_a_open', 'flag_badge_forest'])
    );
    expect(before?.quest.id).toBe('mq_04_tidal_bridge');

    const afterBridge = tracker.getActiveObjective(
      new Set([
        'flag_chosen_starter',
        'flag_glowwood_bridge_a_open',
        'flag_badge_forest',
        'flag_tidal_bridge_open'
      ])
    );
    expect(afterBridge?.quest.id).toBe('mq_05_tidal_shrine');
  });
});
