import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  MapConfig,
  MapInteractiveObject,
  MapItemsConfigFile
} from '../src/domain/types.ts';

const CollisionType = {
  WALKABLE: 0,
  SOLID: 1,
  WATER: 2,
  LEDGE_SOUTH: 3,
  LEDGE_EAST: 4,
  STREAM_GAP: 5,
  TALL_GRASS: 6
} as const;

const TileId = {
  GRASS_PLAIN: 0,
  GRASS_TUFT: 1,
  STONE_PATH: 2,
  WOOD_BRIDGE: 3,
  WATER_STREAM: 4,
  LEDGE_SOUTH: 5,
  LEDGE_EAST: 6,
  STREAM_GAP: 7,
  PLAZA_TILE: 8,
  NONE: 0,
  TREE_BASE: 11,
  BOULDER: 17,
  LANTERN_POST: 18,
  WOOD_BENCH: 19
} as const;

function createBorderedMap(
  id: string,
  width: number,
  height: number,
  borderTile: number,
  opts: Omit<MapConfig, 'id' | 'width' | 'height' | 'tileSize' | 'layers'>
): MapConfig {
  const size = width * height;
  const ground = new Array<number>(size).fill(TileId.GRASS_PLAIN);
  const decor = new Array<number>(size).fill(TileId.NONE);
  const collision = new Array<number>(size).fill(CollisionType.WALKABLE);
  const overhead = new Array<number>(size).fill(TileId.NONE);

  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      if ((x * 7 + y * 13) % 5 === 0) {
        ground[y * width + x] = TileId.GRASS_TUFT;
      }
    }
  }

  for (let x = 0; x < width; x++) {
    for (let y = 0; y < 2; y++) {
      collision[y * width + x] = CollisionType.SOLID;
      decor[y * width + x] = borderTile;
    }
    for (let y = height - 2; y < height; y++) {
      collision[y * width + x] = CollisionType.SOLID;
      decor[y * width + x] = borderTile;
    }
  }
  for (let y = 2; y < height - 2; y++) {
    for (const x of [0, 1, width - 2, width - 1]) {
      collision[y * width + x] = CollisionType.SOLID;
      decor[y * width + x] = borderTile;
    }
  }

  return {
    id,
    width,
    height,
    tileSize: 16,
    layers: { ground, decor, collision, overhead },
    ...opts
  };
}

function fillRect(
  map: MapConfig,
  x0: number,
  y0: number,
  w: number,
  h: number,
  groundVal?: number,
  colVal?: number,
  decorVal?: number
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      const idx = y * map.width + x;
      if (groundVal !== undefined) map.layers.ground[idx] = groundVal;
      if (colVal !== undefined) map.layers.collision[idx] = colVal;
      if (decorVal !== undefined) map.layers.decor[idx] = decorVal;
    }
  }
}

function updateTidalGrottoEastPortal(mapsDir: string): void {
  const tidalPath = path.join(mapsDir, 'tidal_grotto_shrine.map.json');
  const tidal = JSON.parse(fs.readFileSync(tidalPath, 'utf-8')) as MapConfig;

  fillRect(tidal, 25, 11, 3, 3, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);

  const portal = {
    id: 'tidal_to_hotspring',
    x: 26,
    y: 11,
    width: 2,
    height: 3,
    targetMapId: 'sky_hotspring_haven',
    targetX: 2,
    targetY: 11,
    targetFacing: 'right' as const,
    transition: 'slide_fade' as const,
    requiredFlag: 'flag_badge_tidal',
    blockedDialogueKey: 'portal.tidal_to_hotspring_locked'
  };

  const idx = tidal.portals.findIndex((p) => p.id === 'tidal_to_hotspring');
  if (idx >= 0) {
    tidal.portals[idx] = portal;
  } else {
    tidal.portals.push(portal);
  }

  fs.writeFileSync(tidalPath, `${JSON.stringify(tidal, null, 2)}\n`, 'utf-8');
}

