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
  TREE_BASE: 11
} as const;

function createBlankMap(
  id: string,
  width: number,
  height: number,
  opts: Omit<MapConfig, 'id' | 'width' | 'height' | 'tileSize' | 'layers'>
): MapConfig {
  const size = width * height;
  const ground = new Array<number>(size).fill(TileId.GRASS_PLAIN);
  const decor = new Array<number>(size).fill(TileId.NONE);
  const collision = new Array<number>(size).fill(CollisionType.WALKABLE);
  const overhead = new Array<number>(size).fill(TileId.NONE);

  // Subtle scattered wild tufts
  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      if ((x * 7 + y * 13) % 5 === 0) {
        ground[y * width + x] = TileId.GRASS_TUFT;
      }
    }
  }

  // Border trees
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < 2; y++) {
      collision[y * width + x] = CollisionType.SOLID;
      decor[y * width + x] = TileId.TREE_BASE;
    }
    for (let y = height - 2; y < height; y++) {
      collision[y * width + x] = CollisionType.SOLID;
      decor[y * width + x] = TileId.TREE_BASE;
    }
  }
  for (let y = 2; y < height - 2; y++) {
    for (const x of [0, 1, width - 2, width - 1]) {
      collision[y * width + x] = CollisionType.SOLID;
      decor[y * width + x] = TileId.TREE_BASE;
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

function paintRect(
  map: MapConfig,
  x0: number,
  y0: number,
  w: number,
  h: number,
  groundTile: number,
  col: number,
  clearDecor = true
): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
      const idx = y * map.width + x;
      map.layers.ground[idx] = groundTile;
      map.layers.collision[idx] = col;
      if (clearDecor) map.layers.decor[idx] = TileId.NONE;
    }
  }
}

function openPortalCorridor(map: MapConfig, px: number, py: number, pw: number, ph: number): void {
  paintRect(map, px, py, pw, ph, TileId.STONE_PATH, CollisionType.WALKABLE, true);
}

// 1. Emerald Meadow (36x24): Connects starter_village (west) <-> traveler_campfire (east)
const emeraldMeadow = createBlankMap('emerald_meadow', 36, 24, {
  nameKey: 'map.emerald_meadow.name',
  subtitleKey: 'map.emerald_meadow.subtitle',
  biome: 'meadow',
  isSafeHaven: false,
  bgmId: 'bgm_village_breeze',
  ambientLighting: 'warm_daylight',
  weatherParticle: 'drifting_petals',
  spawn: { x: 3, y: 14, facing: 'right' },
  portals: [
    {
      id: 'meadow_to_village',
      x: 0,
      y: 13,
      width: 2,
      height: 3,
      targetMapId: 'starter_village',
      targetX: 37,
      targetY: 14,
      targetFacing: 'left',
      transition: 'slide_fade'
    },
    {
      id: 'meadow_to_campfire',
      x: 34,
      y: 11,
      width: 2,
      height: 3,
      targetMapId: 'traveler_campfire',
      targetX: 2,
      targetY: 11,
      targetFacing: 'right',
      transition: 'slide_fade'
    }
  ],
  npcs: [
    {
      id: 'npc_scout_huy',
      nameKey: 'npc.scout_huy.name',
      spriteId: 'npc_scout',
      x: 15,
      y: 13,
      facing: 'left',
      dialogueKeys: ['npc.scout_huy.pre_battle'],
      defeatedDialogueKeys: ['npc.scout_huy.after_win'],
      trainerTeam: [
        { speciesId: 'breezeling', level: 5 },
        { speciesId: 'mossbun', level: 6 }
      ],
      rewardCoins: 140
    },
    {
      id: 'npc_scout_vy',
      nameKey: 'npc.scout_vy.name',
      spriteId: 'npc_scout',
      x: 27,
      y: 11,
      facing: 'left',
      dialogueKeys: ['npc.scout_vy.pre_battle'],
      defeatedDialogueKeys: ['npc.scout_vy.after_win'],
      trainerTeam: [
        { speciesId: 'sparkmite', level: 6 },
        { speciesId: 'verdapaw', level: 6 }
      ],
      rewardCoins: 160
    }
  ],
  decorProps: [
    { id: 'meadow_brazier_1', kind: 'brazier', x: 3, y: 12, emitsLight: true },
    { id: 'meadow_brazier_2', kind: 'brazier', x: 32, y: 10, emitsLight: true }
  ],
  ambientCritters: [
    { id: 'meadow_slime_a', species: 'meadow_slime', variant: 0, homeX: 11, homeY: 11, wanderRadius: 1.5 },
    { id: 'meadow_bud_a', species: 'bloom_bud', variant: 0, homeX: 15, homeY: 17, wanderRadius: 1.5 }
  ],
  encounterTable: [
    { speciesId: 'breezeling', minLevel: 4, maxLevel: 6, weight: 30 },
    { speciesId: 'mossbun', minLevel: 4, maxLevel: 6, weight: 30 },
    { speciesId: 'sparkmite', minLevel: 5, maxLevel: 6, weight: 20 },
    { speciesId: 'aquafin', minLevel: 4, maxLevel: 6, weight: 20 }
  ]
});
// Main road & portals + Tall grass training fields
paintRect(emeraldMeadow, 2, 13, 18, 3, TileId.STONE_PATH, CollisionType.WALKABLE);
paintRect(emeraldMeadow, 18, 11, 16, 3, TileId.STONE_PATH, CollisionType.WALKABLE);
openPortalCorridor(emeraldMeadow, 0, 13, 2, 3);
openPortalCorridor(emeraldMeadow, 34, 11, 2, 3);
paintRect(emeraldMeadow, 6, 5, 7, 5, TileId.GRASS_TUFT, CollisionType.TALL_GRASS);
paintRect(emeraldMeadow, 20, 15, 7, 4, TileId.GRASS_TUFT, CollisionType.TALL_GRASS);

