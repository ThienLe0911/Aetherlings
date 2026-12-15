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

function buildHarborTown(): MapConfig {
  const m = createBorderedMap('harbor_town', 28, 22, TileId.TREE_BASE, {
    nameKey: 'map.harbor_town.name',
    subtitleKey: 'map.harbor_town.subtitle',
    biome: 'harbor',
    isSafeHaven: true,
    bgmId: 'bgm_village_breeze',
    ambientLighting: 'golden_dusk',
    weatherParticle: 'sea_breeze',
    spawn: { x: 4, y: 11, facing: 'right' },
    portals: [
      {
        id: 'harbor_to_sylvan',
        x: 0,
        y: 10,
        width: 2,
        height: 3,
        targetMapId: 'sylvan_shrine',
        targetX: 23,
        targetY: 10,
        targetFacing: 'left',
        transition: 'slide_fade'
      },
      {
        id: 'harbor_to_coast',
        x: 26,
        y: 10,
        width: 2,
        height: 3,
        targetMapId: 'cliffside_coast',
        targetX: 2,
        targetY: 11,
        targetFacing: 'right',
        transition: 'slide_fade'
      }
    ],
    npcs: [
      {
        id: 'npc_merchant_hai',
        nameKey: 'npc.merchant_hai.name',
        spriteId: 'npc_elder',
        x: 8,
        y: 8,
        facing: 'down',
        shopId: 'harbor_town',
        dialogueKeys: ['npc.merchant_hai.line1']
      },
      {
        id: 'npc_tea_master_mai',
        nameKey: 'npc.tea_master_mai.name',
        spriteId: 'npc_professor',
        x: 16,
        y: 8,
        facing: 'down',
        dialogueKeys: ['npc.tea_master_mai.reward1', 'npc.tea_master_mai.reward2'],
        sideQuestConfig: {
          questId: 'sq_01_harbor_tea',
          requiresItemId: 'dew_tea_leaf',
          consumeItem: true,
          rewardsItemId: 'exp_share_ring',
          rewardQty: 1,
          rewardCoins: 250,
          setsFlag: 'flag_sq_harbor_tea_done',
          notReadyDialogueKeys: ['npc.tea_master_mai.not_ready'],
          completedDialogueKeys: ['npc.tea_master_mai.done']
        }
      },
      {
        id: 'npc_dex_researcher_khoa',
        nameKey: 'npc.dex_researcher_khoa.name',
        spriteId: 'npc_architect',
        x: 21,
        y: 8,
        facing: 'down',
        dialogueKeys: ['npc.dex_researcher_khoa.reward1'],
        sideQuestConfig: {
          questId: 'sq_03_dex_10',
          requiresDexCount: 10,
          rewardsItemId: 'super_aether_orb',
          rewardQty: 5,
          rewardCoins: 300,
          setsFlag: 'flag_sq_dex_10_done',
          notReadyDialogueKeys: ['npc.dex_researcher_khoa.not_ready'],
          completedDialogueKeys: ['npc.dex_researcher_khoa.done']
        }
      },
      {
        id: 'npc_fisher_tam',
        nameKey: 'npc.fisher_tam.name',
        spriteId: 'npc_scout',
        x: 10,
        y: 16,
        facing: 'up',
        dialogueKeys: ['npc.fisher_tam.give_leaf'],
        sideQuestConfig: {
          questId: 'sq_01_harbor_tea',
          silentToast: true,
          rewardsItemId: 'dew_tea_leaf',
          rewardQty: 1,
          setsFlag: 'flag_got_tea_leaf',
          notReadyDialogueKeys: ['npc.fisher_tam.give_leaf'],
          completedDialogueKeys: ['npc.fisher_tam.done']
        }
      }
    ],
    decorProps: [
      { id: 'harbor_brazier_w', kind: 'brazier', x: 5, y: 9, emitsLight: true },
      { id: 'harbor_brazier_e', kind: 'brazier', x: 23, y: 9, emitsLight: true },
      { id: 'harbor_tea_campfire', kind: 'campfire', x: 18, y: 8, emitsLight: true },
      { id: 'harbor_barrel_1', kind: 'barrel', x: 6, y: 14 },
      { id: 'harbor_crate_1', kind: 'crate', x: 14, y: 15 }
    ],
    ambientCritters: [
      { id: 'critter_harbor_1', species: 'meadow_slime', variant: 1, homeX: 19, homeY: 13, wanderRadius: 2 },
      { id: 'critter_harbor_2', species: 'bloom_bud', variant: 0, homeX: 6, homeY: 6, wanderRadius: 2 }
    ],
    encounterTable: null
  });

  // Main horizontal avenue + Harbor stone plaza
  fillRect(m, 0, 10, 28, 3, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);
  fillRect(m, 6, 7, 17, 7, TileId.PLAZA_TILE, CollisionType.WALKABLE, TileId.NONE);

  // Coastal shoreline along South with walkable wooden pier
  fillRect(m, 2, 15, 24, 5, TileId.WATER_STREAM, CollisionType.WATER, TileId.NONE);
  fillRect(m, 9, 14, 3, 4, TileId.WOOD_BRIDGE, CollisionType.WALKABLE, TileId.NONE);
  fillRect(m, 18, 14, 2, 3, TileId.WOOD_BRIDGE, CollisionType.WALKABLE, TileId.NONE);

  // Harbor bench (solid visual tile behind rest area)
  fillRect(m, 12, 8, 1, 1, TileId.PLAZA_TILE, CollisionType.SOLID, TileId.WOOD_BENCH);
  // Decorative lanterns on plaza corners
  fillRect(m, 7, 13, 1, 1, TileId.PLAZA_TILE, CollisionType.SOLID, TileId.LANTERN_POST);
  fillRect(m, 20, 13, 1, 1, TileId.PLAZA_TILE, CollisionType.SOLID, TileId.LANTERN_POST);

  return m;
}

