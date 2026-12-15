import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import charactersData from '../../src/data/characters.config.json';
import itemsData from '../../src/data/items.config.json';
import { loadPart1WorldBundle, validateWorldMapsBundle } from '../../src/domain/mapRegistry';
import { QuestTracker } from '../../src/domain/questEngine';
import { parseAndValidateSaveJson } from '../../src/domain/saveSystem';
import {
  SKY_HOTSPRING_SHOP_ITEM_IDS,
  STARTER_VILLAGE_SHOP_ITEM_IDS,
  buyShopItem,
  sellShopItem
} from '../../src/domain/shopSystem';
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
  for (let i = 0; i < 12 && session.sim.dialogue.isOpen(); i++) {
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

describe('Independent QA Edge & Negative Cases — Slice 6 (AC-S6-01..AC-S6-05)', () => {
  it('TC-QA-S6-01 (AC-S6-01, BR-01): validates all 11 Part 1 maps, 2-way portals with no instant loop, walkable ambientCritters, no invisible TileIds (13/14/15/16/20/21/22), valid spriteIds & rejects corrupted bundles', () => {
    const bundle = loadPart1WorldBundle();
    const expectedMapIds = [
      'starter_village',
      'emerald_meadow',
      'traveler_campfire',
      'glowshroom_woods',
      'sylvan_shrine',
      'harbor_town',
      'cliffside_coast',
      'tidal_grotto_shrine',
      'sky_hotspring_haven',
      'storm_summit_sanctum',
      'northern_astral_gate'
    ].sort();

    expect(Object.keys(bundle.maps).sort()).toEqual(expectedMapIds);

    const report = validateWorldMapsBundle(bundle, viDict, enDict);
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);

    const validSpriteIds = new Set(Object.keys(charactersData.characters));
    // Renderer only draws decor tileIds {0, 10, 11, 12, 17, 18, 19}; 13..16 & 20..22 are starter_village-only building markers
    const renderableDecorIds = new Set<number>([
      TileId.NONE,
      TileId.FLOWER_SWAY,
      TileId.TREE_BASE,
      TileId.WOOD_FENCE,
      TileId.BOULDER,
      TileId.LANTERN_POST,
      TileId.WOOD_BENCH
    ]);
    const renderableGroundIds = new Set<number>([
      TileId.GRASS_PLAIN,
      TileId.GRASS_TUFT,
      TileId.STONE_PATH,
      TileId.WOOD_BRIDGE,
      TileId.WATER_STREAM,
      TileId.LEDGE_SOUTH,
      TileId.LEDGE_EAST,
      TileId.STREAM_GAP,
      TileId.PLAZA_TILE,
      TileId.GARDEN_SOIL
    ]);
    const invisibleBuildingTileIds = new Set<number>([
      TileId.HOUSE_WALL,
      TileId.HOUSE_DOOR,
      TileId.LAB_WALL,
      TileId.LAB_DOOR,
      TileId.TREE_CANOPY,
      TileId.HOUSE_ROOF,
      TileId.LAB_ROOF
    ]);

    for (const [mapId, map] of Object.entries(bundle.maps)) {
      // Every portal across all 11 maps must have a reverse portal and land on walkable non-portal ground
      expect(map.portals.length).toBeGreaterThanOrEqual(1);
      for (const portal of map.portals) {
        const targetMap = bundle.maps[portal.targetMapId];
        expect(targetMap, `Missing targetMap '${portal.targetMapId}'`).toBeDefined();

        const hasReverse = targetMap.portals.some((rp) => rp.targetMapId === mapId);
        expect(hasReverse, `Portal '${portal.id}' (${mapId} -> ${portal.targetMapId}) lacks reverse portal`).toBe(
          true
        );

        const tIdx = portal.targetY * targetMap.width + portal.targetX;
        expect(
          targetMap.layers.collision[tIdx],
          `Portal '${portal.id}' target (${portal.targetX},${portal.targetY}) not walkable`
        ).toBe(CollisionType.WALKABLE);

        const landsOnPortal = targetMap.portals.some((tp) =>
          isTileInsidePortal(portal.targetX, portal.targetY, tp)
        );
        expect(
          landsOnPortal,
          `Portal '${portal.id}' target (${portal.targetX},${portal.targetY}) lands inside target portal (loop risk)`
        ).toBe(false);
      }

      // Every NPC spriteId must exist in characters.config.json
      for (const npc of map.npcs) {
        expect(validSpriteIds.has(npc.spriteId), `Invalid spriteId '${npc.spriteId}' on '${npc.id}'`).toBe(
          true
        );
      }

      // Every ambientCritter must spawn on WALKABLE tile
      for (const cr of map.ambientCritters ?? []) {
        const idx = cr.homeY * map.width + cr.homeX;
        expect(
          map.layers.collision[idx],
          `Ambient critter '${cr.id}' on '${mapId}' at (${cr.homeX},${cr.homeY}) not WALKABLE`
        ).toBe(CollisionType.WALKABLE);
      }

      // Ground tiles must all be valid ground tiles
      for (const g of map.layers.ground) {
        expect(renderableGroundIds.has(g), `Invalid ground tileId ${g} on '${mapId}'`).toBe(true);
      }

      // Non-starter_village maps must NOT contain invisible TileIds (13/14/15/16/20/21/22)
      if (mapId !== 'starter_village') {
        for (const d of map.layers.decor) {
          expect(
            invisibleBuildingTileIds.has(d),
            `Invisible building TileId ${d} leaked into decor layer of '${mapId}'`
          ).toBe(false);
          expect(renderableDecorIds.has(d), `Unrendered decor TileId ${d} on '${mapId}'`).toBe(true);
        }
        for (const o of map.layers.overhead) {
          expect(
            o === TileId.NONE || o === TileId.ARCH_TOP,
            `Unrendered overhead TileId ${o} on '${mapId}'`
          ).toBe(true);
        }
      }
    }

    // Explicit 2-way portal pair checks & runtime traversal across Act 3 chain (no instant portal loop)
    const act3Pairs: Array<[string, string, string, string]> = [
      ['tidal_grotto_shrine', 'tidal_to_hotspring', 'sky_hotspring_haven', 'hotspring_to_tidal'],
      ['sky_hotspring_haven', 'hotspring_to_storm_summit', 'storm_summit_sanctum', 'storm_to_hotspring'],
      ['storm_summit_sanctum', 'storm_to_astral_gate', 'northern_astral_gate', 'astral_to_storm_summit']
    ];
    for (const [mapA, pAId, mapB, pBId] of act3Pairs) {
      const pA = bundle.maps[mapA].portals.find((p) => p.id === pAId);
      const pB = bundle.maps[mapB].portals.find((p) => p.id === pBId);
      expect(pA?.targetMapId).toBe(mapB);
      expect(pB?.targetMapId).toBe(mapA);
    }

    const session = createOverworldSession();
    session.sim.worldFlags.add('flag_badge_tidal');
    session.sim.worldFlags.add('flag_part1_cleared');
    const ts = session.sim.map.tileSize;

    const traverse = (
      fromMap: string,
      tx: number,
      ty: number,
      moveX: number,
      toMap: string,
      expectedX: number,
      expectedY: number
    ) => {
      session.switchToMap(fromMap, tx, ty, moveX > 0 ? 'right' : 'left');
      const evs = session.tick(1 / 60, { ...IDLE_INPUT, moveX });
      expect(evs.some((e) => e.type === 'portal_triggered' && e.portal.targetMapId === toMap)).toBe(true);
      session.tick(0.25, IDLE_INPUT);
      session.tick(0.25, IDLE_INPUT);
      expect(session.sim.map.id).toBe(toMap);
      expect(Math.floor(session.sim.player.x / ts)).toBe(expectedX);
      expect(Math.floor(session.sim.player.y / ts)).toBe(expectedY);

      // Standing still on arrival tile must NOT trigger immediate return portal loop
      const idleEvs = session.tick(1 / 60, IDLE_INPUT);
      expect(idleEvs.some((e) => e.type === 'portal_triggered')).toBe(false);
      expect(session.sim.map.id).toBe(toMap);
    };

    traverse('tidal_grotto_shrine', 26, 12, 1, 'sky_hotspring_haven', 2, 11);
    traverse('sky_hotspring_haven', 26, 11, 1, 'storm_summit_sanctum', 2, 13);
    traverse('storm_summit_sanctum', 28, 13, 1, 'northern_astral_gate', 2, 10);
    traverse('northern_astral_gate', 1, 10, -1, 'storm_summit_sanctum', 27, 13);
    traverse('storm_summit_sanctum', 1, 13, -1, 'sky_hotspring_haven', 25, 11);
    traverse('sky_hotspring_haven', 1, 11, -1, 'tidal_grotto_shrine', 25, 12);

    // Negative bundle validation: corrupted spriteId, summonWild species & non-walkable portal target
    const broken = loadPart1WorldBundle();
    broken.maps.sky_hotspring_haven.npcs[0].spriteId = 'missing_sprite_404';
    const altar = broken.mapItems.mapObjects.find((o) => o.uid === 'hotspring_crystal_altar')!;
    altar.summonWild!.speciesId = 'missing_species_999';
    const p = broken.maps.storm_summit_sanctum.portals.find((x) => x.id === 'storm_to_astral_gate')!;
    broken.maps.northern_astral_gate.layers.collision[
      p.targetY * broken.maps.northern_astral_gate.width + p.targetX
    ] = CollisionType.SOLID;
    const brokenReport = validateWorldMapsBundle(broken, viDict, enDict);
    expect(brokenReport.valid).toBe(false);
    expect(brokenReport.errors.some((e) => e.includes('missing_sprite_404'))).toBe(true);
    expect(brokenReport.errors.some((e) => e.includes('missing_species_999'))).toBe(true);
    expect(brokenReport.errors.some((e) => e.includes('storm_to_astral_gate') && e.includes('not walkable'))).toBe(
      true
    );
  });

  it('TC-QA-S6-02 (AC-S6-02): Crystal Altar summons capturable wild #023 Crystag Lv.21, sq_04_dex_18 enforces 17 vs 18 boundary -> aether_charm, and sq_05_crystag_mystery blocks duplicate rewards', () => {
    const bundle = loadPart1WorldBundle();
    const session = createOverworldSession();
    session.chooseStarter('pyrokit');
    session.sim.inventory.super_aether_orb = 5;
    session.switchToMap('sky_hotspring_haven', 15, 9, 'up');
    const ts = session.sim.map.tileSize;

    // 1. sq_04_dex_18 boundary: 17 seen -> blocked; 18 seen -> rewards aether_charm + 450 coins; repeat -> no duplicate
    const sageLan = bundle.maps.sky_hotspring_haven.npcs.find((n) => n.id === 'npc_dex_sage_lan')!;
    const dexBatch17 = [
      'pyrokit', 'aquafin', 'verdapaw', 'breezeling', 'mossbun',
      'sparkmite', 'sporecap', 'pebblecrab', 'mistjelly', 'embermole',
      'voltlynx', 'briarhare', 'flarevulp', 'tidaldrake', 'florapanther',
      'thunderfang', 'galewing'
    ];
    for (const sp of dexBatch17) session.roster.markSeen(sp);
    expect(session.roster.getDexCounts().seen).toBe(17);

    const coinsBeforeLan = session.sim.coins;
    session.sim.setPlayerPositionPx(sageLan.x * ts + 8, (sageLan.y + 1) * ts + 2, 'up');
    const lanAt17 = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(lanAt17.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.dex_sage_lan.not_ready');
    expect(session.sim.worldFlags.has('flag_sq_dex_18_done')).toBe(false);
    expect(session.sim.inventory.aether_charm).toBeUndefined();
    expect(session.sim.coins).toBe(coinsBeforeLan);
    closeDialogue(session);

    // Exactly 18 seen -> completes sq_04_dex_18 and grants aether_charm
    session.roster.markSeen('magmaclaw');
    expect(session.roster.getDexCounts().seen).toBe(18);
    const lanAt18 = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(lanAt18.some((e) => e.type === 'side_quest_completed' && e.questId === 'sq_04_dex_18')).toBe(true);
    expect(session.sim.worldFlags.has('flag_sq_dex_18_done')).toBe(true);
    expect(session.completedQuestIds.has('sq_04_dex_18')).toBe(true);
    expect(session.sim.inventory.aether_charm).toBe(1);
    expect(session.sim.coins).toBe(coinsBeforeLan + 450);
    closeDialogue(session);

    // Repeat talk -> done dialogue, NO duplicate aether_charm or coins
    const coinsAfterLan = session.sim.coins;
    const lanRepeat = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(lanRepeat.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.dex_sage_lan.done');
    expect(session.sim.inventory.aether_charm).toBe(1);
    expect(session.sim.coins).toBe(coinsAfterLan);
    closeDialogue(session);

    // 2. sq_05_crystag_mystery before Crystal Altar -> not ready, no reward
    const hermitMinh = bundle.maps.sky_hotspring_haven.npcs.find((n) => n.id === 'npc_crystal_hermit_minh')!;
    const coinsBeforeMinh = session.sim.coins;
    session.sim.setPlayerPositionPx(hermitMinh.x * ts + 8, (hermitMinh.y + 1) * ts + 2, 'up');
    const minhNotReady = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(minhNotReady.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.crystal_hermit_minh.not_ready');
    expect(session.sim.worldFlags.has('flag_sq_crystag_done')).toBe(false);
    expect(session.sim.inventory.super_aether_orb).toBe(5);
    expect(session.sim.coins).toBe(coinsBeforeMinh);
    closeDialogue(session);

    // 3. Crystal Altar summons wild #023 Crystag Lv.21 -> can run away & re-summon, then capture via chooseCaptureOrb
    const altar = bundle.mapItems.mapObjects.find((o) => o.uid === 'hotspring_crystal_altar')!;
    session.sim.setPlayerPositionPx(altar.x * ts + 8, (altar.y + 1) * ts + 4, 'up');
    const summonEvs = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(summonEvs.some((e) => e.type === 'wild_encounter' && e.speciesId === 'crystag' && e.level === 21)).toBe(
      true
    );
    expect(session.getScreen()).toBe('battle');
    expect(session.battle?.isTrainerBattle).toBe(false);
    expect(session.battle?.enemy.speciesId).toBe('crystag');
    expect(session.battle?.enemy.level).toBe(21);
    expect(session.sim.worldFlags.has('flag_crystag_awakened')).toBe(true);

    // Wild battle allows running away, and altar remains re-interactable
    expect(session.runFromBattle()).toBe(true);
    expect(session.battle?.phase).toBe('escaped');
    session.finishBattle();
    expect(session.getScreen()).toBe('overworld');

    // Re-interact altar and capture #023 Crystag Lv.21 via BattleSession.chooseCaptureOrb
    const rngSpy = vi.spyOn(Math, 'random').mockReturnValue(0.01);
    try {
      session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
      expect(session.getScreen()).toBe('battle');
      expect(session.battle?.enemy.speciesId).toBe('crystag');
      expect(session.battle?.enemy.level).toBe(21);
      session.battle!.enemy.hp = 1;

      const capRes = session.battle!.chooseCaptureOrb('super_aether_orb', session.sim.inventory);
      expect(capRes.blockedByTrainerRule).toBe(false);
      expect(capRes.captured).toBe(true);
      expect(session.battle!.phase).toBe('captured');
    } finally {
      rngSpy.mockRestore();
    }
    session.finishBattle();
    expect(session.roster.party.some((c) => c.speciesId === 'crystag' && c.level === 21)).toBe(true);
    expect(session.roster.exportDexIds().caughtIds).toContain('crystag');

    // 4. Complete sq_05_crystag_mystery -> grants 4 super_aether_orb + 400 coins; repeat blocked!
    const orbsAfterCapture = session.sim.inventory.super_aether_orb;
    expect(orbsAfterCapture).toBe(4);
    session.sim.setPlayerPositionPx(hermitMinh.x * ts + 8, (hermitMinh.y + 1) * ts + 2, 'up');
    const minhDone = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(minhDone.some((e) => e.type === 'side_quest_completed' && e.questId === 'sq_05_crystag_mystery')).toBe(
      true
    );
    expect(session.sim.worldFlags.has('flag_sq_crystag_done')).toBe(true);
    expect(session.completedQuestIds.has('sq_05_crystag_mystery')).toBe(true);
    expect(session.sim.inventory.super_aether_orb).toBe(8);
    expect(session.sim.coins).toBe(coinsBeforeMinh + 400);
    closeDialogue(session);

    const coinsAfterMinh = session.sim.coins;
    const minhRepeat = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(minhRepeat.some((e) => e.type === 'side_quest_completed')).toBe(false);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.crystal_hermit_minh.done');
    expect(session.sim.inventory.super_aether_orb).toBe(8);
    expect(session.sim.coins).toBe(coinsAfterMinh);
  });

  it('TC-QA-S6-03 (AC-S6-03): both Storm Summit switch orders (p1->p2 & p2->p1) keep all 6 bridge tiles WATER until 2nd switch, then persist open bridge across Export/Import JSON', () => {
    const bundle = loadPart1WorldBundle();
    const p1 = bundle.mapItems.mapObjects.find((o) => o.uid === 'storm_switch_west')!;
    const p2 = bundle.mapItems.mapObjects.find((o) => o.uid === 'storm_switch_east')!;
    const gate = bundle.mapItems.mapObjects.find((o) => o.uid === 'storm_gate_bridge')!;
    expect(gate.unlockTiles).toHaveLength(6);

    const orders = [
      [p1, p2],
      [p2, p1]
    ] as const;

    for (const [first, second] of orders) {
      const session = createOverworldSession();
      session.switchToMap('storm_summit_sanctum', 3, 13, 'right');
      const ts = session.sim.map.tileSize;

      const assertAllBridge = (expectedCol: number) => {
        for (const ut of gate.unlockTiles!) {
          const idx = ut.y * session.sim.map.width + ut.x;
          expect(session.sim.map.layers.collision[idx]).toBe(expectedCol);
          if (expectedCol === CollisionType.WALKABLE) {
            expect(session.sim.map.layers.ground[idx]).toBe(TileId.WOOD_BRIDGE);
          }
        }
      };

      assertAllBridge(CollisionType.WATER);
      expect(session.sim.worldFlags.has('flag_storm_bridge_open')).toBe(false);

      // Activate 1st switch -> bridge stays WATER and blocks crossing
      session.sim.setPlayerPositionPx(first.x * ts + 8, first.y * ts + 8, 'up');
      const ev1 = session.tick(1 / 60, IDLE_INPUT);
      expect(ev1.some((e) => e.type === 'floor_switch_activated' && e.flag === first.setsWorldFlag)).toBe(true);
      closeDialogue(session);
      expect(session.sim.worldFlags.has('flag_storm_bridge_open')).toBe(false);
      assertAllBridge(CollisionType.WATER);

      session.sim.setPlayerPositionPx(12 * ts + 10, 12 * ts + 8, 'right');
      session.tick(0.25, { ...IDLE_INPUT, moveX: 1 });
      expect(Math.floor(session.sim.player.x / ts)).toBeLessThan(13);

      // Export/Import with only 1 switch keeps bridge WATER
      const partialRestored = new GameSessionController('en', new MemorySaveStorage());
      expect(partialRestored.importSaveJson(session.exportSaveJson()).ok).toBe(true);
      expect(partialRestored.sim.worldFlags.has('flag_storm_bridge_open')).toBe(false);
      for (const ut of gate.unlockTiles!) {
        const idx = ut.y * partialRestored.sim.map.width + ut.x;
        expect(partialRestored.sim.map.layers.collision[idx]).toBe(CollisionType.WATER);
      }

      // Activate 2nd switch -> opens all 6 bridge tiles & allows crossing to east court
      session.sim.setPlayerPositionPx(second.x * ts + 8, second.y * ts + 8, 'up');
      const ev2 = session.tick(1 / 60, IDLE_INPUT);
      expect(ev2.some((e) => e.type === 'floor_switch_activated' && e.flag === 'flag_storm_bridge_open')).toBe(true);
      closeDialogue(session);
      expect(session.sim.worldFlags.has('flag_storm_bridge_open')).toBe(true);
      assertAllBridge(CollisionType.WALKABLE);

      // Stepping onto already-activated switch does not re-trigger
      session.sim.setPlayerPositionPx(first.x * ts + 8, first.y * ts + 8, 'up');
      const repeatEv = session.tick(1 / 60, IDLE_INPUT);
      expect(repeatEv.some((e) => e.type === 'floor_switch_activated')).toBe(false);

      // Export/Import JSON preserves all 6 WALKABLE WOOD_BRIDGE tiles
      const fullRestored = new GameSessionController('en', new MemorySaveStorage());
      expect(fullRestored.importSaveJson(session.exportSaveJson()).ok).toBe(true);
      expect(fullRestored.sim.worldFlags.has('flag_storm_bridge_open')).toBe(true);
      for (const ut of gate.unlockTiles!) {
        const idx = ut.y * fullRestored.sim.map.width + ut.x;
        expect(fullRestored.sim.map.layers.collision[idx]).toBe(CollisionType.WALKABLE);
        expect(fullRestored.sim.map.layers.ground[idx]).toBe(TileId.WOOD_BRIDGE);
      }
    }
  });

  it('TC-QA-S6-04 (AC-S6-03, AC-S6-04, BR-04): Volt enforces BR-04 & grants storm_seal; Aetherion blocks without flag_badge_storm, defeat does NOT set part1Cleared, and win sets part1Cleared + victoryModalOpen', () => {
    const session = createOverworldSession();
    session.chooseStarter('aquafin');
    session.sim.inventory.aether_orb = 4;
    session.sim.inventory.super_aether_orb = 2;
    session.lastHavenRespawn = { mapId: 'sky_hotspring_haven', x: 11, y: 9 };

    session.switchToMap('storm_summit_sanctum', 24, 13, 'right');
    const ts = session.sim.map.tileSize;

    // 1. Challenge Boss Aetherion before flag_badge_storm -> blocked cleanly
    const blockedAeth = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(blockedAeth.some((e) => e.type === 'trainer_battle_requested')).toBe(false);
    expect(session.getScreen()).toBe('overworld');
    expect(session.sim.dialogue.isOpen()).toBe(true);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.boss_aetherion.locked');
    expect(session.expansionHooks.part1Cleared).toBe(false);
    expect(session.isVictoryModalOpen()).toBe(false);
    closeDialogue(session);

    // 2. Challenge Leader Volt -> BR-04 blocks run & capture without consuming orbs; win grants storm_seal
    session.sim.setPlayerPositionPx(18 * ts + 8, 13 * ts + 8, 'right');
    const voltStart = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(voltStart.some((e) => e.type === 'trainer_battle_requested' && e.npc.id === 'npc_leader_volt')).toBe(true);
    expect(session.getScreen()).toBe('battle');
    expect(session.battle!.isTrainerBattle).toBe(true);

    expect(session.runFromBattle()).toBe(false);
    expect(session.battle!.lastLog.key).toBe('battle.run_blocked_trainer');
    expect(session.throwBattleOrb('super_aether_orb')).toEqual({
      captured: false,
      blockedByTrainerRule: true,
      sentToBox: false
    });
    expect(session.battle!.captureFeedbackKey).toBe('battle.capture_blocked_trainer');
    expect(session.sim.inventory.super_aether_orb).toBe(2);

    const voltTeam: Array<{ speciesId: string; level: number }> = [];
    for (let i = 0; i < 3; i++) {
      voltTeam.push({ speciesId: session.battle!.enemy.speciesId, level: session.battle!.enemy.level });
      session.battle!.enemy.hp = 1;
      expect(session.selectBattleMove(0)).toBe(true);
      session.triggerBattleTiming();
    }
    expect(voltTeam).toEqual([
      { speciesId: 'lumivolt', level: 22 },
      { speciesId: 'galewing', level: 22 },
      { speciesId: 'thunderfang', level: 23 }
    ]);
    expect(session.battle!.phase).toBe('victory');
    session.finishBattle();

    expect(session.sim.worldFlags.has('flag_badge_storm')).toBe(true);
    expect(session.sim.inventory.storm_seal).toBe(1);
    expect(session.shrineSeals.has('storm_seal')).toBe(true);
    expect(session.completedQuestIds.has('mq_06_storm_summit')).toBe(true);
    expect(session.expansionHooks.part1Cleared).toBe(false);
    expect(session.isVictoryModalOpen()).toBe(false);

    // 3. Lose to Boss Aetherion -> safe retreat to sky_hotspring_haven; MUST NOT set part1Cleared or victoryModalOpen!
    session.sim.setPlayerPositionPx(24 * ts + 8, 13 * ts + 8, 'right');
    session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(session.getScreen()).toBe('battle');
    expect(session.battle!.isTrainerBattle).toBe(true);

    // Also verify BR-04 on Aetherion battle
    expect(session.runFromBattle()).toBe(false);
    expect(session.throwBattleOrb('aether_orb')).toEqual({
      captured: false,
      blockedByTrainerRule: true,
      sentToBox: false
    });
    expect(session.sim.inventory.aether_orb).toBe(4);

    // Force defeat_safe_retreat
    for (const m of session.roster.party) {
      m.hp = 0;
    }
    expect(session.battle!.checkBattleResolution()).toBe('defeat_safe_retreat');
    session.finishBattle();

    expect(session.getScreen()).toBe('overworld');
    expect(session.sim.map.id).toBe('sky_hotspring_haven');
    expect(session.roster.party[0].hp).toBe(session.roster.party[0].maxHp);
    expect(session.sim.worldFlags.has('flag_part1_cleared')).toBe(false);
    expect(session.expansionHooks.part1Cleared).toBe(false);
    expect(session.isVictoryModalOpen()).toBe(false);
    expect(session.defeatedTrainers.has('npc_boss_aetherion')).toBe(false);

    // 4. Re-challenge & defeat Boss Aetherion -> sets flag_part1_cleared, expansionHooks.part1Cleared & opens victoryModalOpen
    session.switchToMap('storm_summit_sanctum', 24, 13, 'right');
    session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(session.getScreen()).toBe('battle');
    const bossTeam: Array<{ speciesId: string; level: number }> = [];
    for (let i = 0; i < 2; i++) {
      bossTeam.push({ speciesId: session.battle!.enemy.speciesId, level: session.battle!.enemy.level });
      session.battle!.enemy.hp = 1;
      expect(session.selectBattleMove(0)).toBe(true);
      session.triggerBattleTiming();
    }
    expect(bossTeam).toEqual([
      { speciesId: 'crystag', level: 25 },
      { speciesId: 'aetherion', level: 26 }
    ]);
    expect(session.battle!.phase).toBe('victory');
    session.finishBattle();

    expect(session.getScreen()).toBe('overworld');
    expect(session.sim.worldFlags.has('flag_part1_cleared')).toBe(true);
    expect(session.expansionHooks.part1Cleared).toBe(true);
    expect(session.isVictoryModalOpen()).toBe(true);
    expect(session.completedQuestIds.has('mq_07_part1_finale')).toBe(true);
    expect(session.storage.loadFromSlot('auto')?.expansionHooks.part1Cleared).toBe(true);
  });

  it('TC-QA-S6-05 (AC-S6-05, BR-04, BR-07): Northern Astral Gate blocks before flag_part1_cleared, allows capturing wild #024 Aetherion Lv.26, deduplicates astral_shard_north & round-trips expansionHooks + all 3 shrineSeals', () => {
    const session = createOverworldSession();
    session.chooseStarter('verdapaw');
    session.shrineSeals.add('sylvan_seal');
    session.shrineSeals.add('tidal_seal');
    session.shrineSeals.add('storm_seal');
    session.sim.inventory.sylvan_seal = 1;
    session.sim.inventory.tidal_seal = 1;
    session.sim.inventory.storm_seal = 1;
    session.sim.inventory.super_aether_orb = 5;

    // 1. Portal storm_to_astral_gate blocks when flag_part1_cleared is absent
    session.switchToMap('storm_summit_sanctum', 27, 13, 'right');
    const ts = session.sim.map.tileSize;
    const blockedEvs = session.tick(0.25, { ...IDLE_INPUT, moveX: 1 });
    expect(blockedEvs.some((e) => e.type === 'portal_blocked' && e.portalId === 'storm_to_astral_gate')).toBe(
      true
    );
    expect(session.sim.map.id).toBe('storm_summit_sanctum');
    expect(Math.floor(session.sim.player.x / ts)).toBeLessThan(28);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('portal.storm_to_astral_locked');
    closeDialogue(session);

    // 2. Grant flag_part1_cleared -> enter northern_astral_gate
    session.sim.worldFlags.add('flag_part1_cleared');
    session.expansionHooks.part1Cleared = true;
    session.sim.setPlayerPositionPx(28 * ts + 8, 13 * ts + 8, 'right');
    const openEvs = session.tick(1 / 60, { ...IDLE_INPUT, moveX: 1 });
    expect(
      openEvs.some((e) => e.type === 'portal_triggered' && e.portal.targetMapId === 'northern_astral_gate')
    ).toBe(true);
    session.tick(0.25, IDLE_INPUT);
    session.tick(0.25, IDLE_INPUT);
    expect(session.sim.map.id).toBe('northern_astral_gate');

    // 3. Encounter & capture wild #024 Aetherion Lv.26 (isTrainerBattle === false)
    const wildAeth = session.startWildBattle('aetherion', 26, () => 0.01);
    expect(wildAeth.isTrainerBattle).toBe(false);
    expect(wildAeth.enemy.speciesId).toBe('aetherion');
    expect(wildAeth.enemy.level).toBe(26);
    wildAeth.enemy.hp = 1;
    const capRes = session.throwBattleOrb('super_aether_orb');
    expect(capRes).toEqual({
      captured: true,
      blockedByTrainerRule: false,
      sentToBox: false
    });
    expect(session.battle!.phase).toBe('captured');
    session.finishBattle();
    expect(session.roster.party.some((c) => c.speciesId === 'aetherion' && c.level === 26)).toBe(true);
    expect(session.roster.exportDexIds().caughtIds).toContain('aetherion');

    // 4. Inspect Northern Astral Monument multiple times -> only 1 'astral_shard_north'
    session.sim.setPlayerPositionPx(12 * ts + 8, 7 * ts + 4, 'up');
    for (let i = 0; i < 3; i++) {
      session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
      closeDialogue(session);
    }
    expect(session.expansionHooks.northernAstralGateInspected).toBe(true);
    expect(session.expansionHooks.astralRelicShards.filter((s) => s === 'astral_shard_north')).toHaveLength(1);
    expect(session.sim.worldFlags.has('flag_northern_astral_gate_inspected')).toBe(true);
    expect(session.completedQuestIds.has('mq_08_astral_gate_epilogue')).toBe(true);

    // 5. Export/Import JSON preserves all expansionHooks & all 3 shrineSeals
    const exported = session.exportSaveJson();
    const parsed = parseAndValidateSaveJson(exported);
    expect(parsed.valid).toBe(true);

    const restored = new GameSessionController('en', new MemorySaveStorage());
    expect(restored.importSaveJson(exported)).toEqual({ ok: true, errors: [] });
    expect(restored.sim.map.id).toBe('northern_astral_gate');
    expect(restored.expansionHooks).toEqual({
      part1Cleared: true,
      northernAstralGateInspected: true,
      astralRelicShards: ['astral_shard_north'],
      reservedSanctuaryPlotLevel: 0
    });
    expect(Array.from(restored.shrineSeals).sort()).toEqual(['storm_seal', 'sylvan_seal', 'tidal_seal']);
    expect(restored.sim.inventory.sylvan_seal).toBe(1);
    expect(restored.sim.inventory.tidal_seal).toBe(1);
    expect(restored.sim.inventory.storm_seal).toBe(1);
    expect(restored.roster.exportDexIds().caughtIds).toContain('aetherion');

    // Corrupt expansionHooks payloads fail cleanly without mutating live session
    const validObj = JSON.parse(exported) as Record<string, unknown>;
    const corruptPayloads = [
      JSON.stringify({
        ...validObj,
        expansionHooks: { ...(validObj.expansionHooks as object), part1Cleared: 'yes' }
      }),
      JSON.stringify({
        ...validObj,
        expansionHooks: { ...(validObj.expansionHooks as object), astralRelicShards: [123] }
      }),
      JSON.stringify({
        ...validObj,
        expansionHooks: { ...(validObj.expansionHooks as object), reservedSanctuaryPlotLevel: -1 }
      })
    ];
    for (const bad of corruptPayloads) {
      const res = restored.importSaveJson(bad);
      expect(res.ok).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
    }
    expect(restored.expansionHooks.part1Cleared).toBe(true);
    expect(restored.shrineSeals.size).toBe(3);

    // QuestTracker completes mq_08 after monument inspection when prior main flags are present
    const tracker = new QuestTracker();
    const allMainFlags = new Set(restored.sim.worldFlags);
    allMainFlags.add('flag_glowwood_bridge_a_open');
    allMainFlags.add('flag_badge_forest');
    allMainFlags.add('flag_tidal_bridge_open');
    allMainFlags.add('flag_badge_tidal');
    allMainFlags.add('flag_badge_storm');
    expect(tracker.getActiveObjective(allMainFlags)).toBeNull();
  });

  it('TC-QA-S6-06 (FR-S6-04, Architecture): SKY_HOTSPRING_SHOP_ITEM_IDS includes aether_charm (buy/sell works, storm_seal unsellable), 100% src/domain purity & 100% VI <-> EN symmetry', () => {
    expect(SKY_HOTSPRING_SHOP_ITEM_IDS).toContain('aether_charm');
    for (const baseId of STARTER_VILLAGE_SHOP_ITEM_IDS) {
      expect(SKY_HOTSPRING_SHOP_ITEM_IDS).toContain(baseId);
    }

    const aetherCharm = itemsData.items.find((i) => i.id === 'aether_charm')!;
    const stormSeal = itemsData.items.find((i) => i.id === 'storm_seal')!;
    expect(aetherCharm).toBeDefined();
    expect(aetherCharm.buyPrice).toBe(750);
    expect(aetherCharm.sellPrice).toBe(375);

    // Domain shopSystem buy/sell tests
    const inv: Record<string, number> = {};
    expect(buyShopItem(500, inv, aetherCharm as never, 1)).toEqual({
      ok: false,
      coins: 500,
      errorKey: 'shop.error_no_coins'
    });
    expect(buyShopItem(1000, inv, aetherCharm as never, 0)).toEqual({
      ok: false,
      coins: 1000,
      errorKey: 'shop.error_invalid_qty'
    });
    const bought = buyShopItem(1000, inv, aetherCharm as never, 1);
    expect(bought).toEqual({ ok: true, coins: 250 });
    expect(inv.aether_charm).toBe(1);

    const sold = sellShopItem(bought.coins, inv, aetherCharm as never, 1);
    expect(sold).toEqual({ ok: true, coins: 625 });
    expect(inv.aether_charm).toBeUndefined();

    expect(sellShopItem(625, inv, aetherCharm as never, 1)).toEqual({
      ok: false,
      coins: 625,
      errorKey: 'shop.error_not_enough_item'
    });
    inv.storm_seal = 1;
    expect(sellShopItem(625, inv, stormSeal as never, 1)).toEqual({
      ok: false,
      coins: 625,
      errorKey: 'shop.error_cannot_sell'
    });

    // GameSessionController shop flow via npc_merchant_son on sky_hotspring_haven
    const session = createOverworldSession();
    session.switchToMap('sky_hotspring_haven', 8, 9, 'up');
    const shopEvs = session.tick(1 / 60, { ...IDLE_INPUT, interactPressed: true });
    expect(shopEvs.some((e) => e.type === 'shop_opened' && e.shopId === 'sky_hotspring_haven')).toBe(true);
    expect(session.isShopOpen()).toBe(true);

    session.sim.coins = 1000;
    expect(session.buyShopItemById('aether_charm', 1)).toEqual({ ok: true, coins: 250 });
    expect(session.sim.inventory.aether_charm).toBe(1);
    expect(session.sellShopItemById('aether_charm', 1)).toEqual({ ok: true, coins: 625 });
    expect(session.sim.inventory.aether_charm).toBeUndefined();

    // 100% src/domain/** purity check
    const domainDir = path.resolve(process.cwd(), 'src/domain');
    const domainFiles = fs.readdirSync(domainDir).filter((f) => f.endsWith('.ts'));
    expect(domainFiles.length).toBeGreaterThanOrEqual(10);
    const forbiddenPatterns = [
      /from\s+['"]\.\.\/(engine|ui|app)\//,
      /from\s+['"]\.\.\/\.\.\/(engine|ui|app)\//,
      /\b(window|document|localStorage|sessionStorage|HTMLElement|CanvasRenderingContext2D|requestAnimationFrame)\b/
    ];
    for (const file of domainFiles) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      for (const pat of forbiddenPatterns) {
        expect(content, `Domain purity violation in ${file}`).not.toMatch(pat);
      }
    }

    // 100% VI <-> EN translation symmetry + placeholder match + Slice 6 spot checks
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
      expect(extractPlaceholders(viMap[k]), `Placeholder mismatch on '${k}'`).toEqual(
        extractPlaceholders(enMap[k])
      );
    }

    const requiredSlice6Keys = [
      'map.sky_hotspring_haven.name',
      'map.storm_summit_sanctum.name',
      'map.northern_astral_gate.name',
      'item.storm_seal.name',
      'item.aether_charm.name',
      'quest.mq_06.title',
      'quest.mq_07.title',
      'quest.mq_08.title',
      'quest.sq_04.title',
      'quest.sq_05.title',
      'npc.leader_volt.name',
      'npc.boss_aetherion.name',
      'npc.dex_sage_lan.name',
      'npc.crystal_hermit_minh.name',
      'victory.title',
      'victory.continue_btn',
      'shop.title_hotspring',
      'portal.tidal_to_hotspring_locked',
      'portal.storm_to_astral_locked'
    ];
    for (const key of requiredSlice6Keys) {
      expect(viMap[key], `Missing VI key '${key}'`).toBeTruthy();
      expect(enMap[key], `Missing EN key '${key}'`).toBeTruthy();
    }
  });
});
