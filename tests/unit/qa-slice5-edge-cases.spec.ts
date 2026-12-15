import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import { loadPart1WorldBundle, validateWorldMapsBundle } from '../../src/domain/mapRegistry';
import { QuestTracker } from '../../src/domain/questEngine';
import { parseAndValidateSaveJson } from '../../src/domain/saveSystem';
import { CollisionType, TileId, type MapPortal } from '../../src/domain/types';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

const IDLE_INPUT = {
  moveX: 0,
  moveY: 0,
  dash: false,
  jumpPressed: false,
  interactPressed: false,
  settingsPressed: false
} as const;

function createOverworldSession(): GameSessionController {
  const session = new GameSessionController('vi', new MemorySaveStorage());
  session.startNewJourney();
  session.tick(0.4);
  session.tick(0.4);
  return session;
}

function closeDialogue(session: GameSessionController): void {
  for (let i = 0; i < 10 && session.sim.dialogue.isOpen(); i++) {
    session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
  }
  session.sim.dialogue.close();
}

function isTileInsidePortal(tx: number, ty: number, portal: MapPortal): boolean {
  return (
    tx >= portal.x &&
    tx < portal.x + portal.width &&
    ty >= portal.y &&
    ty < portal.y + portal.height
  );
}

describe('Independent QA Edge & Negative Cases — Slice 5 (AC-S5-01..AC-S5-05)', () => {
  it('TC-QA-S5-01 (AC-S5-01, BR-01): validates 2-way portals across sylvan_shrine <-> harbor_town <-> cliffside_coast <-> tidal_grotto_shrine with no instant portal loop & rejects corrupted bundles', () => {
    const bundle = loadPart1WorldBundle();
    const report = validateWorldMapsBundle(bundle, viDict, enDict);
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);

    const act2Chain = ['sylvan_shrine', 'harbor_town', 'cliffside_coast', 'tidal_grotto_shrine'] as const;
    const expectedBidirectionalPairs: Array<[string, string, string, string]> = [
      ['sylvan_shrine', 'shrine_to_harbor', 'harbor_town', 'harbor_to_sylvan'],
      ['harbor_town', 'harbor_to_coast', 'cliffside_coast', 'coast_to_harbor'],
      ['cliffside_coast', 'coast_to_tidal_shrine', 'tidal_grotto_shrine', 'tidal_to_coast']
    ];

    for (const [mapA, portalAId, mapB, portalBId] of expectedBidirectionalPairs) {
      const pA = bundle.maps[mapA].portals.find((p) => p.id === portalAId);
      const pB = bundle.maps[mapB].portals.find((p) => p.id === portalBId);
      expect(pA).toBeDefined();
      expect(pB).toBeDefined();
      expect(pA!.targetMapId).toBe(mapB);
      expect(pB!.targetMapId).toBe(mapA);
    }

    // Every portal on the 4 Act 2 chain maps must have a reverse portal and land on a walkable non-portal tile
    for (const mapId of act2Chain) {
      const map = bundle.maps[mapId];
      expect(map.portals.length).toBeGreaterThanOrEqual(1);
      for (const portal of map.portals) {
        const targetMap = bundle.maps[portal.targetMapId];
        expect(targetMap).toBeDefined();

        const hasReverse = targetMap.portals.some((rp) => rp.targetMapId === mapId);
        expect(hasReverse).toBe(true);

        const targetIdx = portal.targetY * targetMap.width + portal.targetX;
        expect(targetMap.layers.collision[targetIdx]).toBe(CollisionType.WALKABLE);

        const landsOnPortal = targetMap.portals.some((tp) =>
          isTileInsidePortal(portal.targetX, portal.targetY, tp)
        );
        expect(landsOnPortal).toBe(false);
      }
    }

    // Negative test: blocked portal on sylvan_shrine without flag_badge_forest pushes player back safely
    const session = createOverworldSession();
    session.switchToMap('sylvan_shrine', 23, 10, 'right');
    const ts = session.sim.map.tileSize;
    const blockedEvs = session.tick(0.25, { ...IDLE_INPUT, moveX: 1 });
    expect(blockedEvs.some((e) => e.type === 'portal_blocked' && e.portalId === 'shrine_to_harbor')).toBe(true);
    expect(session.sim.map.id).toBe('sylvan_shrine');
    expect(Math.floor(session.sim.player.x / ts)).toBeLessThan(24);
    closeDialogue(session);

    // Runtime 2-way traversal through all 6 portal hops without instant portal loops
    session.sim.worldFlags.add('flag_badge_forest');
    const stepThrough = (
      fromMap: string,
      tileX: number,
      tileY: number,
      moveX: number,
      expectedMap: string,
      expectedX: number,
      expectedY: number
    ) => {
      expect(session.sim.map.id).toBe(fromMap);
      session.sim.setPlayerPositionPx(tileX * ts + 8, tileY * ts + 8, moveX > 0 ? 'right' : 'left');
      const evs = session.tick(1 / 60, { ...IDLE_INPUT, moveX });
      expect(evs.some((e) => e.type === 'portal_triggered' && e.portal.targetMapId === expectedMap)).toBe(true);
      session.tick(0.25, IDLE_INPUT);
      session.tick(0.25, IDLE_INPUT);
      expect(session.sim.map.id).toBe(expectedMap);
      expect(Math.floor(session.sim.player.x / ts)).toBe(expectedX);
      expect(Math.floor(session.sim.player.y / ts)).toBe(expectedY);

      // Standing idle on arrival tile must NOT trigger return portal loop
      const idleEvs = session.tick(1 / 60, IDLE_INPUT);
      expect(idleEvs.some((e) => e.type === 'portal_triggered')).toBe(false);
      expect(session.sim.map.id).toBe(expectedMap);
    };

    stepThrough('sylvan_shrine', 24, 10, 1, 'harbor_town', 2, 11);
    stepThrough('harbor_town', 26, 11, 1, 'cliffside_coast', 2, 11);
    stepThrough('cliffside_coast', 28, 11, 1, 'tidal_grotto_shrine', 2, 12);
    stepThrough('tidal_grotto_shrine', 1, 12, -1, 'cliffside_coast', 27, 11);
    stepThrough('cliffside_coast', 1, 11, -1, 'harbor_town', 25, 11);
    stepThrough('harbor_town', 1, 11, -1, 'sylvan_shrine', 23, 10);

    // Negative validation: non-walkable portal target & missing map fail validateWorldMapsBundle
    const brokenBundle = loadPart1WorldBundle();
    const harborPortal = brokenBundle.maps.harbor_town.portals.find((p) => p.id === 'harbor_to_coast')!;
    const targetCoast = brokenBundle.maps.cliffside_coast;
    targetCoast.layers.collision[harborPortal.targetY * targetCoast.width + harborPortal.targetX] =
      CollisionType.WATER;
    brokenBundle.maps.tidal_grotto_shrine.portals[0].targetMapId = 'unknown_map_999';
    const brokenReport = validateWorldMapsBundle(brokenBundle, viDict, enDict);
    expect(brokenReport.valid).toBe(false);
    expect(brokenReport.errors.some((e) => e.includes('harbor_to_coast') && e.includes('not walkable'))).toBe(
      true
    );
    expect(brokenReport.errors.some((e) => e.includes('unknown_map_999'))).toBe(true);
  });

  it('TC-QA-S5-02 (AC-S5-03): prevents side-quest anti-exploit on sq_01_harbor_tea, sq_02_relic_collector & sq_03_dex_10 (no duplicate rewards & no deduction when not ready)', () => {
    const bundle = loadPart1WorldBundle();
    const session = createOverworldSession();
    session.chooseStarter('aquafin');

    // --- 1. sq_01_harbor_tea (Fisher Tam -> Tea Master Mai) ---
    session.switchToMap('harbor_town', 16, 9, 'up');
    const fisher = bundle.maps.harbor_town.npcs.find((n) => n.id === 'npc_fisher_tam')!;
    const mai = bundle.maps.harbor_town.npcs.find((n) => n.id === 'npc_tea_master_mai')!;
    const ts = session.sim.map.tileSize;

    const coinsBeforeMai = session.sim.coins;
    // Talk to Mai without dew_tea_leaf -> not ready, no flag, no coins/item
    session.sim.setPlayerPositionPx(mai.x * ts + 8, (mai.y + 1) * ts + 2, 'up');
    const maiNotReady = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(maiNotReady.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.tea_master_mai.not_ready');
    expect(session.sim.worldFlags.has('flag_sq_harbor_tea_done')).toBe(false);
    expect(session.sim.coins).toBe(coinsBeforeMai);
    expect(session.sim.inventory.exp_share_ring).toBeUndefined();
    closeDialogue(session);

    // Talk to Fisher Tam once -> grants 1 dew_tea_leaf; talking again must NOT give a 2nd leaf
    session.sim.setPlayerPositionPx(fisher.x * ts + 8, (fisher.y + 1) * ts + 2, 'up');
    const tamFirst = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(tamFirst.some((e) => e.type === 'side_quest_completed')).toBe(true);
    expect(session.sim.inventory.dew_tea_leaf).toBe(1);
    expect(session.sim.worldFlags.has('flag_got_tea_leaf')).toBe(true);
    closeDialogue(session);

    const tamSecond = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(tamSecond.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.fisher_tam.done');
    expect(session.sim.inventory.dew_tea_leaf).toBe(1);
    closeDialogue(session);

    // Deliver leaf to Mai -> consumes dew_tea_leaf, grants exp_share_ring + 250 coins
    session.sim.setPlayerPositionPx(mai.x * ts + 8, (mai.y + 1) * ts + 2, 'up');
    const maiComplete = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(maiComplete.some((e) => e.type === 'side_quest_completed' && e.questId === 'sq_01_harbor_tea')).toBe(
      true
    );
    expect(session.sim.worldFlags.has('flag_sq_harbor_tea_done')).toBe(true);
    expect(session.completedQuestIds.has('sq_01_harbor_tea')).toBe(true);
    expect(session.sim.inventory.dew_tea_leaf).toBeUndefined();
    expect(session.sim.inventory.exp_share_ring).toBe(1);
    expect(session.sim.coins).toBe(coinsBeforeMai + 250);
    closeDialogue(session);

    // Anti-exploit: inject a stray dew_tea_leaf and talk to Mai again -> MUST NOT consume or double-reward!
    session.sim.inventory.dew_tea_leaf = 1;
    const coinsAfterMai = session.sim.coins;
    const maiRepeat = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(maiRepeat.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.tea_master_mai.done');
    expect(session.sim.inventory.dew_tea_leaf).toBe(1);
    expect(session.sim.inventory.exp_share_ring).toBe(1);
    expect(session.sim.coins).toBe(coinsAfterMai);
    delete session.sim.inventory.dew_tea_leaf;
    closeDialogue(session);

    // --- 2. sq_03_dex_10 (Prof. Khoa boundary: 9 seen -> blocked; 10 seen -> complete; repeat -> no extra orbs/coins) ---
    const khoa = bundle.maps.harbor_town.npcs.find((n) => n.id === 'npc_dex_researcher_khoa')!;
    const dexBatch9 = [
      'aquafin', 'pyrokit', 'verdapaw', 'breezeling', 'mossbun',
      'sparkmite', 'sporecap', 'pebblecrab', 'mistjelly'
    ];
    for (const sp of dexBatch9) {
      session.roster.markSeen(sp);
    }
    expect(session.roster.getDexCounts().seen).toBe(9);

    session.sim.setPlayerPositionPx(khoa.x * ts + 8, (khoa.y + 1) * ts + 2, 'up');
    const coinsBeforeKhoa = session.sim.coins;
    const khoaAt9 = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(khoaAt9.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.dex_researcher_khoa.not_ready');
    expect(session.sim.worldFlags.has('flag_sq_dex_10_done')).toBe(false);
    expect(session.sim.inventory.super_aether_orb).toBeUndefined();
    expect(session.sim.coins).toBe(coinsBeforeKhoa);
    closeDialogue(session);

    // Exactly 10 seen -> completes sq_03_dex_10
    session.roster.markSeen('embermole');
    expect(session.roster.getDexCounts().seen).toBe(10);
    const khoaAt10 = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(khoaAt10.some((e) => e.type === 'side_quest_completed' && e.questId === 'sq_03_dex_10')).toBe(
      true
    );
    expect(session.sim.worldFlags.has('flag_sq_dex_10_done')).toBe(true);
    expect(session.completedQuestIds.has('sq_03_dex_10')).toBe(true);
    expect(session.sim.inventory.super_aether_orb).toBe(5);
    expect(session.sim.coins).toBe(coinsBeforeKhoa + 300);
    closeDialogue(session);

    // Repeat interaction even at 11 seen -> NO duplicate 5 super_aether_orb or +300 coins
    session.roster.markSeen('voltlynx');
    const coinsAfterKhoa = session.sim.coins;
    const khoaRepeat = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(khoaRepeat.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.dex_researcher_khoa.done');
    expect(session.sim.inventory.super_aether_orb).toBe(5);
    expect(session.sim.coins).toBe(coinsAfterKhoa);
    closeDialogue(session);

    // --- 3. sq_02_relic_collector (Scholar An & coast_relic_chest) ---
    session.switchToMap('cliffside_coast', 6, 9, 'up');
    const scholar = bundle.maps.cliffside_coast.npcs.find((n) => n.id === 'npc_relic_scholar_an')!;
    const coinsBeforeAn = session.sim.coins;

    // Not ready before hitting coast_relic_chest
    session.sim.setPlayerPositionPx(scholar.x * ts + 8, (scholar.y + 1) * ts + 2, 'up');
    const anNotReady = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(anNotReady.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.relic_scholar_an.not_ready');
    expect(session.sim.worldFlags.has('flag_sq_relic_collector_done')).toBe(false);
    expect(session.sim.inventory.tidal_charm).toBeUndefined();
    expect(session.sim.coins).toBe(coinsBeforeAn);
    closeDialogue(session);

    // Physically jump-strike coast_relic_chest at (15, 4) to set flag_coast_relic_found
    session.sim.setPlayerPositionPx(15 * ts + 8, 4 * ts + 8, 'up');
    let relicOpened = false;
    for (let f = 0; f < 25; f++) {
      const evs = session.tick(1 / 60, { ...IDLE_INPUT, jumpPressed: f === 0 });
      if (evs.some((e) => e.type === 'qblock_opened' && e.uid === 'coast_relic_chest')) {
        relicOpened = true;
      }
    }
    expect(relicOpened).toBe(true);
    expect(session.sim.worldFlags.has('flag_coast_relic_found')).toBe(true);
    const coinsAfterChest = session.sim.coins;

    // Talk to Scholar An -> grants tidal_charm + 200 coins
    session.sim.setPlayerPositionPx(scholar.x * ts + 8, (scholar.y + 1) * ts + 2, 'up');
    const anComplete = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(
      anComplete.some((e) => e.type === 'side_quest_completed' && e.questId === 'sq_02_relic_collector')
    ).toBe(true);
    expect(session.sim.worldFlags.has('flag_sq_relic_collector_done')).toBe(true);
    expect(session.completedQuestIds.has('sq_02_relic_collector')).toBe(true);
    expect(session.sim.inventory.tidal_charm).toBe(1);
    expect(session.sim.coins).toBe(coinsAfterChest + 200);
    closeDialogue(session);

    // Repeat talk to Scholar An -> MUST NOT duplicate tidal_charm or 200 coins
    const coinsAfterAn = session.sim.coins;
    const anRepeat = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(anRepeat.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.relic_scholar_an.done');
    expect(session.sim.inventory.tidal_charm).toBe(1);
    expect(session.sim.coins).toBe(coinsAfterAn);
  });

  it('TC-QA-S5-03 (AC-S5-04): all 3 activation orders (p1->p2->p3, p3->p2->p1, p2->p3->p1) keep bridge WATER until the 3rd pillar, then unlock all 6 bridge tiles', () => {
    const bundle = loadPart1WorldBundle();
    const pillarCoords = {
      p1: bundle.mapItems.mapObjects.find((o) => o.setsWorldFlag === 'flag_tidal_p1')!,
      p2: bundle.mapItems.mapObjects.find((o) => o.setsWorldFlag === 'flag_tidal_p2')!,
      p3: bundle.mapItems.mapObjects.find((o) => o.setsWorldFlag === 'flag_tidal_p3')!
    };
    const gate = bundle.mapItems.mapObjects.find((o) => o.uid === 'tidal_bridge_gate')!;
    expect(gate.unlockTiles).toHaveLength(6);

    const orders: Array<Array<'p1' | 'p2' | 'p3'>> = [
      ['p1', 'p2', 'p3'],
      ['p3', 'p2', 'p1'],
      ['p2', 'p3', 'p1']
    ];

    for (const order of orders) {
      const session = createOverworldSession();
      session.switchToMap('tidal_grotto_shrine', 3, 12, 'right');
      const ts = session.sim.map.tileSize;

      const assertAllBridgeTiles = (expectedCollision: number) => {
        for (const ut of gate.unlockTiles!) {
          const idx = ut.y * session.sim.map.width + ut.x;
          expect(session.sim.map.layers.collision[idx]).toBe(expectedCollision);
          if (expectedCollision === CollisionType.WALKABLE) {
            expect(session.sim.map.layers.ground[idx]).toBe(TileId.WOOD_BRIDGE);
          }
        }
      };

      // Initially closed (WATER)
      assertAllBridgeTiles(CollisionType.WATER);
      expect(session.sim.worldFlags.has('flag_tidal_bridge_open')).toBe(false);

      // Step 1 & Step 2: bridge MUST stay WATER
      for (let stepIdx = 0; stepIdx < 2; stepIdx++) {
        const key = order[stepIdx];
        const pillar = pillarCoords[key];
        session.sim.setPlayerPositionPx(pillar.x * ts + 8, pillar.y * ts + 8, 'down');
        const evs = session.tick(1 / 60, IDLE_INPUT);
        expect(evs.some((e) => e.type === 'floor_switch_activated' && e.flag === pillar.setsWorldFlag)).toBe(
          true
        );
        closeDialogue(session);

        expect(session.sim.worldFlags.has(pillar.setsWorldFlag!)).toBe(true);
        expect(session.sim.worldFlags.has('flag_tidal_bridge_open')).toBe(false);
        assertAllBridgeTiles(CollisionType.WATER);

        // Verify player cannot walk onto bridge tile (13, 11) while still WATER
        session.sim.setPlayerPositionPx(12 * ts + 10, 11 * ts + 8, 'right');
        session.tick(0.25, { ...IDLE_INPUT, moveX: 1 });
        expect(Math.floor(session.sim.player.x / ts)).toBeLessThan(13);
      }

      // Step 3: final pillar opens all 6 bridge tiles & sets flag_tidal_bridge_open
      const finalPillar = pillarCoords[order[2]];
      session.sim.setPlayerPositionPx(finalPillar.x * ts + 8, finalPillar.y * ts + 8, 'down');
      const finalEvs = session.tick(1 / 60, IDLE_INPUT);
      expect(
        finalEvs.some((e) => e.type === 'floor_switch_activated' && e.flag === 'flag_tidal_bridge_open')
      ).toBe(true);
      closeDialogue(session);

      expect(session.sim.worldFlags.has('flag_tidal_bridge_open')).toBe(true);
      assertAllBridgeTiles(CollisionType.WALKABLE);

      // Idempotency: stepping back onto an already-activated pillar does NOT re-trigger switch
      session.sim.setPlayerPositionPx(pillarCoords[order[0]].x * ts + 8, pillarCoords[order[0]].y * ts + 8, 'down');
      const repeatEvs = session.tick(1 / 60, IDLE_INPUT);
      expect(repeatEvs.some((e) => e.type === 'floor_switch_activated')).toBe(false);
    }

    // QuestTracker only advances mq_04 -> mq_05 when ALL 3 flags + bridge flag exist
    const tracker = new QuestTracker();
    const partialFlags = new Set([
      'flag_chosen_starter',
      'flag_glowwood_bridge_a_open',
      'flag_badge_forest',
      'flag_tidal_p1',
      'flag_tidal_p2'
    ]);
    expect(tracker.getActiveObjective(partialFlags)?.quest.id).toBe('mq_04_tidal_bridge');
  });

  it('TC-QA-S5-04 (AC-S5-05, BR-04): Leader Marina battle enforces isTrainerBattle rules (blocks run & capture without consuming orbs) and updates shrineSeals + tidal_seal on win', () => {
    const session = createOverworldSession();
    session.chooseStarter('verdapaw');
    session.sim.inventory.aether_orb = 3;
    session.sim.inventory.super_aether_orb = 2;
    const coinsBefore = session.sim.coins;

    session.switchToMap('tidal_grotto_shrine', 21, 12, 'right');
    const startEvs = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(
      startEvs.some((e) => e.type === 'trainer_battle_requested' && e.npc.id === 'npc_leader_marina')
    ).toBe(true);
    expect(session.getScreen()).toBe('battle');
    expect(session.battle).not.toBeNull();
    expect(session.battle!.isTrainerBattle).toBe(true);
    expect(session.battle!.trainerNameKey).toBe('npc.leader_marina.name');

    // Attempt to run via both GameSessionController.runFromBattle() and BattleSession.chooseRun() -> rejected!
    expect(session.runFromBattle()).toBe(false);
    expect(session.battle!.chooseRun()).toBe(false);
    expect(session.battle!.phase).toBe('command_select');
    expect(session.battle!.lastLog.key).toBe('battle.run_blocked_trainer');
    expect(session.getScreen()).toBe('battle');

    // Attempt to capture via throwBattleOrb() & chooseCaptureOrb() -> rejected by BR-04 & orbs untouched!
    const orbRes1 = session.throwBattleOrb('super_aether_orb');
    expect(orbRes1).toEqual({
      captured: false,
      blockedByTrainerRule: true,
      sentToBox: false
    });
    const orbRes2 = session.battle!.chooseCaptureOrb('aether_orb', session.sim.inventory);
    expect(orbRes2).toEqual({
      captured: false,
      blockedByTrainerRule: true,
      sentToBox: false
    });
    expect(session.battle!.captureFeedbackKey).toBe('battle.capture_blocked_trainer');
    expect(session.battle!.phase).toBe('command_select');
    expect(session.sim.inventory.super_aether_orb).toBe(2);
    expect(session.sim.inventory.aether_orb).toBe(3);

    // Defeat Marina's 3-creature lineup: pebblecrab 17, mistjelly 17, tidaldrake 18
    const teamSeen: Array<{ speciesId: string; level: number }> = [];
    for (let i = 0; i < 3; i++) {
      teamSeen.push({
        speciesId: session.battle!.enemy.speciesId,
        level: session.battle!.enemy.level
      });
      session.battle!.enemy.hp = 1;
      expect(session.selectBattleMove(0)).toBe(true);
      session.triggerBattleTiming();
    }
    expect(teamSeen).toEqual([
      { speciesId: 'pebblecrab', level: 17 },
      { speciesId: 'mistjelly', level: 17 },
      { speciesId: 'tidaldrake', level: 18 }
    ]);
    expect(session.battle!.phase).toBe('victory');

    session.finishBattle();

    expect(session.getScreen()).toBe('overworld');
    expect(session.battle).toBeNull();
    expect(session.shrineSeals.has('tidal_seal')).toBe(true);
    expect(session.sim.inventory.tidal_seal).toBe(1);
    expect(session.sim.worldFlags.has('flag_badge_tidal')).toBe(true);
    expect(session.defeatedTrainers.has('npc_leader_marina')).toBe(true);
    expect(session.completedQuestIds.has('mq_05_tidal_shrine')).toBe(true);
    expect(session.sim.coins).toBe(coinsBefore + 900);

    // Auto-save created on victory must preserve tidal_seal in shrineSeals & inventory
    const autoSaved = session.storage.loadFromSlot('auto');
    expect(autoSaved).not.toBeNull();
    expect(autoSaved!.player.shrineSeals).toContain('tidal_seal');
    expect(autoSaved!.inventory.tidal_seal).toBe(1);

    // Re-interacting with Marina after victory must show defeated dialogue, never re-battle
    const postWinEvs = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(postWinEvs.some((e) => e.type === 'trainer_battle_requested')).toBe(false);
    expect(session.getScreen()).toBe('overworld');
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.leader_marina.defeated1');
  });

  it('TC-QA-S5-05 (AC-S5-01, AC-S5-04, BR-05): Export -> Valid/Corrupt Save JSON round-trip preserves Act 2 maps, tidal_seal & 3-pillar bridge state without mutating state on corrupt input', () => {
    const act2Maps = ['harbor_town', 'cliffside_coast', 'tidal_grotto_shrine'] as const;

    for (const mapId of act2Maps) {
      const session = createOverworldSession();
      session.chooseStarter('pyrokit');
      session.shrineSeals.add('sylvan_seal');
      session.shrineSeals.add('tidal_seal');
      session.sim.inventory.sylvan_seal = 1;
      session.sim.inventory.tidal_seal = 1;
      session.sim.coins = 777;
      session.lastHavenRespawn = { mapId: 'harbor_town', x: 12, y: 9 };
      session.sim.worldFlags.add('flag_badge_forest');
      session.sim.worldFlags.add('flag_tidal_p1');
      session.sim.worldFlags.add('flag_tidal_p2');
      session.sim.worldFlags.add('flag_tidal_p3');
      session.sim.worldFlags.add('flag_tidal_bridge_open');
      session.sim.worldFlags.add('flag_badge_tidal');
      session.defeatedTrainers.add('npc_leader_marina');
      session.sim.defeatedTrainers.add('npc_leader_marina');
      session.switchToMap(mapId, 8, 11, 'left');

      const exported = session.exportSaveJson();
      const parsed = parseAndValidateSaveJson(exported);
      expect(parsed.valid).toBe(true);

      const restored = new GameSessionController('en', new MemorySaveStorage());
      const imp = restored.importSaveJson(exported);
      expect(imp).toEqual({ ok: true, errors: [] });
      expect(restored.sim.map.id).toBe(mapId);
      expect(Math.floor(restored.sim.player.x / restored.sim.map.tileSize)).toBe(8);
      expect(Math.floor(restored.sim.player.y / restored.sim.map.tileSize)).toBe(11);
      expect(restored.sim.player.facing).toBe('left');
      expect(restored.lastHavenRespawn).toEqual({ mapId: 'harbor_town', x: 12, y: 9 });
      expect(restored.shrineSeals.has('tidal_seal')).toBe(true);
      expect(restored.shrineSeals.has('sylvan_seal')).toBe(true);
      expect(restored.sim.inventory.tidal_seal).toBe(1);
      expect(restored.sim.worldFlags.has('flag_tidal_p1')).toBe(true);
      expect(restored.sim.worldFlags.has('flag_tidal_p2')).toBe(true);
      expect(restored.sim.worldFlags.has('flag_tidal_p3')).toBe(true);
      expect(restored.sim.worldFlags.has('flag_tidal_bridge_open')).toBe(true);
      expect(restored.defeatedTrainers.has('npc_leader_marina')).toBe(true);

      if (mapId === 'tidal_grotto_shrine') {
        const idx = 11 * restored.sim.map.width + 13;
        expect(restored.sim.map.layers.collision[idx]).toBe(CollisionType.WALKABLE);
        expect(restored.sim.map.layers.ground[idx]).toBe(TileId.WOOD_BRIDGE);
      }
    }

    // Partial pillar save (only p1 + p2) must keep bridge WATER after import
    const partialSession = createOverworldSession();
    partialSession.sim.worldFlags.add('flag_tidal_p1');
    partialSession.sim.worldFlags.add('flag_tidal_p2');
    partialSession.switchToMap('tidal_grotto_shrine', 6, 10, 'down');
    const partialJson = partialSession.exportSaveJson();
    const partialRestored = new GameSessionController('vi', new MemorySaveStorage());
    expect(partialRestored.importSaveJson(partialJson).ok).toBe(true);
    expect(partialRestored.sim.worldFlags.has('flag_tidal_bridge_open')).toBe(false);
    expect(partialRestored.sim.map.layers.collision[11 * partialRestored.sim.map.width + 13]).toBe(
      CollisionType.WATER
    );

    // Corrupt Save JSON cases must fail cleanly without mutating live session
    const liveSession = createOverworldSession();
    liveSession.chooseStarter('aquafin');
    liveSession.shrineSeals.add('tidal_seal');
    liveSession.sim.inventory.tidal_seal = 1;
    liveSession.sim.coins = 555;
    liveSession.switchToMap('harbor_town', 12, 11, 'down');
    const validObj = JSON.parse(liveSession.exportSaveJson()) as Record<string, unknown>;

    const corruptPayloads: string[] = [
      '{corrupt_json',
      '[]',
      JSON.stringify({ ...validObj, schemaVersion: 99 }),
      JSON.stringify({ ...validObj, player: { ...(validObj.player as object), coins: -1 } }),
      JSON.stringify({ ...validObj, player: { ...(validObj.player as object), mapId: '' } }),
      JSON.stringify({ ...validObj, player: { ...(validObj.player as object), shrineSeals: [123] } }),
      JSON.stringify({ ...validObj, party: [] }),
      JSON.stringify({ ...validObj, inventory: { tidal_seal: -2 } })
    ];

    for (const badJson of corruptPayloads) {
      const res = liveSession.importSaveJson(badJson);
      expect(res.ok).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
    }

    // Live session must remain completely intact after rejected corrupt imports
    expect(liveSession.sim.map.id).toBe('harbor_town');
    expect(liveSession.sim.coins).toBe(555);
    expect(liveSession.shrineSeals.has('tidal_seal')).toBe(true);
    expect(liveSession.sim.inventory.tidal_seal).toBe(1);
  });

  it('TC-QA-S5-06 (AC-S5-01, Architecture): enforces 100% src/domain/** purity (no engine/ui/app/DOM imports) and 100% VI <-> EN translation key & placeholder symmetry', () => {
    const domainDir = path.resolve(process.cwd(), 'src/domain');
    const domainFiles = fs
      .readdirSync(domainDir)
      .filter((f) => f.endsWith('.ts'));
    expect(domainFiles.length).toBeGreaterThanOrEqual(10);

    const forbiddenImportOrDom = [
      /from\s+['"]\.\.\/(engine|ui|app)\//,
      /from\s+['"]\.\.\/\.\.\/(engine|ui|app)\//,
      /\b(window|document|localStorage|sessionStorage|HTMLElement|CanvasRenderingContext2D|requestAnimationFrame)\b/
    ];

    for (const file of domainFiles) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      for (const pattern of forbiddenImportOrDom) {
        expect(content, `Domain purity violation in ${file} matching ${pattern}`).not.toMatch(pattern);
      }
    }

    const viMap = viDict as Record<string, string>;
    const enMap = enDict as Record<string, string>;
    const viKeys = Object.keys(viMap).sort();
    const enKeys = Object.keys(enMap).sort();
    expect(viKeys).toEqual(enKeys);

    const extractPlaceholders = (text: string): string[] =>
      Array.from(text.matchAll(/\{([a-zA-Z0-9_]+)\}/g))
        .map((m) => m[1])
        .sort();

    for (const k of viKeys) {
      expect(viMap[k].trim().length, `Empty VI value for '${k}'`).toBeGreaterThan(0);
      expect(enMap[k].trim().length, `Empty EN value for '${k}'`).toBeGreaterThan(0);
      expect(
        extractPlaceholders(viMap[k]),
        `Placeholder mismatch between VI and EN for '${k}'`
      ).toEqual(extractPlaceholders(enMap[k]));
    }

    // Spot-check all Slice 5 new i18n keys exist in both dictionaries
    const requiredSlice5Keys = [
      'map.harbor_town.name',
      'map.cliffside_coast.name',
      'map.tidal_grotto_shrine.name',
      'item.dew_tea_leaf.name',
      'item.tidal_seal.name',
      'quest.mq_04.title',
      'quest.mq_05.title',
      'quest.sq_01.title',
      'quest.sq_02.title',
      'quest.sq_03.title',
      'npc.leader_marina.name',
      'npc.fisher_tam.name',
      'npc.tea_master_mai.name',
      'npc.dex_researcher_khoa.name',
      'npc.relic_scholar_an.name',
      'portal.sylvan_to_harbor_locked'
    ];
    for (const key of requiredSlice5Keys) {
      expect(viMap[key]).toBeTruthy();
      expect(enMap[key]).toBeTruthy();
    }
  });
});