function buildSkyHotspringHaven(): MapConfig {
  const m = createBorderedMap('sky_hotspring_haven', 28, 22, TileId.TREE_BASE, {
    nameKey: 'map.sky_hotspring_haven.name',
    subtitleKey: 'map.sky_hotspring_haven.subtitle',
    biome: 'summit',
    isSafeHaven: true,
    bgmId: 'bgm_village_breeze',
    ambientLighting: 'golden_dusk',
    weatherParticle: 'drifting_petals',
    spawn: { x: 4, y: 11, facing: 'right' },
    portals: [
      {
        id: 'hotspring_to_tidal',
        x: 0,
        y: 10,
        width: 2,
        height: 3,
        targetMapId: 'tidal_grotto_shrine',
        targetX: 25,
        targetY: 12,
        targetFacing: 'left',
        transition: 'slide_fade'
      },
      {
        id: 'hotspring_to_storm_summit',
        x: 26,
        y: 10,
        width: 2,
        height: 3,
        targetMapId: 'storm_summit_sanctum',
        targetX: 2,
        targetY: 13,
        targetFacing: 'right',
        transition: 'slide_fade'
      }
    ],
    npcs: [
      {
        id: 'npc_merchant_son',
        nameKey: 'npc.merchant_son.name',
        spriteId: 'npc_elder',
        x: 8,
        y: 8,
        facing: 'down',
        shopId: 'sky_hotspring_haven',
        dialogueKeys: ['npc.merchant_son.line1']
      },
      {
        id: 'npc_dex_sage_lan',
        nameKey: 'npc.dex_sage_lan.name',
        spriteId: 'npc_professor',
        x: 15,
        y: 8,
        facing: 'down',
        dialogueKeys: ['npc.dex_sage_lan.reward1'],
        sideQuestConfig: {
          questId: 'sq_04_dex_18',
          requiresDexCount: 18,
          rewardsItemId: 'aether_charm',
          rewardQty: 1,
          rewardCoins: 450,
          setsFlag: 'flag_sq_dex_18_done',
          notReadyDialogueKeys: ['npc.dex_sage_lan.not_ready'],
          completedDialogueKeys: ['npc.dex_sage_lan.done']
        }
      },
      {
        id: 'npc_crystal_hermit_minh',
        nameKey: 'npc.crystal_hermit_minh.name',
        spriteId: 'npc_architect',
        x: 21,
        y: 8,
        facing: 'down',
        dialogueKeys: ['npc.crystal_hermit_minh.reward1'],
        sideQuestConfig: {
          questId: 'sq_05_crystag_mystery',
          requiresFlag: 'flag_crystag_awakened',
          rewardsItemId: 'super_aether_orb',
          rewardQty: 4,
          rewardCoins: 400,
          setsFlag: 'flag_sq_crystag_done',
          notReadyDialogueKeys: ['npc.crystal_hermit_minh.not_ready'],
          completedDialogueKeys: ['npc.crystal_hermit_minh.done']
        }
      }
    ],
    decorProps: [
      { id: 'hotspring_campfire_1', kind: 'campfire', x: 13, y: 9, emitsLight: true },
      { id: 'hotspring_brazier_e', kind: 'brazier', x: 23, y: 9, emitsLight: true },
      { id: 'hotspring_boulder_1', kind: 'boulder', x: 20, y: 15 }
    ],
    ambientCritters: [
      { id: 'critter_hotspring_1', species: 'bloom_bud', variant: 1, homeX: 6, homeY: 9, wanderRadius: 2 },
      { id: 'critter_hotspring_2', species: 'meadow_slime', variant: 1, homeX: 18, homeY: 13, wanderRadius: 2 }
    ],
    encounterTable: [
      { speciesId: 'crystag', minLevel: 18, maxLevel: 20, weight: 16 },
      { speciesId: 'magmaclaw', minLevel: 18, maxLevel: 20, weight: 22 },
      { speciesId: 'galewing', minLevel: 18, maxLevel: 20, weight: 22 },
      { speciesId: 'mycelord', minLevel: 18, maxLevel: 20, weight: 20 },
      { speciesId: 'reefguard', minLevel: 19, maxLevel: 21, weight: 20 }
    ]
  });

  fillRect(m, 0, 10, 28, 3, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);
  fillRect(m, 6, 7, 17, 6, TileId.PLAZA_TILE, CollisionType.WALKABLE, TileId.NONE);

  // Hot Spring Mineral Pool & crystal island
  fillRect(m, 9, 14, 10, 4, TileId.WATER_STREAM, CollisionType.WATER, TileId.NONE);
  fillRect(m, 13, 13, 2, 2, TileId.WOOD_BRIDGE, CollisionType.WALKABLE, TileId.NONE);

  // Rest bench & Sanctuary lanterns
  fillRect(m, 11, 8, 1, 1, TileId.PLAZA_TILE, CollisionType.SOLID, TileId.WOOD_BENCH);
  fillRect(m, 21, 14, 1, 1, TileId.PLAZA_TILE, CollisionType.SOLID, TileId.LANTERN_POST);
  // Crystal Altar pedestal tile (SOLID) at (22, 15)
  fillRect(m, 22, 15, 1, 1, TileId.PLAZA_TILE, CollisionType.SOLID, TileId.LANTERN_POST);

  // Alpine tall grass patches
  fillRect(m, 3, 15, 5, 4, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);
  fillRect(m, 21, 3, 5, 4, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);

  return m;
}

