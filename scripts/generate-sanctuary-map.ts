import fs from 'node:fs';
import path from 'node:path';
import type { MapConfig } from '../src/domain/types.ts';

const CollisionType = {
  WALKABLE: 0,
  SOLID: 1,
  WATER: 2
} as const;

const TileId = {
  GRASS_PLAIN: 0,
  STONE_PATH: 2,
  WATER_STREAM: 4,
  PLAZA_TILE: 8,
  GARDEN_SOIL: 9,
  NONE: 0,
  FLOWER_SWAY: 10,
  TREE_BASE: 11,
  WOOD_FENCE: 12,
  LANTERN_POST: 18,
  WOOD_BENCH: 19
} as const;

function createSanctuaryGardenMap(): MapConfig {
  const width = 26;
  const height = 20;
  const tileSize = 16;

  const ground = new Array<number>(width * height).fill(TileId.GRASS_PLAIN);
  const decor = new Array<number>(width * height).fill(TileId.NONE);
  const collision = new Array<number>(width * height).fill(CollisionType.WALKABLE);
  const overhead = new Array<number>(width * height).fill(TileId.NONE);

  const setG = (x: number, y: number, g: number, c: number = CollisionType.WALKABLE) => {
    const idx = y * width + x;
    ground[idx] = g;
    collision[idx] = c;
  };
  const setD = (x: number, y: number, d: number, c?: number) => {
    const idx = y * width + x;
    decor[idx] = d;
    if (c !== undefined) collision[idx] = c;
  };

  // Perimeter trees & fences
  for (let x = 0; x < width; x++) {
    setD(x, 0, TileId.TREE_BASE, CollisionType.SOLID);
    setD(x, 1, TileId.TREE_BASE, CollisionType.SOLID);
    setD(x, height - 1, TileId.TREE_BASE, CollisionType.SOLID);
  }
  for (let y = 0; y < height; y++) {
    setD(0, y, TileId.TREE_BASE, CollisionType.SOLID);
    setD(width - 1, y, TileId.TREE_BASE, CollisionType.SOLID);
  }

  // Cozy central plaza and paths
  for (let y = 5; y <= 14; y++) {
    for (let x = 7; x <= 18; x++) {
      setG(x, y, y <= 7 ? TileId.PLAZA_TILE : TileId.STONE_PATH, CollisionType.WALKABLE);
    }
  }

  // Warm sanctuary pond in lower-left garden corner
  for (let y = 13; y <= 16; y++) {
    for (let x = 3; x <= 5; x++) {
      setG(x, y, TileId.WATER_STREAM, CollisionType.WATER);
    }
  }

  // 8 Garden Soil plots (2 rows x 4 columns)
  const plotCoords: Array<[number, number]> = [
    [9, 9],
    [11, 9],
    [13, 9],
    [15, 9],
    [9, 12],
    [11, 12],
    [13, 12],
    [15, 12]
  ];
  for (const [px, py] of plotCoords) {
    setG(px, py, TileId.GARDEN_SOIL, CollisionType.WALKABLE);
  }

  // Swaying flowers & lanterns & benches
  for (const [fx, fy] of [
    [4, 4],
    [5, 5],
    [20, 4],
    [21, 6],
    [20, 14],
    [21, 15],
    [7, 16]
  ]) {
    setD(fx, fy, TileId.FLOWER_SWAY);
  }
  setD(7, 5, TileId.LANTERN_POST, CollisionType.SOLID);
  setD(18, 5, TileId.LANTERN_POST, CollisionType.SOLID);
  setD(10, 15, TileId.WOOD_BENCH, CollisionType.SOLID);
  setD(15, 15, TileId.WOOD_BENCH, CollisionType.SOLID);

  // Solid collision footprints for Waystone (8,6), Garden Board (12,6), Cooking Fire (17,6)
  collision[6 * width + 8] = CollisionType.SOLID;
  collision[6 * width + 12] = CollisionType.SOLID;
  collision[6 * width + 17] = CollisionType.SOLID;

  // Fence bordering top garden edge
  for (let x = 8; x <= 17; x++) {
    if (x !== 12 && x !== 13) {
      setD(x, 3, TileId.WOOD_FENCE, CollisionType.SOLID);
    }
  }

  return {
    id: 'sanctuary_garden',
    nameKey: 'map.sanctuary_garden.name',
    subtitleKey: 'map.sanctuary_garden.subtitle',
    biome: 'meadow',
    isSafeHaven: true,
    bgmId: 'bgm_village_breeze',
    ambientLighting: 'warm_daylight',
    weatherParticle: 'drifting_petals',
    width,
    height,
    tileSize,
    spawn: { x: 12, y: 7, facing: 'down' },
    layers: { ground, decor, collision, overhead },
    portals: [],
    npcs: [],
    ambientCritters: [
      { id: 'sanctuary_critter_1', species: 'bloom_bud', variant: 0, homeX: 10, homeY: 16, wanderRadius: 2 },
      { id: 'sanctuary_critter_2', species: 'bloom_bud', variant: 1, homeX: 16, homeY: 16, wanderRadius: 2 },
      { id: 'sanctuary_critter_3', species: 'meadow_slime', variant: 0, homeX: 19, homeY: 10, wanderRadius: 2 }
    ]
  };
}

const outPath = path.resolve(import.meta.dirname, '../src/data/maps/sanctuary_garden.map.json');
fs.writeFileSync(outPath, `${JSON.stringify(createSanctuaryGardenMap(), null, 2)}\n`, 'utf8');
console.log(`Generated ${outPath}`);