function buildCliffsideCoast(): MapConfig {
  const m = createBorderedMap('cliffside_coast', 30, 22, TileId.TREE_BASE, {
    nameKey: 'map.cliffside_coast.name',
    subtitleKey: 'map.cliffside_coast.subtitle',
    biome: 'meadow',
    isSafeHaven: false,
    bgmId: 'bgm_village_breeze',
    ambientLighting: 'golden_dusk',
    weatherParticle: 'sea_breeze',
    spawn: { x: 3, y: 11, facing: 'right' },
    portals: [
      {
        id: 'coast_to_harbor',
        x: 0,
        y: 10,
        width: 2,
        height: 3,
        targetMapId: 'harbor_town',
        targetX: 25,
        targetY: 11,
        targetFacing: 'left',
        transition: 'slide_fade'
      },
      {
        id: 'coast_to_tidal_shrine',
        x: 28,
        y: 10,
        width: 2,
        height: 3,
        targetMapId: 'tidal_grotto_shrine',
        targetX: 2,
        targetY: 12,
        targetFacing: 'right',
        transition: 'slide_fade'
      }
    ],
    npcs: [
      {
        id: 'npc_relic_scholar_an',
        nameKey: 'npc.relic_scholar_an.name',
        spriteId: 'npc_architect',
        x: 6,
        y: 8,
        facing: 'down',
        dialogueKeys: ['npc.relic_scholar_an.reward1'],
        sideQuestConfig: {
          questId: 'sq_02_relic_collector',
          requiresFlag: 'flag_coast_relic_found',
          rewardsItemId: 'tidal_charm',
          rewardQty: 1,
          rewardCoins: 200,
          setsFlag: 'flag_sq_relic_collector_done',
          notReadyDialogueKeys: ['npc.relic_scholar_an.not_ready'],
          completedDialogueKeys: ['npc.relic_scholar_an.done']
        }
      },
      {
        id: 'npc_sailor_long',
        nameKey: 'npc.sailor_long.name',
        spriteId: 'npc_scout',
        x: 13,
        y: 11,
        facing: 'left',
        dialogueKeys: ['npc.sailor_long.challenge1'],
        defeatedDialogueKeys: ['npc.sailor_long.defeated1'],
        trainerTeam: [
          { speciesId: 'pebblecrab', level: 13 },
          { speciesId: 'aquafin', level: 14 }
        ],
        rewardCoins: 240
      },
      {
        id: 'npc_ranger_vy',
        nameKey: 'npc.ranger_vy.name',
        spriteId: 'npc_professor',
        x: 23,
        y: 11,
        facing: 'left',
        dialogueKeys: ['npc.ranger_vy.challenge1'],
        defeatedDialogueKeys: ['npc.ranger_vy.defeated1'],
        trainerTeam: [
          { speciesId: 'breezeling', level: 14 },
          { speciesId: 'lumivolt', level: 15 }
        ],
        rewardCoins: 280
      }
    ],
    decorProps: [
      { id: 'coast_brazier_e', kind: 'brazier', x: 26, y: 9, emitsLight: true },
      { id: 'coast_boulder_1', kind: 'boulder', x: 10, y: 5 },
      { id: 'coast_stump_1', kind: 'stump', x: 19, y: 15 }
    ],
    ambientCritters: [
      { id: 'critter_coast_1', species: 'meadow_slime', variant: 0, homeX: 8, homeY: 9, wanderRadius: 2 },
      { id: 'critter_coast_2', species: 'bloom_bud', variant: 1, homeX: 21, homeY: 9, wanderRadius: 2 }
    ],
    encounterTable: [
      { speciesId: 'aquafin', minLevel: 12, maxLevel: 14, weight: 22 },
      { speciesId: 'breezeling', minLevel: 12, maxLevel: 15, weight: 22 },
      { speciesId: 'pebblecrab', minLevel: 13, maxLevel: 15, weight: 20 },
      { speciesId: 'sparkmite', minLevel: 13, maxLevel: 15, weight: 16 },
      { speciesId: 'mistjelly', minLevel: 14, maxLevel: 16, weight: 12 },
      { speciesId: 'embermole', minLevel: 13, maxLevel: 15, weight: 8 }
    ]
  });

  // Main coastal trail + East & West portals clear
  fillRect(m, 0, 10, 30, 3, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);

  // North Highland Ridge with 1-way LEDGE_SOUTH shortcut & Relic chest alcove
  fillRect(m, 11, 3, 9, 4, TileId.GRASS_PLAIN, CollisionType.WALKABLE, TileId.NONE);
  fillRect(m, 12, 7, 6, 1, TileId.LEDGE_SOUTH, CollisionType.LEDGE_SOUTH, TileId.NONE);

  // Sea cove stream + Stepping stone jump gap
  fillRect(m, 16, 14, 3, 6, TileId.WATER_STREAM, CollisionType.WATER, TileId.NONE);
  fillRect(m, 16, 11, 3, 2, TileId.WOOD_BRIDGE, CollisionType.WALKABLE, TileId.NONE);
  fillRect(m, 16, 16, 3, 1, TileId.STREAM_GAP, CollisionType.STREAM_GAP, TileId.NONE);

  // Tall Grass training grounds (Lv.12-16) for Lv.15 Evolution
  fillRect(m, 4, 14, 7, 4, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);
  fillRect(m, 20, 4, 6, 4, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);
  fillRect(m, 20, 14, 6, 4, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);

  return m;
}