function buildStormSummitSanctum(): MapConfig {
  const m = createBorderedMap('storm_summit_sanctum', 30, 26, TileId.BOULDER, {
    nameKey: 'map.storm_summit_sanctum.name',
    subtitleKey: 'map.storm_summit_sanctum.subtitle',
    biome: 'summit',
    isSafeHaven: false,
    bgmId: 'bgm_village_breeze',
    ambientLighting: 'crystal_glow',
    weatherParticle: 'fireflies',
    spawn: { x: 3, y: 13, facing: 'right' },
    portals: [
      {
        id: 'storm_to_hotspring',
        x: 0,
        y: 12,
        width: 2,
        height: 3,
        targetMapId: 'sky_hotspring_haven',
        targetX: 25,
        targetY: 11,
        targetFacing: 'left',
        transition: 'slide_fade'
      },
      {
        id: 'storm_to_astral_gate',
        x: 28,
        y: 12,
        width: 2,
        height: 3,
        targetMapId: 'northern_astral_gate',
        targetX: 2,
        targetY: 10,
        targetFacing: 'right',
        transition: 'slide_fade',
        requiredFlag: 'flag_part1_cleared',
        blockedDialogueKey: 'portal.storm_to_astral_locked'
      }
    ],
    npcs: [
      {
        id: 'npc_monk_duc',
        nameKey: 'npc.monk_duc.name',
        spriteId: 'npc_scout',
        x: 9,
        y: 13,
        facing: 'left',
        dialogueKeys: ['npc.monk_duc.challenge1'],
        defeatedDialogueKeys: ['npc.monk_duc.defeated1'],
        trainerTeam: [
          { speciesId: 'thunderfang', level: 20 },
          { speciesId: 'florapanther', level: 21 }
        ],
        rewardCoins: 420
      },
      {
        id: 'npc_leader_volt',
        nameKey: 'npc.leader_volt.name',
        spriteId: 'npc_architect',
        x: 19,
        y: 13,
        facing: 'left',
        dialogueKeys: ['npc.leader_volt.challenge1', 'npc.leader_volt.challenge2'],
        defeatedDialogueKeys: ['npc.leader_volt.defeated1'],
        trainerTeam: [
          { speciesId: 'lumivolt', level: 22 },
          { speciesId: 'galewing', level: 22 },
          { speciesId: 'thunderfang', level: 23 }
        ],
        rewardCoins: 1200,
        setsFlagOnWin: 'flag_badge_storm',
        givesItemIdOnWin: 'storm_seal'
      },
      {
        id: 'npc_boss_aetherion',
        nameKey: 'npc.boss_aetherion.name',
        spriteId: 'npc_elder',
        x: 25,
        y: 13,
        facing: 'left',
        requiresFlagOnChallenge: 'flag_badge_storm',
        blockedChallengeDialogueKeys: ['npc.boss_aetherion.locked'],
        dialogueKeys: ['npc.boss_aetherion.challenge1', 'npc.boss_aetherion.challenge2'],
        defeatedDialogueKeys: ['npc.boss_aetherion.defeated1'],
        trainerTeam: [
          { speciesId: 'crystag', level: 25 },
          { speciesId: 'aetherion', level: 26 }
        ],
        rewardCoins: 2000,
        setsFlagOnWin: 'flag_part1_cleared',
        triggersPart1Finale: true
      }
    ],
    decorProps: [
      { id: 'storm_brazier_w1', kind: 'brazier', x: 11, y: 10, emitsLight: true },
      { id: 'storm_brazier_e1', kind: 'brazier', x: 22, y: 10, emitsLight: true },
      { id: 'storm_brazier_e2', kind: 'brazier', x: 22, y: 16, emitsLight: true }
    ],
    ambientCritters: [
      { id: 'critter_storm_1', species: 'meadow_slime', variant: 1, homeX: 5, homeY: 13, wanderRadius: 1 }
    ],
    encounterTable: [
      { speciesId: 'thunderfang', minLevel: 20, maxLevel: 23, weight: 22 },
      { speciesId: 'flarevulp', minLevel: 20, maxLevel: 22, weight: 18 },
      { speciesId: 'tidaldrake', minLevel: 20, maxLevel: 22, weight: 18 },
      { speciesId: 'florapanther', minLevel: 20, maxLevel: 22, weight: 18 },
      { speciesId: 'abyssora', minLevel: 21, maxLevel: 23, weight: 14 },
      { speciesId: 'crystag', minLevel: 21, maxLevel: 23, weight: 10 }
    ]
  });

  // Main ascent road (west side x=0..12, east Sanctum x=16..29)
  fillRect(m, 0, 12, 13, 3, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);
  fillRect(m, 6, 6, 4, 14, TileId.PLAZA_TILE, CollisionType.WALKABLE, TileId.NONE);

  // Storm Abyss Water/Chasm dividing summit trail from Shrine Court (x=13..15)
  fillRect(m, 13, 2, 3, 22, TileId.WATER_STREAM, CollisionType.WATER, TileId.NONE);

  // Summit Sanctum Crown (East Court)
  fillRect(m, 16, 8, 12, 10, TileId.PLAZA_TILE, CollisionType.WALKABLE, TileId.NONE);
  fillRect(m, 27, 12, 3, 3, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);

  // High-level Wild Summit Grass
  fillRect(m, 2, 4, 3, 6, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);
  fillRect(m, 18, 4, 6, 3, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);
  fillRect(m, 18, 19, 6, 3, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);

  return m;
}