// 2. Traveler Campfire (24x20): Rest Haven 1 between Meadow & Glowshroom Woods
const travelerCampfire = createBlankMap('traveler_campfire', 24, 20, {
  nameKey: 'map.traveler_campfire.name',
  subtitleKey: 'map.traveler_campfire.subtitle',
  biome: 'meadow',
  isSafeHaven: true,
  bgmId: 'bgm_village_breeze',
  ambientLighting: 'golden_dusk',
  weatherParticle: 'drifting_petals',
  spawn: { x: 3, y: 11, facing: 'right' },
  portals: [
    {
      id: 'campfire_to_meadow',
      x: 0,
      y: 10,
      width: 2,
      height: 3,
      targetMapId: 'emerald_meadow',
      targetX: 32,
      targetY: 12,
      targetFacing: 'left',
      transition: 'slide_fade'
    },
    {
      id: 'campfire_to_woods',
      x: 22,
      y: 10,
      width: 2,
      height: 3,
      targetMapId: 'glowshroom_woods',
      targetX: 2,
      targetY: 10,
      targetFacing: 'right',
      transition: 'slide_fade'
    }
  ],
  npcs: [
    {
      id: 'npc_wanderer_khang',
      nameKey: 'npc.wanderer_khang.name',
      spriteId: 'npc_elder',
      x: 11,
      y: 8,
      facing: 'down',
      dialogueKeys: ['npc.wanderer_khang.line1', 'npc.wanderer_khang.line2']
    }
  ],
  decorProps: [
    { id: 'haven1_campfire', kind: 'campfire', x: 12, y: 10, emitsLight: true },
    { id: 'haven1_brazier_w', kind: 'brazier', x: 4, y: 9, emitsLight: true },
    { id: 'haven1_brazier_e', kind: 'brazier', x: 19, y: 9, emitsLight: true }
  ],
  ambientCritters: [
    { id: 'camp_bud_1', species: 'bloom_bud', variant: 0, homeX: 8, homeY: 14, wanderRadius: 1.5 }
  ],
  encounterTable: null
});
paintRect(travelerCampfire, 2, 10, 20, 3, TileId.STONE_PATH, CollisionType.WALKABLE);
paintRect(travelerCampfire, 9, 8, 6, 5, TileId.PLAZA_TILE, CollisionType.WALKABLE);
openPortalCorridor(travelerCampfire, 0, 10, 2, 3);
openPortalCorridor(travelerCampfire, 22, 10, 2, 3);