function buildTidalGrottoShrine(): MapConfig {
  const m = createBorderedMap('tidal_grotto_shrine', 28, 24, TileId.BOULDER, {
    nameKey: 'map.tidal_grotto_shrine.name',
    subtitleKey: 'map.tidal_grotto_shrine.subtitle',
    biome: 'cavern',
    isSafeHaven: false,
    bgmId: 'bgm_village_breeze',
    ambientLighting: 'crystal_glow',
    weatherParticle: 'fireflies',
    spawn: { x: 3, y: 12, facing: 'right' },
    portals: [
      {
        id: 'tidal_to_coast',
        x: 0,
        y: 11,
        width: 2,
        height: 3,
        targetMapId: 'cliffside_coast',
        targetX: 27,
        targetY: 11,
        targetFacing: 'left',
        transition: 'slide_fade'
      }
    ],
    npcs: [
      {
        id: 'npc_leader_marina',
        nameKey: 'npc.leader_marina.name',
        spriteId: 'npc_elder',
        x: 22,
        y: 12,
        facing: 'left',
        dialogueKeys: ['npc.leader_marina.challenge1', 'npc.leader_marina.challenge2'],
        defeatedDialogueKeys: ['npc.leader_marina.defeated1'],
        trainerTeam: [
          { speciesId: 'pebblecrab', level: 17 },
          { speciesId: 'mistjelly', level: 17 },
          { speciesId: 'tidaldrake', level: 18 }
        ],
        rewardCoins: 900,
        setsFlagOnWin: 'flag_badge_tidal',
        givesItemIdOnWin: 'tidal_seal'
      }
    ],
    decorProps: [
      { id: 'tidal_brazier_w1', kind: 'brazier', x: 5, y: 9, emitsLight: true },
      { id: 'tidal_brazier_w2', kind: 'brazier', x: 5, y: 15, emitsLight: true },
      { id: 'tidal_brazier_e1', kind: 'brazier', x: 20, y: 8, emitsLight: true },
      { id: 'tidal_brazier_e2', kind: 'brazier', x: 20, y: 16, emitsLight: true }
    ],
    ambientCritters: [
      { id: 'critter_tidal_1', species: 'meadow_slime', variant: 1, homeX: 8, homeY: 12, wanderRadius: 2 },
      { id: 'critter_tidal_2', species: 'bloom_bud', variant: 1, homeX: 19, homeY: 10, wanderRadius: 1 }
    ],
    encounterTable: [
      { speciesId: 'mistjelly', minLevel: 14, maxLevel: 17, weight: 28 },
      { speciesId: 'pebblecrab', minLevel: 14, maxLevel: 16, weight: 24 },
      { speciesId: 'lumivolt', minLevel: 15, maxLevel: 17, weight: 20 },
      { speciesId: 'reefguard', minLevel: 15, maxLevel: 17, weight: 14 },
      { speciesId: 'aquafin', minLevel: 14, maxLevel: 16, weight: 14 }
    ]
  });

  // Stone walkways in West Grotto chamber
  fillRect(m, 0, 11, 13, 3, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);
  // Paths to 3 Tidal Pillar Switches on West side
  fillRect(m, 5, 5, 3, 14, TileId.PLAZA_TILE, CollisionType.WALKABLE, TileId.NONE);
  fillRect(m, 9, 4, 3, 8, TileId.PLAZA_TILE, CollisionType.WALKABLE, TileId.NONE);

  // Central Tide Canal (WATER blocks East Sanctum until all 3 Tidal Pillars unlock bridge)
  fillRect(m, 13, 2, 3, 20, TileId.WATER_STREAM, CollisionType.WATER, TileId.NONE);

  // East Sanctum Plaza
  fillRect(m, 16, 7, 9, 10, TileId.PLAZA_TILE, CollisionType.WALKABLE, TileId.NONE);

  // Wild crystal-moss Tall Grass alcoves inside grotto
  fillRect(m, 2, 16, 3, 4, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);
  fillRect(m, 18, 3, 5, 3, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);
  fillRect(m, 18, 18, 5, 3, TileId.GRASS_TUFT, CollisionType.TALL_GRASS, TileId.NONE);

  return m;
}