function buildNorthernAstralGate(): MapConfig {
  const m = createBorderedMap('northern_astral_gate', 24, 20, TileId.BOULDER, {
    nameKey: 'map.northern_astral_gate.name',
    subtitleKey: 'map.northern_astral_gate.subtitle',
    biome: 'summit',
    isSafeHaven: false,
    bgmId: 'bgm_title_horizon',
    ambientLighting: 'crystal_glow',
    weatherParticle: 'fireflies',
    spawn: { x: 3, y: 10, facing: 'right' },
    portals: [
      {
        id: 'astral_to_storm_summit',
        x: 0,
        y: 9,
        width: 2,
        height: 3,
        targetMapId: 'storm_summit_sanctum',
        targetX: 27,
        targetY: 13,
        targetFacing: 'left',
        transition: 'slide_fade'
      }
    ],
    npcs: [
      {
        id: 'npc_astral_watcher',
        nameKey: 'npc.astral_watcher.name',
        spriteId: 'npc_professor',
        x: 9,
        y: 8,
        facing: 'down',
        dialogueKeys: ['npc.astral_watcher.line1', 'npc.astral_watcher.line2']
      }
    ],
    decorProps: [
      { id: 'astral_brazier_nw', kind: 'brazier', x: 10, y: 6, emitsLight: true },
      { id: 'astral_brazier_ne', kind: 'brazier', x: 14, y: 6, emitsLight: true },
      { id: 'astral_brazier_se', kind: 'brazier', x: 14, y: 14, emitsLight: true }
    ],
    ambientCritters: [
      { id: 'critter_astral_1', species: 'bloom_bud', variant: 1, homeX: 7, homeY: 11, wanderRadius: 2 }
    ],
    encounterTable: [
      { speciesId: 'aetherion', minLevel: 26, maxLevel: 26, weight: 25 },
      { speciesId: 'crystag', minLevel: 23, maxLevel: 25, weight: 25 },
      { speciesId: 'thunderfang', minLevel: 23, maxLevel: 25, weight: 25 },
      { speciesId: 'abyssora', minLevel: 23, maxLevel: 25, weight: 25 }
    ]
  });

  fillRect(m, 0, 9, 17, 3, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);
  fillRect(m, 9, 6, 8, 9, TileId.PLAZA_TILE, CollisionType.WALKABLE, TileId.NONE);
  // Ancient Northern Astral Monument anchor at (12, 6)
  fillRect(m, 12, 6, 1, 1, TileId.PLAZA_TILE, CollisionType.SOLID, TileId.LANTERN_POST);
  fillRect(m, 18, 4, 4, 12, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);

  return m;
}