// 3. Glowshroom Woods (36x24): Bioluminescent forest + floor_switch unlocking bridge across stream!
const glowshroomWoods = createBlankMap('glowshroom_woods', 36, 24, {
  nameKey: 'map.glowshroom_woods.name',
  subtitleKey: 'map.glowshroom_woods.subtitle',
  biome: 'forest',
  isSafeHaven: false,
  bgmId: 'bgm_village_breeze',
  ambientLighting: 'bioluminescent',
  weatherParticle: 'fireflies',
  spawn: { x: 2, y: 10, facing: 'right' },
  portals: [
    {
      id: 'woods_to_campfire',
      x: 0,
      y: 9,
      width: 2,
      height: 3,
      targetMapId: 'traveler_campfire',
      targetX: 20,
      targetY: 11,
      targetFacing: 'left',
      transition: 'slide_fade'
    },
    {
      id: 'woods_to_shrine',
      x: 34,
      y: 10,
      width: 2,
      height: 3,
      targetMapId: 'sylvan_shrine',
      targetX: 2,
      targetY: 10,
      targetFacing: 'right',
      transition: 'slide_fade'
    }
  ],
  npcs: [
    {
      id: 'npc_ranger_tram',
      nameKey: 'npc.ranger_tram.name',
      spriteId: 'npc_scout',
      x: 11,
      y: 9,
      facing: 'left',
      dialogueKeys: ['npc.ranger_tram.pre_battle'],
      defeatedDialogueKeys: ['npc.ranger_tram.after_win'],
      trainerTeam: [
        { speciesId: 'sporecap', level: 7 },
        { speciesId: 'verdapaw', level: 8 }
      ],
      rewardCoins: 210
    },
    {
      id: 'npc_botanist_minh',
      nameKey: 'npc.botanist_minh.name',
      spriteId: 'npc_architect',
      x: 26,
      y: 10,
      facing: 'left',
      dialogueKeys: ['npc.botanist_minh.pre_battle'],
      defeatedDialogueKeys: ['npc.botanist_minh.after_win'],
      trainerTeam: [
        { speciesId: 'voltlynx', level: 8 },
        { speciesId: 'mossbun', level: 8 }
      ],
      rewardCoins: 240
    }
  ],
  decorProps: [
    { id: 'glow_brazier_1', kind: 'brazier', x: 14, y: 7, emitsLight: true },
    { id: 'glow_brazier_2', kind: 'brazier', x: 16, y: 14, emitsLight: true },
    { id: 'glow_brazier_3', kind: 'brazier', x: 24, y: 9, emitsLight: true },
    { id: 'glow_brazier_4', kind: 'brazier', x: 31, y: 9, emitsLight: true }
  ],
  ambientCritters: [
    { id: 'glow_slime_1', species: 'meadow_slime', variant: 1, homeX: 15, homeY: 10, wanderRadius: 1.5 }
  ],
  encounterTable: [
    { speciesId: 'sporecap', minLevel: 6, maxLevel: 8, weight: 30 },
    { speciesId: 'sparkmite', minLevel: 7, maxLevel: 9, weight: 25 },
    { speciesId: 'verdapaw', minLevel: 7, maxLevel: 8, weight: 25 },
    { speciesId: 'voltlynx', minLevel: 8, maxLevel: 9, weight: 20 }
  ]
});
// West path + stream dividing forest (x=18..19), unlockable by floor_switch at (15, 7)
paintRect(glowshroomWoods, 2, 9, 16, 3, TileId.STONE_PATH, CollisionType.WALKABLE);
paintRect(glowshroomWoods, 14, 6, 3, 4, TileId.STONE_PATH, CollisionType.WALKABLE);
paintRect(glowshroomWoods, 18, 2, 2, 20, TileId.WATER_STREAM, CollisionType.WATER);
paintRect(glowshroomWoods, 20, 10, 14, 3, TileId.STONE_PATH, CollisionType.WALKABLE);
openPortalCorridor(glowshroomWoods, 0, 9, 2, 3);
openPortalCorridor(glowshroomWoods, 34, 10, 2, 3);
paintRect(glowshroomWoods, 6, 13, 8, 5, TileId.GRASS_TUFT, CollisionType.TALL_GRASS);
paintRect(glowshroomWoods, 22, 14, 7, 5, TileId.GRASS_TUFT, CollisionType.TALL_GRASS);