function updateSylvanShrineEastPortal(mapsDir: string): void {
  const sylvanPath = path.join(mapsDir, 'sylvan_shrine.map.json');
  const sylvan = JSON.parse(fs.readFileSync(sylvanPath, 'utf-8')) as MapConfig;

  // Open corridor & portal tiles x: 21..25, y: 9..11 cleanly
  fillRect(sylvan, 20, 10, 4, 1, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);
  fillRect(sylvan, 24, 9, 2, 3, TileId.STONE_PATH, CollisionType.WALKABLE, TileId.NONE);

  const existingIdx = sylvan.portals.findIndex((p) => p.id === 'shrine_to_harbor');
  const portal = {
    id: 'shrine_to_harbor',
    x: 24,
    y: 9,
    width: 2,
    height: 3,
    targetMapId: 'harbor_town',
    targetX: 2,
    targetY: 11,
    targetFacing: 'right' as const,
    transition: 'slide_fade' as const,
    requiredFlag: 'flag_badge_forest',
    blockedDialogueKey: 'portal.sylvan_to_harbor_locked'
  };
  if (existingIdx >= 0) {
    sylvan.portals[existingIdx] = portal;
  } else {
    sylvan.portals.push(portal);
  }

  fs.writeFileSync(sylvanPath, `${JSON.stringify(sylvan, null, 2)}\n`, 'utf-8');
}

