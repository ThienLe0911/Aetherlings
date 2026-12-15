import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import { createInitialCaretakerState } from '../../src/domain/befriendSystem';
import { canCookRecipe, cookRecipe, listCampfireRecipes } from '../../src/domain/cookingSystem';
import { RosterManager } from '../../src/domain/creatureProgression';
import { loadCreatureDataBundle } from '../../src/domain/dataLoader';
import {
  loadAct1WorldBundle,
  loadCaretakerWorldBundle,
  loadPart1WorldBundle,
  validateWorldMapsBundle
} from '../../src/domain/mapRegistry';
import {
  advanceGardenProgress,
  collectHarvestBasket,
  GARDEN_PLOT_COUNT,
  harvestPlot,
  listCropConfigs,
  plantSeed,
  SANCTUARY_PLOT_TILE_COORDS,
  waterPlot
} from '../../src/domain/sanctuaryGarden';
import { CollisionType, TileId } from '../../src/domain/types';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

const RENDERED_GROUND_TILES = new Set<number>([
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

const RENDERED_DECOR_TILES = new Set<number>([
  TileId.NONE,
  TileId.FLOWER_SWAY,
  TileId.TREE_BASE,
  TileId.WOOD_FENCE,
  TileId.BOULDER,
  TileId.LANTERN_POST,
  TileId.WOOD_BENCH
]);

const STARTER_BUILDING_DECOR_TILES = new Set<number>([
  TileId.HOUSE_WALL,
  TileId.HOUSE_DOOR,
  TileId.LAB_WALL,
  TileId.LAB_DOOR
]);

const STARTER_BUILDING_OVERHEAD_TILES = new Set<number>([
  TileId.TREE_CANOPY,
  TileId.HOUSE_ROOF,
  TileId.LAB_ROOF
]);

describe('Independent QA Edge & Negative Cases — Slice 9 (AC-S9-01..AC-S9-04)', () => {
  it('TC-QA-S9-01 (AC-S9-01): all 12 maps in loadCaretakerWorldBundle have no invisible TileIds, valid portals/obstacles/critters, and intact sanctuary_garden layout', () => {
    const act1 = loadAct1WorldBundle();
    const part1 = loadPart1WorldBundle();
    const caretaker = loadCaretakerWorldBundle();

    expect(Object.keys(act1.maps).length).toBe(5);
    expect(Object.keys(part1.maps).length).toBe(11);
    expect(Object.keys(caretaker.maps).length).toBe(12);
    expect(part1.maps['sanctuary_garden']).toBeUndefined();
    expect(act1.maps['sanctuary_garden']).toBeUndefined();

    const report = validateWorldMapsBundle(caretaker, viDict, enDict);
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);

    for (const [mapId, map] of Object.entries(caretaker.maps)) {
      const len = map.width * map.height;
      expect(map.layers.ground.length, `${mapId} ground length`).toBe(len);
      expect(map.layers.decor.length, `${mapId} decor length`).toBe(len);
      expect(map.layers.collision.length, `${mapId} collision length`).toBe(len);
      expect(map.layers.overhead.length, `${mapId} overhead length`).toBe(len);

      // 1. No invisible / unrendered TileId in any layer
      for (let i = 0; i < len; i++) {
        const g = map.layers.ground[i];
        const d = map.layers.decor[i];
        const o = map.layers.overhead[i];
        expect(RENDERED_GROUND_TILES.has(g), `${mapId} ground[${i}]=${g} unrendered`).toBe(true);
        const decorOk =
          RENDERED_DECOR_TILES.has(d) ||
          (mapId === 'starter_village' && STARTER_BUILDING_DECOR_TILES.has(d));
        expect(decorOk, `${mapId} decor[${i}]=${d} unrendered`).toBe(true);
        const overheadOk =
          o === 0 ||
          o === TileId.ARCH_TOP ||
          (mapId === 'starter_village' && STARTER_BUILDING_OVERHEAD_TILES.has(o));
        expect(overheadOk, `${mapId} overhead[${i}]=${o} unrendered`).toBe(true);
      }

      // 2. Portals must not overlap obstacles, NPCs, or non-walkable tiles
      const mapObjectsOnMap = caretaker.mapItems.mapObjects.filter((obj) => obj.mapId === mapId);
      for (const portal of map.portals) {
        for (let py = portal.y; py < portal.y + portal.height; py++) {
          for (let px = portal.x; px < portal.x + portal.width; px++) {
            expect(px >= 0 && px < map.width && py >= 0 && py < map.height).toBe(true);
            const col = map.layers.collision[py * map.width + px];
            expect(col, `${mapId} portal ${portal.id} at (${px},${py}) not walkable`).toBe(
              CollisionType.WALKABLE
            );
            const overlapsObj = mapObjectsOnMap.some((obj) => obj.x === px && obj.y === py);
            expect(overlapsObj, `${mapId} portal ${portal.id} overlaps mapObject`).toBe(false);
            const overlapsNpc = map.npcs.some((npc) => npc.x === px && npc.y === py);
            expect(overlapsNpc, `${mapId} portal ${portal.id} overlaps NPC`).toBe(false);
          }
        }
      }

      // 3. Every ambientCritter sits on WALKABLE tile in bounds with wanderRadius > 0
      for (const critter of map.ambientCritters ?? []) {
        expect(critter.homeX).toBeGreaterThanOrEqual(0);
        expect(critter.homeX).toBeLessThan(map.width);
        expect(critter.homeY).toBeGreaterThanOrEqual(0);
        expect(critter.homeY).toBeLessThan(map.height);
        expect(critter.wanderRadius).toBeGreaterThan(0);
        const col = map.layers.collision[critter.homeY * map.width + critter.homeX];
        expect(col, `${mapId} critter ${critter.id} not on WALKABLE`).toBe(CollisionType.WALKABLE);
      }
    }

    // 4. Sanctuary Garden specific invariants
    const sg = caretaker.maps['sanctuary_garden'];
    expect(sg.isSafeHaven).toBe(true);
    expect(sg.portals).toEqual([]);
    expect(SANCTUARY_PLOT_TILE_COORDS.length).toBe(GARDEN_PLOT_COUNT);

    const soilTiles: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < sg.height; y++) {
      for (let x = 0; x < sg.width; x++) {
        if (sg.layers.ground[y * sg.width + x] === TileId.GARDEN_SOIL) {
          soilTiles.push({ x, y });
        }
      }
    }
    expect(soilTiles.length).toBe(GARDEN_PLOT_COUNT);
    const sgObjects = caretaker.mapItems.mapObjects.filter((o) => o.mapId === 'sanctuary_garden');
    for (const coord of SANCTUARY_PLOT_TILE_COORDS) {
      const idx = coord.y * sg.width + coord.x;
      expect(sg.layers.ground[idx]).toBe(TileId.GARDEN_SOIL);
      expect(sg.layers.collision[idx]).toBe(CollisionType.WALKABLE);
      expect(sg.layers.decor[idx]).toBe(0);
      expect(sg.layers.overhead[idx]).toBe(0);
      expect(sgObjects.some((o) => o.x === coord.x && o.y === coord.y)).toBe(false);
      expect(sg.spawn.x === coord.x && sg.spawn.y === coord.y).toBe(false);
    }

    // Sanctuary interactive objects exist and have at least 1 adjacent WALKABLE tile
    for (const uid of ['sanctuary_waystone', 'sanctuary_garden_board', 'sanctuary_cooking_fire']) {
      const obj = sgObjects.find((o) => o.uid === uid);
      expect(obj, `Missing ${uid}`).toBeDefined();
      const hasAdjacentWalkable = [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0]
      ].some(([dx, dy]) => {
        const ax = obj!.x + dx;
        const ay = obj!.y + dy;
        return (
          ax >= 0 &&
          ay >= 0 &&
          ax < sg.width &&
          ay < sg.height &&
          sg.layers.collision[ay * sg.width + ax] === CollisionType.WALKABLE
        );
      });
      expect(hasAdjacentWalkable, `${uid} unreachable`).toBe(true);
    }
  });

  it('TC-QA-S9-02 (AC-S9-03): sanctuaryGarden rejects out-of-bounds plots, occupied plots, unknown seeds, missing/zero/negative seeds, empty watering, and premature harvesting', () => {
    const cBundle = loadCreatureDataBundle();
    const state = createInitialCaretakerState();
    const inv: Record<string, number> = {
      meadow_berry_seed: 2,
      glow_shroom_spore: 0,
      harbor_tea_seed: -3
    };

    // 1. Out-of-bounds plotIndex for plantSeed
    for (const badIdx of [-1, 8, 99, Number.NaN]) {
      const res = plantSeed(state, badIdx, 'meadow_berry_seed', inv);
      expect(res.ok).toBe(false);
      expect(res.errorKey).toBe('garden.err_invalid_plot');
      expect(inv.meadow_berry_seed).toBe(2);
    }

    // 2. Non-existent seedId (including passing cropId instead of seedId)
    for (const badSeed of ['non_existent_seed', 'meadow_berry', '']) {
      const res = plantSeed(state, 0, badSeed, inv);
      expect(res.ok).toBe(false);
      expect(res.errorKey).toBe('garden.err_invalid_seed');
      expect(state.gardenPlots[0].seedId).toBeNull();
      expect(inv.meadow_berry_seed).toBe(2);
    }

    // 3. Missing, zero, or negative seed count in inventory
    for (const emptySeed of ['astral_lotus_seed', 'glow_shroom_spore', 'harbor_tea_seed']) {
      const res = plantSeed(state, 0, emptySeed, inv);
      expect(res.ok).toBe(false);
      expect(res.errorKey).toBe('garden.err_no_seed');
      expect(state.gardenPlots[0].seedId).toBeNull();
    }
    expect(inv.glow_shroom_spore).toBe(0);
    expect(inv.harbor_tea_seed).toBe(-3);

    // 4. Watering & harvesting empty or out-of-bounds plots -> ok: false
    for (const badIdx of [-1, 0, 8]) {
      expect(waterPlot(state, badIdx)).toEqual({ ok: false, errorKey: 'garden.err_plot_empty' });
      expect(
        harvestPlot(state, badIdx, inv, [], cBundle.creatures.creatures)
      ).toEqual({ ok: false, errorKey: 'garden.err_plot_empty' });
    }

    // 5. Plant plot 0 successfully, then try planting again on occupied plot 0
    expect(plantSeed(state, 0, 'meadow_berry_seed', inv).ok).toBe(true);
    expect(inv.meadow_berry_seed).toBe(1);
    const occupiedRes = plantSeed(state, 0, 'meadow_berry_seed', inv);
    expect(occupiedRes.ok).toBe(false);
    expect(occupiedRes.errorKey).toBe('garden.err_plot_occupied');
    expect(inv.meadow_berry_seed).toBe(1);

    // 6. Harvest when growthPct is 50% (< 100%) -> rejected without clearing plot or adding crop
    state.gardenPlots[0].growthPct = 50;
    const earlyHarvest = harvestPlot(state, 0, inv, [], cBundle.creatures.creatures);
    expect(earlyHarvest.ok).toBe(false);
    expect(earlyHarvest.errorKey).toBe('garden.err_not_ready');
    expect(state.gardenPlots[0].seedId).toBe('meadow_berry_seed');
    expect(inv.meadow_berry).toBeUndefined();

    // Even at 99.99% (< 100%) -> rejected
    state.gardenPlots[0].growthPct = 99.99;
    expect(harvestPlot(state, 0, inv, [], cBundle.creatures.creatures).ok).toBe(false);

    // Planting last seed (qty 1 -> 0) deletes key cleanly
    expect(plantSeed(state, 1, 'meadow_berry_seed', inv).ok).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(inv, 'meadow_berry_seed')).toBe(false);
  });

  it('TC-QA-S9-03 (AC-S9-03): sanctuaryGarden exact water/fire/grass formulas, non-element Box auto-harvest, 10000-step no-wilt & collectHarvestBasket edge cases', () => {
    const cBundle = loadCreatureDataBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 5);
    const crops = listCropConfigs();
    expect(crops.length).toBe(6);

    // 1. Exact formula check for meadow_berry_seed (stepsToGrow = 40, baseYield = 2):
    // Unwatered solo, 10 steps => (10/40)*100 * 0.4 * 1.0 = 10%
    const sUnwatered = createInitialCaretakerState();
    plantSeed(sUnwatered, 0, 'meadow_berry_seed', { meadow_berry_seed: 1 });
    advanceGardenProgress(sUnwatered, 10, [], cBundle.creatures.creatures);
    expect(sUnwatered.gardenPlots[0].growthPct).toBe(10);

    // Negative stepsDelta must not shrink growthPct
    advanceGardenProgress(sUnwatered, -50, [], cBundle.creatures.creatures);
    expect(sUnwatered.gardenPlots[0].growthPct).toBe(10);

    // Watered solo, 10 steps => (10/40)*100 * 1.0 * 1.0 = 25%
    const sWatered = createInitialCaretakerState();
    plantSeed(sWatered, 0, 'meadow_berry_seed', { meadow_berry_seed: 1 });
    waterPlot(sWatered, 0);
    advanceGardenProgress(sWatered, 10, [], cBundle.creatures.creatures);
    expect(sWatered.gardenPlots[0].growthPct).toBe(25);

    // Water Box creature (aquafin) auto-waters before calculating growth => 25%
    const sWaterBox = createInitialCaretakerState();
    plantSeed(sWaterBox, 0, 'meadow_berry_seed', { meadow_berry_seed: 1 });
    const waterBoxRes = advanceGardenProgress(
      sWaterBox,
      10,
      [roster.createWild('aquafin', 4)],
      cBundle.creatures.creatures
    );
    expect(waterBoxRes.autoWatered).toBe(true);
    expect(waterBoxRes.fireSpeedBonus).toBe(false);
    expect(waterBoxRes.grassYieldBonus).toBe(false);
    expect(sWaterBox.gardenPlots[0].watered).toBe(true);
    expect(sWaterBox.gardenPlots[0].growthPct).toBe(25);

    // Fire Box creature (pyrokit) on watered plot, 10 steps => 25 * 1.35 = 33.75% (+35% exact)
    const sFireBox = createInitialCaretakerState();
    plantSeed(sFireBox, 0, 'meadow_berry_seed', { meadow_berry_seed: 1 });
    waterPlot(sFireBox, 0);
    const fireBoxRes = advanceGardenProgress(
      sFireBox,
      10,
      [roster.createWild('pyrokit', 4)],
      cBundle.creatures.creatures
    );
    expect(fireBoxRes.autoWatered).toBe(false);
    expect(fireBoxRes.fireSpeedBonus).toBe(true);
    expect(sFireBox.gardenPlots[0].growthPct).toBe(33.75);

    // 2. Mature crop (100%) without Box Aetherling NEVER wilts even after 10000 steps
    advanceGardenProgress(sWatered, 10000, [], cBundle.creatures.creatures);
    expect(sWatered.gardenPlots[0].growthPct).toBe(100);
    expect(sWatered.gardenPlots[0].seedId).toBe('meadow_berry_seed');
    expect(sWatered.gardenPlots[0].cropId).toBe('meadow_berry');
    expect(sWatered.harvestBasket).toEqual({});

    // 3. Neutral-element Box Aetherling (electric sparkmite, not water/fire/grass)
    //    still auto-harvests at 100% into harvestBasket with baseYield (no +1 bonus), no wilt
    const sNeutralBox = createInitialCaretakerState();
    plantSeed(sNeutralBox, 2, 'astral_lotus_seed', { astral_lotus_seed: 1 });
    const neutralRes = advanceGardenProgress(
      sNeutralBox,
      500,
      [roster.createWild('sparkmite', 4)],
      cBundle.creatures.creatures
    );
    expect(neutralRes.autoWatered).toBe(false);
    expect(neutralRes.fireSpeedBonus).toBe(false);
    expect(neutralRes.grassYieldBonus).toBe(false);
    expect(neutralRes.autoHarvested).toEqual({ astral_lotus: 1 });
    expect(sNeutralBox.gardenPlots[2].seedId).toBeNull();
    expect(sNeutralBox.harvestBasket).toEqual({ astral_lotus: 1 });

    // 4. Grass Box Aetherling (mossbun) grants +1 yield on both auto-harvest & manual harvestPlot
    const sGrassBox = createInitialCaretakerState();
    plantSeed(sGrassBox, 0, 'meadow_berry_seed', { meadow_berry_seed: 1 });
    const grassBoxCreatures = [roster.createWild('mossbun', 4)];
    const grassRes = advanceGardenProgress(
      sGrassBox,
      500,
      grassBoxCreatures,
      cBundle.creatures.creatures
    );
    expect(grassRes.grassYieldBonus).toBe(true);
    expect(grassRes.autoHarvested).toEqual({ meadow_berry: 3 }); // baseYield 2 + 1
    expect(sGrassBox.harvestBasket.meadow_berry).toBe(3);

    // Manual harvestPlot with grass Box creature on astral_lotus (baseYield 1 + 1 = 2)
    plantSeed(sGrassBox, 1, 'astral_lotus_seed', { astral_lotus_seed: 1 });
    sGrassBox.gardenPlots[1].growthPct = 100;
    const invManual: Record<string, number> = {};
    const manRes = harvestPlot(
      sGrassBox,
      1,
      invManual,
      grassBoxCreatures,
      cBundle.creatures.creatures
    );
    expect(manRes).toEqual({ ok: true, cropId: 'astral_lotus', quantity: 2 });
    expect(invManual.astral_lotus).toBe(2);

    // 5. collectHarvestBasket: empty basket & multi-crop basket
    const emptyState = createInitialCaretakerState();
    const emptyInv: Record<string, number> = { meadow_berry: 1 };
    expect(collectHarvestBasket(emptyState, emptyInv)).toEqual({});
    expect(emptyInv).toEqual({ meadow_berry: 1 });

    const multiState = createInitialCaretakerState();
    multiState.harvestBasket = { meadow_berry: 3, astral_lotus: 2, coast_mint: 0 };
    const multiInv: Record<string, number> = { meadow_berry: 2 };
    const collected = collectHarvestBasket(multiState, multiInv);
    expect(collected).toEqual({ meadow_berry: 3, astral_lotus: 2 });
    expect(multiInv).toEqual({ meadow_berry: 5, astral_lotus: 2 });
    expect(multiState.harvestBasket).toEqual({});
  });

  it('TC-QA-S9-04 (AC-S9-03): cookingSystem handles unknown recipes, atomic partial-missing ingredients, buffType: null, fainted revive, and HP/STA clamping', () => {
    const cBundle = loadCreatureDataBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'verdapaw', 6);
    roster.addCapturedCreature(roster.createWild('aquafin', 6));
    const state = createInitialCaretakerState();

    // 1. Unknown recipeId -> rejected without touching inventory or buff
    const invUnknown: Record<string, number> = { meadow_berry: 5 };
    const resUnknown = cookRecipe('mystery_soup_999', invUnknown, state, roster);
    expect(resUnknown.ok).toBe(false);
    expect(resUnknown.errorKey).toBe('cooking.err_unknown_recipe');
    expect(invUnknown.meadow_berry).toBe(5);
    expect(state.activeMealBuff).toBeNull();

    // 2. Missing 1 of 3 ingredients (astral_lotus_feast needs astral_lotus:1, glow_shroom:1, hotspring_herb:1)
    //    MUST NOT deduct ANY present ingredient!
    const invPartial3: Record<string, number> = { astral_lotus: 2, glow_shroom: 3 };
    const resPartial3 = cookRecipe('astral_lotus_feast', invPartial3, state, roster);
    expect(resPartial3.ok).toBe(false);
    expect(resPartial3.errorKey).toBe('cooking.err_missing_ingredients');
    expect(invPartial3).toEqual({ astral_lotus: 2, glow_shroom: 3 });

    // Missing quantity on 1 of 2 ingredients (meadow_berry_tart needs meadow_berry:2, honey_berry:1)
    const invShortQty: Record<string, number> = { meadow_berry: 1, honey_berry: 2 };
    expect(canCookRecipe(listCampfireRecipes().find((r) => r.id === 'meadow_berry_tart')!, invShortQty)).toBe(false);
    expect(cookRecipe('meadow_berry_tart', invShortQty, state, roster).ok).toBe(false);
    expect(invShortQty).toEqual({ meadow_berry: 1, honey_berry: 2 });

    // 3. Recipe with buffType: null & cureStatus: true (coast_mint_soup)
    //    - Does NOT set activeMealBuff
    //    - Revives fainted member (hp=0) to 50% maxHp, clears status, and clamps alive member <= maxHp/maxStamina
    roster.party[0].hp = roster.party[0].maxHp - 5;
    roster.party[0].stamina = roster.party[0].maxStamina - 2;
    roster.party[0].status = 'paralysis';
    roster.party[1].hp = 0;
    roster.party[1].stamina = 0;
    roster.party[1].status = 'burn';

    const invSoup: Record<string, number> = { coast_mint: 2, meadow_berry: 1 };
    const soupRes = cookRecipe('coast_mint_soup', invSoup, state, roster);
    expect(soupRes.ok).toBe(true);
    expect(invSoup).toEqual({});
    expect(state.activeMealBuff).toBeNull();
    expect(roster.party[0].hp).toBe(roster.party[0].maxHp);
    expect(roster.party[0].stamina).toBe(roster.party[0].maxStamina);
    expect(roster.party[0].status).toBe('none');
    expect(roster.party[1].hp).toBe(Math.max(1, Math.round(roster.party[1].maxHp * 0.5)));
    expect(roster.party[1].stamina).toBe(Math.min(roster.party[1].maxStamina, 18));
    expect(roster.party[1].status).toBe('none');

    // 4. Recipe with cureStatus: false (meadow_berry_tart) does NOT revive fainted member or cure status
    roster.party[0].hp = 5;
    roster.party[0].status = 'burn';
    roster.party[1].hp = 0;
    roster.party[1].status = 'paralysis';
    const invTart: Record<string, number> = { meadow_berry: 2, honey_berry: 1 };
    expect(cookRecipe('meadow_berry_tart', invTart, state, roster).ok).toBe(true);
    expect(roster.party[0].hp).toBe(Math.min(roster.party[0].maxHp, 25));
    expect(roster.party[0].status).toBe('burn');
    expect(roster.party[1].hp).toBe(0);
    expect(roster.party[1].status).toBe('paralysis');
    expect(state.activeMealBuff).toEqual({ buffType: 'bond_boost', remainingStepsOrBattles: 5 });

    // 5. Cooking a buffType: null recipe afterwards does not overwrite existing activeMealBuff,
    //    and astral_lotus_feast (heal 999/999) clamps strictly to maxHp / maxStamina
    const invStew: Record<string, number> = { hotspring_herb: 2 };
    expect(cookRecipe('hotspring_herbal_stew', invStew, state, roster).ok).toBe(true);
    expect(state.activeMealBuff).toEqual({ buffType: 'bond_boost', remainingStepsOrBattles: 5 });

    const invFeast: Record<string, number> = { astral_lotus: 1, glow_shroom: 1, hotspring_herb: 1 };
    expect(cookRecipe('astral_lotus_feast', invFeast, state, roster).ok).toBe(true);
    for (const m of roster.party) {
      expect(m.hp).toBeLessThanOrEqual(m.maxHp);
      expect(m.stamina).toBeLessThanOrEqual(m.maxStamina);
    }
    expect(state.activeMealBuff).toEqual({ buffType: 'exp_boost', remainingStepsOrBattles: 5 });
  });

  it('TC-QA-S9-05 (AC-S9-02, AC-S9-03): GameSessionController rejects Sanctuary teleport on all wild maps & inside sanctuary, handles null/invalid returnWaystone fallback, and advances garden on real tick() steps', () => {
    const storage = new MemorySaveStorage();
    const session = new GameSessionController('vi', storage);
    session.startNewJourney();
    session.tick(0.45);
    session.tick(0.45);

    const bundle = loadCaretakerWorldBundle();
    const wildMapIds = Object.values(bundle.maps)
      .filter((m) => !m.isSafeHaven)
      .map((m) => m.id);
    expect(wildMapIds.length).toBeGreaterThanOrEqual(3);

    // 1. returnFromSanctuary rejected when not in sanctuary_garden
    expect(session.returnFromSanctuary()).toBe(false);

    // 2. teleportToSanctuary rejected on EVERY wild map
    for (const wildId of wildMapIds) {
      session.switchToMap(wildId);
      expect(session.teleportToSanctuary(), `Should reject teleport on ${wildId}`).toBe(false);
      expect(session.sim.map.id).toBe(wildId);
      expect(session.caretakerState.returnWaystone).toBeNull();
    }

    // 3. Teleport from starter_village -> inside sanctuary_garden, repeated teleportToSanctuary rejected
    session.switchToMap('starter_village', 12, 12, 'down');
    expect(session.teleportToSanctuary()).toBe(true);
    expect(session.sim.map.id).toBe('sanctuary_garden');
    const savedRw = structuredClone(session.caretakerState.returnWaystone);
    expect(savedRw?.mapId).toBe('starter_village');

    expect(session.teleportToSanctuary()).toBe(false);
    expect(session.sim.map.id).toBe('sanctuary_garden');
    expect(session.caretakerState.returnWaystone).toEqual(savedRw);

    // 4. Fallback to starter_village when returnWaystone is null or points to invalid mapId
    session.caretakerState.returnWaystone = null;
    expect(session.returnFromSanctuary()).toBe(true);
    expect(session.sim.map.id).toBe('starter_village');
    expect(session.caretakerState.returnWaystone).toBeNull();

    session.switchToMap('sanctuary_garden', 12, 7, 'down');
    session.caretakerState.returnWaystone = {
      mapId: 'corrupted_unknown_map',
      x: 100,
      y: 100,
      facing: 'up'
    };
    expect(session.returnFromSanctuary()).toBe(true);
    expect(session.sim.map.id).toBe('starter_village');
    expect(session.caretakerState.returnWaystone).toBeNull();

    // 5. Real walking ticks on emerald_meadow advance gardenPlots without mutating emerald_meadow map
    session.sim.inventory.meadow_berry_seed = 1;
    expect(session.plantGardenSeed(0, 'meadow_berry_seed').ok).toBe(true);
    expect(session.waterGardenPlot(0).ok).toBe(true);

    session.switchToMap('emerald_meadow', 10, 8, 'right');
    const meadowCollisionBefore = [...session.sim.map.layers.collision];
    const meadowObjectsCountBefore = session.sim.objects.length;

    // Idle tick does not advance garden
    session.tick(0.2, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: false,
      settingsPressed: false
    });
    expect(session.caretakerState.gardenPlots[0].growthPct).toBe(0);

    // Walking ticks move player >= 16px per step and advance gardenPlots
    for (let i = 0; i < 12; i++) {
      session.tick(0.05, {
        moveX: 1,
        moveY: 0,
        dash: false,
        jumpPressed: false,
        interactPressed: false,
        settingsPressed: false
      });
    }
    expect(session.caretakerState.gardenPlots[0].growthPct).toBeGreaterThan(0);
    expect(session.sim.map.id).toBe('emerald_meadow');
    expect(session.sim.map.layers.collision).toEqual(meadowCollisionBefore);
    expect(session.sim.objects.length).toBe(meadowObjectsCountBefore);
  });

  it('TC-QA-S9-06 (AC-S9-04, Architecture & Security): XSS-safe UI, pure domain modules, symmetric VI/EN placeholders, and >= 48px button styling', () => {
    const root = process.cwd();

    // 1. UI modals must not use innerHTML / outerHTML / insertAdjacentHTML / document.write
    for (const relPath of ['src/ui/gardenModal.ts', 'src/ui/cookingModal.ts']) {
      const src = fs.readFileSync(path.resolve(root, relPath), 'utf8');
      expect(src, `${relPath} uses innerHTML`).not.toMatch(/\.innerHTML\s*=/);
      expect(src, `${relPath} uses outerHTML`).not.toMatch(/\.outerHTML\s*=/);
      expect(src, `${relPath} uses insertAdjacentHTML`).not.toMatch(/insertAdjacentHTML/);
      expect(src, `${relPath} uses document.write`).not.toMatch(/document\.write/);
      // Must not downgrade buttons to wood-btn-sm
      expect(src, `${relPath} uses wood-btn-sm`).not.toMatch(/wood-btn-sm/);
      expect(src, `${relPath} should use wood-btn`).toMatch(/wood-btn/);
    }

    // 2. Domain modules must not import UI/engine/app or touch browser globals
    for (const relPath of ['src/domain/sanctuaryGarden.ts', 'src/domain/cookingSystem.ts']) {
      const src = fs.readFileSync(path.resolve(root, relPath), 'utf8');
      expect(src, `${relPath} touches DOM/browser globals`).not.toMatch(
        /\b(window|document|localStorage|sessionStorage|HTMLElement|fetch)\b/
      );
      expect(src, `${relPath} imports ui/engine/app`).not.toMatch(
        /from\s+['"]\.\.\/(ui|engine|app)\//
      );
    }

    // 3. CSS enforces >= 48px touch target for .wood-btn and .hud-settings-btn (used by btn-hud-sanctuary)
    const hudSrc = fs.readFileSync(path.resolve(root, 'src/ui/hud.ts'), 'utf8');
    expect(hudSrc).toMatch(/class="hud-settings-btn is-hidden" data-testid="btn-hud-sanctuary"/);

    const cssSrc = fs.readFileSync(path.resolve(root, 'src/styles/main.css'), 'utf8');
    const woodBtnBlock = cssSrc.match(/\.wood-btn\s*\{[^}]*\}/)?.[0] ?? '';
    const hudBtnBlock = cssSrc.match(/\.hud-settings-btn\s*\{[^}]*\}/)?.[0] ?? '';
    expect(woodBtnBlock).toMatch(/min-height:\s*48px/);
    expect(woodBtnBlock).toMatch(/min-width:\s*48px/);
    expect(hudBtnBlock).toMatch(/min-height:\s*48px/);
    expect(hudBtnBlock).toMatch(/min-width:\s*48px/);

    // 4. 100% symmetric VI/EN dictionary keys & matching placeholders, plus all Slice 9 keys present
    const viMap = viDict as Record<string, string>;
    const enMap = enDict as Record<string, string>;
    expect(Object.keys(viMap).sort()).toEqual(Object.keys(enMap).sort());

    const extractPlaceholders = (s: string) =>
      Array.from(s.matchAll(/\{([a-zA-Z0-9_]+)\}/g))
        .map((m) => m[1])
        .sort();

    for (const key of Object.keys(viMap)) {
      expect(viMap[key].trim().length, `Empty VI key '${key}'`).toBeGreaterThan(0);
      expect(enMap[key].trim().length, `Empty EN key '${key}'`).toBeGreaterThan(0);
      expect(extractPlaceholders(viMap[key]), `Placeholder mismatch '${key}'`).toEqual(
        extractPlaceholders(enMap[key])
      );
    }

    const slice9Keys = [
      'map.sanctuary_garden.name',
      'map.sanctuary_garden.subtitle',
      'hud.sanctuary_visit_btn',
      'hud.sanctuary_return_btn',
      'sanctuary.teleported_toast',
      'sanctuary.returned_toast',
      'garden.title',
      'garden.caretakers_summary',
      'garden.basket_status',
      'garden.basket_empty',
      'garden.collect_basket_btn',
      'garden.basket_collected_toast',
      'garden.auto_harvest_toast',
      'garden.plot_label',
      'garden.plot_empty',
      'garden.watered_yes',
      'garden.watered_no',
      'garden.plant_btn',
      'garden.water_btn',
      'garden.harvest_btn',
      'garden.err_invalid_plot',
      'garden.err_plot_occupied',
      'garden.err_invalid_seed',
      'garden.err_no_seed',
      'garden.err_plot_empty',
      'garden.err_not_ready',
      'cooking.title',
      'cooking.active_buff',
      'cooking.no_buff',
      'cooking.cook_btn',
      'cooking.cooked_toast',
      'cooking.err_unknown_recipe',
      'cooking.err_missing_ingredients',
      'cooking.buff_bond_boost',
      'cooking.buff_guard_boost',
      'cooking.buff_exp_boost',
      'cooking.buff_stamina_regen',
      'obj.sanctuary_waystone.line1',
      'obj.sanctuary_board.line1',
      'obj.sanctuary_cooking.line1'
    ];
    for (const key of slice9Keys) {
      expect(viMap[key], `Missing Slice 9 VI key '${key}'`).toBeDefined();
      expect(enMap[key], `Missing Slice 9 EN key '${key}'`).toBeDefined();
    }
    for (const crop of listCropConfigs()) {
      expect(viMap[`item.${crop.seedId}.name`]).toBeDefined();
      expect(viMap[`item.${crop.cropId}.name`]).toBeDefined();
    }
    for (const recipe of listCampfireRecipes()) {
      expect(viMap[recipe.nameKey]).toBeDefined();
      expect(viMap[recipe.descKey]).toBeDefined();
    }
  });
});