// 4. Sylvan Shrine (26x22): Shrine Leader Sylva Boss Fight + Sylvan Seal!
const sylvanShrine = createBlankMap('sylvan_shrine', 26, 22, {
  nameKey: 'map.sylvan_shrine.name',
  subtitleKey: 'map.sylvan_shrine.subtitle',
  biome: 'forest',
  isSafeHaven: false,
  bgmId: 'bgm_village_breeze',
  ambientLighting: 'crystal_glow',
  weatherParticle: 'drifting_petals',
  spawn: { x: 2, y: 10, facing: 'right' },
  portals: [
    {
      id: 'shrine_to_woods',
      x: 0,
      y: 9,
      width: 2,
      height: 3,
      targetMapId: 'glowshroom_woods',
      targetX: 32,
      targetY: 11,
      targetFacing: 'left',
      transition: 'slide_fade'
    }
  ],
  npcs: [
    {
      id: 'npc_leader_sylva',
      nameKey: 'npc.sylva.name',
      spriteId: 'npc_professor',
      x: 17,
      y: 10,
      facing: 'left',
      dialogueKeys: ['npc.sylva.pre_battle'],
      defeatedDialogueKeys: ['npc.sylva.after_win'],
      trainerTeam: [
        { speciesId: 'briarhare', level: 9 },
        { speciesId: 'sporecap', level: 10 },
        { speciesId: 'florapanther', level: 11 }
      ],
      rewardCoins: 450,
      setsFlagOnWin: 'flag_badge_forest',
      givesItemIdOnWin: 'sylvan_seal'
    }
  ],
  decorProps: [
    { id: 'shrine_brazier_1', kind: 'brazier', x: 13, y: 8, emitsLight: true },
    { id: 'shrine_brazier_2', kind: 'brazier', x: 13, y: 13, emitsLight: true },
    { id: 'shrine_brazier_3', kind: 'brazier', x: 19, y: 8, emitsLight: true },
    { id: 'shrine_brazier_4', kind: 'brazier', x: 19, y: 13, emitsLight: true }
  ],
  ambientCritters: [
    { id: 'shrine_bud_1', species: 'bloom_bud', variant: 0, homeX: 15, homeY: 7, wanderRadius: 1.5 }
  ],
  encounterTable: null
});
paintRect(sylvanShrine, 2, 9, 10, 3, TileId.STONE_PATH, CollisionType.WALKABLE);
paintRect(sylvanShrine, 12, 7, 9, 8, TileId.PLAZA_TILE, CollisionType.WALKABLE);
openPortalCorridor(sylvanShrine, 0, 9, 2, 3);

// Write the 4 map files
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const mapsDir = path.join(rootDir, 'src/data/maps');
for (const m of [emeraldMeadow, travelerCampfire, glowshroomWoods, sylvanShrine]) {
  fs.writeFileSync(path.join(mapsDir, `${m.id}.map.json`), JSON.stringify(m, null, 2) + '\n', 'utf8');
}

// Merge Act 1 interactive objects cleanly into map-items.config.json (preserving Slice 1 starter_village items)
const mapItemsPath = path.join(rootDir, 'src/data/map-items.config.json');
const existing = JSON.parse(fs.readFileSync(mapItemsPath, 'utf8')) as MapItemsConfigFile;
const slice1Objects = existing.mapObjects.filter((o) => o.mapId === 'starter_village');

const act1Objects: MapInteractiveObject[] = [
  {
    uid: 'meadow_qblock_01',
    mapId: 'emerald_meadow',
    type: 'mystery_block',
    x: 11,
    y: 11,
    elevationZ: 12,
    requireJumpHit: true,
    persistent: true,
    reward: { itemId: 'aether_orb', quantity: 3, coins: 60 }
  },
  {
    uid: 'meadow_qblock_02',
    mapId: 'emerald_meadow',
    type: 'mystery_block',
    x: 24,
    y: 8,
    elevationZ: 12,
    requireJumpHit: true,
    persistent: true,
    reward: { itemId: 'verdant_charm', quantity: 1, coins: 80 }
  },
  {
    uid: 'campfire_haven_01',
    mapId: 'traveler_campfire',
    type: 'rest_campfire',
    x: 12,
    y: 10,
    persistent: false,
    dialogueKeys: ['haven.campfire.rest_msg']
  },
  {
    uid: 'glowwood_switch_bridge_a',
    mapId: 'glowshroom_woods',
    type: 'floor_switch',
    x: 15,
    y: 7,
    persistent: true,
    setsWorldFlag: 'flag_glowwood_bridge_a_open',
    dialogueKeys: ['puzzle.glowwood_bridge_opened'],
    unlockTiles: [
      { x: 18, y: 10, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
      { x: 19, y: 10, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
      { x: 18, y: 11, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE },
      { x: 19, y: 11, newGroundTile: TileId.WOOD_BRIDGE, newCollision: CollisionType.WALKABLE }
    ]
  },
  {
    uid: 'glowwood_qblock_01',
    mapId: 'glowshroom_woods',
    type: 'mystery_block',
    x: 28,
    y: 7,
    elevationZ: 12,
    requireJumpHit: true,
    persistent: true,
    reward: { itemId: 'super_aether_orb', quantity: 2, coins: 120 }
  }
];

fs.writeFileSync(
  mapItemsPath,
  JSON.stringify({ version: 1, mapObjects: [...slice1Objects, ...act1Objects] }, null, 2) + '\n',
  'utf8'
);

console.log('Generated Act 1 maps & updated map-items.config.json cleanly.');