function buildAct2MapObjects(): MapInteractiveObject[] {
  return [
    {
      uid: 'harbor_rest_bench',
      mapId: 'harbor_town',
      type: 'rest_bench',
      x: 12,
      y: 8,
      persistent: true,
      dialogueKeys: ['haven.rested_toast']
    },
    {
      uid: 'harbor_sign_welcome',
      mapId: 'harbor_town',
      type: 'signpost',
      x: 4,
      y: 9,
      persistent: true,
      dialogueKeys: ['obj.harbor_sign.line1']
    },
    {
      uid: 'coast_relic_chest',
      mapId: 'cliffside_coast',
      type: 'mystery_block',
      x: 15,
      y: 4,
      elevationZ: 16,
      requireJumpHit: true,
      persistent: true,
      setsWorldFlag: 'flag_coast_relic_found',
      reward: { itemId: 'honey_berry', quantity: 2, coins: 120 }
    },
    {
      uid: 'coast_supply_orb',
      mapId: 'cliffside_coast',
      type: 'mystery_block',
      x: 24,
      y: 16,
      elevationZ: 16,
      requireJumpHit: true,
      persistent: true,
      reward: { itemId: 'super_aether_orb', quantity: 2, coins: 90 }
    },
    {
      uid: 'tidal_pillar_west',
      mapId: 'tidal_grotto_shrine',
      type: 'floor_switch',
      x: 6,
      y: 6,
      persistent: true,
      setsWorldFlag: 'flag_tidal_p1',
      dialogueKeys: ['obj.tidal_pillar.line1']
    },
    {
      uid: 'tidal_pillar_south',
      mapId: 'tidal_grotto_shrine',
      type: 'floor_switch',
      x: 6,
      y: 18,
      persistent: true,
      setsWorldFlag: 'flag_tidal_p2',
      dialogueKeys: ['obj.tidal_pillar.line1']
    },
    {
      uid: 'tidal_pillar_north',
      mapId: 'tidal_grotto_shrine',
      type: 'floor_switch',
      x: 10,
      y: 5,
      persistent: true,
      setsWorldFlag: 'flag_tidal_p3',
      dialogueKeys: ['obj.tidal_pillar.line1']
    },
    {
      uid: 'tidal_bridge_gate',
      mapId: 'tidal_grotto_shrine',
      type: 'puzzle_gate',
      x: 13,
      y: 11,
      persistent: true,
      unlockWhenAllFlags: ['flag_tidal_p1', 'flag_tidal_p2', 'flag_tidal_p3'],
      setsWorldFlag: 'flag_tidal_bridge_open',
      dialogueKeys: ['obj.tidal_bridge_unlocked.line1'],
      unlockTiles: [
        { x: 13, y: 11, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 14, y: 11, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 15, y: 11, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 13, y: 12, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 14, y: 12, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
        { x: 15, y: 12, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE }
      ]
    },
    {
      uid: 'tidal_shrine_elixir',
      mapId: 'tidal_grotto_shrine',
      type: 'mystery_block',
      x: 18,
      y: 8,
      elevationZ: 16,
      requireJumpHit: true,
      persistent: true,
      reward: { itemId: 'revive_leaf', quantity: 2, coins: 150 }
    }
  ];
}

function main(): void {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const root = path.resolve(here, '..');
  const mapsDir = path.join(root, 'src', 'data', 'maps');
  const mapItemsPath = path.join(root, 'src', 'data', 'map-items.config.json');

  updateSylvanShrineEastPortal(mapsDir);

  const act2Maps: MapConfig[] = [
    buildHarborTown(),
    buildCliffsideCoast(),
    buildTidalGrottoShrine()
  ];

  for (const map of act2Maps) {
    fs.writeFileSync(
      path.join(mapsDir, `${map.id}.map.json`),
      `${JSON.stringify(map, null, 2)}\n`,
      'utf-8'
    );
  }

  const existingItems = JSON.parse(fs.readFileSync(mapItemsPath, 'utf-8')) as MapItemsConfigFile;
  const act2MapIds = new Set(act2Maps.map((m) => m.id));
  const retained = existingItems.mapObjects.filter((o) => !act2MapIds.has(o.mapId));
  const updated: MapItemsConfigFile = {
    version: existingItems.version,
    mapObjects: [...retained, ...buildAct2MapObjects()]
  };
  fs.writeFileSync(mapItemsPath, `${JSON.stringify(updated, null, 2)}\n`, 'utf-8');
  console.log(`Generated ${act2Maps.length} Act 2 maps & updated sylvan_shrine + map-items.config.json.`);
}

main();