function buildAct3MapObjects(): MapInteractiveObject[] {
  return [
    {
      uid: 'hotspring_rest_bench',
      mapId: 'sky_hotspring_haven',
      type: 'rest_bench',
      x: 11,
      y: 8,
      persistent: true,
      dialogueKeys: ['haven.rested_toast']
    },
    {
      uid: 'hotspring_crystal_altar',
      mapId: 'sky_hotspring_haven',
      type: 'crystal_altar',
      x: 22,
      y: 15,
      persistent: true,
      dialogueKeys: ['obj.crystal_altar.line1'],
      summonWild: {
        speciesId: 'crystag',
        level: 21,
        setsFlag: 'flag_crystag_awakened'
      }
    },
    {
      uid: 'storm_switch_west',
      mapId: 'storm_summit_sanctum',
      type: 'floor_switch',
      x: 8,
      y: 7,
      persistent: true,
      setsWorldFlag: 'flag_storm_p1',
      dialogueKeys: ['obj.storm_switch.line1']
    },
    {
      uid: 'storm_switch_east',
      mapId: 'storm_summit_sanctum',
      type: 'floor_switch',
      x: 8,
      y: 18,
      persistent: true,
      setsWorldFlag: 'flag_storm_p2',
      dialogueKeys: ['obj.storm_switch.line1']
    },
    {
      uid: 'storm_gate_bridge',
      mapId: 'storm_summit_sanctum',
      type: 'puzzle_gate',
      x: 13,
      y: 12,
      persistent: true,
      unlockWhenAllFlags: ['flag_storm_p1', 'flag_storm_p2'],
      setsWorldFlag: 'flag_storm_bridge_open',
      dialogueKeys: ['obj.storm_bridge_unlocked.line1'],
      unlockTiles: [
        { x: 13, y: 12, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 14, y: 12, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 15, y: 12, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 13, y: 13, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 14, y: 13, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 15, y: 13, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE }
      ]
    },
    {
      uid: 'storm_summit_supply',
      mapId: 'storm_summit_sanctum',
      type: 'mystery_block',
      x: 21,
      y: 9,
      elevationZ: 16,
      requireJumpHit: true,
      persistent: true,
      reward: { itemId: 'revive_leaf', quantity: 3, coins: 250 }
    },
    {
      uid: 'northern_astral_monument',
      mapId: 'northern_astral_gate',
      type: 'astral_monument',
      x: 12,
      y: 6,
      persistent: true,
      setsWorldFlag: 'flag_northern_astral_gate_inspected',
      setsExpansionHook: 'northernAstralGateInspected',
      addsRelicShard: 'astral_shard_north',
      dialogueKeys: ['obj.astral_monument.line1', 'obj.astral_monument.line2']
    }
  ];
}

function main(): void {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, '..');
  const mapsDir = path.join(root, 'src', 'data', 'maps');
  const mapItemsPath = path.join(root, 'src', 'data', 'map-items.config.json');

  updateTidalGrottoEastPortal(mapsDir);

  const act3Maps: MapConfig[] = [
    buildSkyHotspringHaven(),
    buildStormSummitSanctum(),
    buildNorthernAstralGate()
  ];

  for (const map of act3Maps) {
    fs.writeFileSync(
      path.join(mapsDir, `${map.id}.map.json`),
      `${JSON.stringify(map, null, 2)}\n`,
      'utf-8'
    );
  }

  const existingItems = JSON.parse(fs.readFileSync(mapItemsPath, 'utf-8')) as MapItemsConfigFile;
  const act3Ids = new Set(act3Maps.map((m) => m.id));
  const retained = existingItems.mapObjects.filter((o) => !act3Ids.has(o.mapId));
  const updated: MapItemsConfigFile = {
    version: existingItems.version,
    mapObjects: [...retained, ...buildAct3MapObjects()]
  };
  fs.writeFileSync(mapItemsPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf-8');
  console.log(`Generated ${act3Maps.length} Act 3 maps & updated tidal_grotto_shrine + map-items.config.json.`);
}

main();
