import creaturesData from '../data/creatures.config.json';
import { loadCharactersConfig, resolveSafeCharacterRenderFrame } from '../domain/characterSpriteSpec';
import { SWEET_SPOT_PROGRESS, type BattleSession } from '../domain/battleEngine';
import { SANCTUARY_PLOT_TILE_COORDS } from '../domain/sanctuaryGarden';
import { getDayNightLighting } from '../domain/worldClock';
import {
  CollisionType,
  TileId,
  type CaretakerStateV1,
  type CharacterAnimState,
  type CharactersConfigFile,
  type CreatureInstance,
  type Direction,
  type FieldObstacleKind,
  type MapConfig,
  type MapDecorProp,
  type MapInteractiveObject,
  type RoamingCreatureRuntime
} from '../domain/types';
import type { AmbientCritterState } from '../domain/ambientCritters';
import type { Camera2D } from './camera';
import type { ParticlePool } from './particles';
import type { TransitionController } from './transition';
import type { WindField } from './windField';

export interface RenderablePlayerState {
  x: number;
  y: number;
  z: number;
  facing: Direction;
  isMoving: boolean;
  isDashing: boolean;
  walkAnimTimer: number;
}

export interface RenderableObjectState {
  config: MapInteractiveObject;
  opened: boolean;
  bounceOffsetZ: number;
}

export interface SpriteAssets {
  tileset: HTMLImageElement;
  objects: HTMLImageElement;
  characters: HTMLImageElement;
  icons: HTMLImageElement;
  creatures: HTMLImageElement;
}

export interface WarmLightSlot {
  x: number;
  y: number;
  radius: number;
  tint: 'fire' | 'relic';
  phase: number;
}

export interface DualLayerTelemetry {
  pixelBufferWidth: number;
  pixelBufferHeight: number;
  pixelSmoothing: boolean;
  lightingPassSmoothing: boolean;
  displayCanvasWidth: number;
  displayCanvasHeight: number;
  activeLightCount: number;
}

export const LOGICAL_HD_W = 1280;
export const LOGICAL_HD_H = 720;
export const WORLD_VIEW_W = 480;
export const WORLD_VIEW_H = 270;
const HD_SCALE = LOGICAL_HD_W / WORLD_VIEW_W;

export const RENDER_PIPELINE_SPEC = {
  pixelBufferWidth: WORLD_VIEW_W,
  pixelBufferHeight: WORLD_VIEW_H,
  pixelSmoothing: false,
  lightingPassSmoothing: true
} as const;

export function collectActiveWarmLights(
  map: MapConfig,
  objects: readonly RenderableObjectState[],
  outPool: WarmLightSlot[]
): number {
  let count = 0;
  const ts = map.tileSize;

  if (map.decorProps) {
    for (let i = 0; i < map.decorProps.length; i++) {
      const p = map.decorProps[i];
      if (!p.emitsLight && p.kind !== 'campfire' && p.kind !== 'brazier') continue;
      if (count >= outPool.length) break;
      const slot = outPool[count++];
      slot.x = (p.x + 0.5) * ts;
      slot.y = p.kind === 'brazier' ? (p.y + 0.15) * ts : (p.y + 0.45) * ts;
      slot.radius = p.kind === 'campfire' ? 56 : 42;
      slot.tint = 'fire';
      slot.phase = p.x * 0.7 + p.y * 1.3;
    }
  }

  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    if (obj.config.type === 'cooking_fire') {
      if (count >= outPool.length) break;
      const slot = outPool[count++];
      slot.x = (obj.config.x + 0.5) * ts;
      slot.y = (obj.config.y + 0.4) * ts;
      slot.radius = 52;
      slot.tint = 'fire';
      slot.phase = obj.config.x * 0.9;
      continue;
    }
    const isWaystone = obj.config.type === 'waystone';
    const isCrystalSpecial =
      obj.config.type === 'crystal_altar' ||
      obj.config.type === 'astral_monument' ||
      isWaystone;
    if (!isCrystalSpecial && (obj.config.type !== 'mystery_block' || obj.opened)) continue;
    if (count >= outPool.length) break;
    const slot = outPool[count++];
    slot.x = (obj.config.x + 0.5) * ts;
    slot.y = (obj.config.y + 0.35) * ts - obj.bounceOffsetZ;
    slot.radius = isWaystone ? 36 : isCrystalSpecial ? 44 : 30;
    slot.tint = 'relic';
    slot.phase = obj.config.x * 1.1;
  }

  return count;
}

export async function loadSpriteAssets(basePath = '/assets/sprites'): Promise<SpriteAssets> {
  const loadImg = (file: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = 'sync';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load sprite sheet: ${file}`));
      img.src = `${basePath}/${file}`;
    });

  const [tileset, objects, characters, icons, creatures] = await Promise.all([
    loadImg('tileset_overworld.png'),
    loadImg('objects_interactive.png'),
    loadImg('characters_sheet.png'),
    loadImg('vfx_and_ui_icons.png'),
    loadImg('creatures_sheet.png')
  ]);

  return { tileset, objects, characters, icons, creatures };
}

type EntityKind =
  | 'player'
  | 'npc'
  | 'critter'
  | 'roaming_creature'
  | 'field_obstacle'
  | 'garden_board'
  | 'cooking_fire'
  | 'waystone'
  | 'garden_crop'
  | 'memory_echo'
  | 'tree'
  | 'boulder'
  | 'fence'
  | 'lantern'
  | 'bench'
  | 'signpost'
  | 'relic'
  | 'floor_switch'
  | 'cottage'
  | 'lab'
  | 'arch'
  | 'decorProp';

const GARDEN_CROP_COLORS: ReadonlyArray<readonly [string, string]> = [
  ['#61ab52', '#e86f7c'], // meadow_berry
  ['#4e9e9e', '#9cf7f2'], // glow_shroom
  ['#56984d', '#d3f08a'], // harbor_tea_leaf
  ['#4bb484', '#b6ffe4'], // coast_mint
  ['#72a44c', '#ffbc6b'], // hotspring_herb
  ['#786cd4', '#ffd889']  // astral_lotus
];

const OBSTACLE_KIND_INDEX: Record<FieldObstacleKind, number> = {
  thorn_bush: 0,
  ancient_brazier: 1,
  tide_barrier: 2,
  dry_sprout: 3,
  vine_gap: 4,
  volt_relay: 5,
  buried_mound: 6,
  mist_veil: 7
};

const OBSTACLE_COLORS: ReadonlyArray<readonly [string, string]> = [
  ['#3d6c3c', '#82c85d'],
  ['#6a4a3a', '#f29f4b'],
  ['#2a699e', '#7fe0f5'],
  ['#7a6842', '#70c476'],
  ['#4f3d2f', '#89ce5c'],
  ['#525c73', '#f9db4f'],
  ['#7a5436', '#c69363'],
  ['#533673', '#c89bff']
];

const SPECIES_DEX_INDEX = new Map<string, number>(
  creaturesData.creatures.map((c) => [c.id, Math.max(0, c.dexNumber - 1)])
);

interface EntitySlot {
  active: boolean;
  kind: EntityKind;
  sortY: number;
  x: number;
  y: number;
  z: number;
  variant: number;
  flag: boolean;
  facing: Direction;
  animTimer: number;
  isMoving: boolean;
  isDashing: boolean;
  spriteId: string;
  propKind: MapDecorProp['kind'];
  behaviorIdx: number;
}

interface GrassTuft {
  x: number;
  y: number;
  kind: 'grass' | 'daisy' | 'clover' | 'pink';
  height: number;
  phase: number;
}

interface WaterTile {
  tx: number;
  ty: number;
  isGap: boolean;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createGlowTexture(innerRgba: string, midRgba: string): HTMLCanvasElement {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.45, midRgba);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
  }
  return c;
}

const STARTER_VILLAGE_WINDOW_SPOTS: ReadonlyArray<readonly [number, number]> = [
  [7.2 * 16, 7.6 * 16],
  [9.5 * 16, 7.6 * 16],
  [17.5 * 16, 7.4 * 16],
  [21.5 * 16, 7.4 * 16]
];

function createVignetteTexture(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = LOGICAL_HD_W;
  c.height = LOGICAL_HD_H;
  const gctx = c.getContext('2d');
  if (gctx) {
    const vig = gctx.createRadialGradient(
      LOGICAL_HD_W * 0.5,
      LOGICAL_HD_H * 0.48,
      LOGICAL_HD_H * 0.35,
      LOGICAL_HD_W * 0.5,
      LOGICAL_HD_H * 0.5,
      LOGICAL_HD_W * 0.65
    );
    vig.addColorStop(0, 'rgba(30, 22, 42, 0.0)');
    vig.addColorStop(1, 'rgba(26, 20, 38, 0.22)');
    gctx.fillStyle = vig;
    gctx.fillRect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
  }
  return c;
}

export class WorldRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly assets: SpriteAssets;
  private readonly charactersConfig: CharactersConfigFile = loadCharactersConfig();
  private readonly externalImages = new Map<string, HTMLImageElement>();
  private readonly failedExternalImages = new Set<string>();
  private readonly dpr: number;

  private readonly pixelCanvas: HTMLCanvasElement;
  private readonly pixelCtx: CanvasRenderingContext2D;
  private readonly fireGlowSprite: HTMLCanvasElement;
  private readonly relicGlowSprite: HTMLCanvasElement;
  private readonly vignetteSprite: HTMLCanvasElement;

  private elapsedSec = 0;
  private lastActiveLights = 0;
  private cachedMapId: string | null = null;
  private cachedMapVersion = -1;
  private terrainCache: HTMLCanvasElement | null = null;
  private foliageList: GrassTuft[] = [];
  private waterTiles: WaterTile[] = [];
  private treeTiles: { tx: number; ty: number; autumn: boolean }[] = [];
  private decorTiles: { tx: number; ty: number; tileId: number }[] = [];
  private archPositions: { tx: number; ty: number }[] = [];

  private readonly entityPool: EntitySlot[] = Array.from({ length: 420 }, () => ({
    active: false,
    kind: 'boulder',
    sortY: 0,
    x: 0,
    y: 0,
    z: 0,
    variant: 0,
    flag: false,
    facing: 'down',
    animTimer: 0,
    isMoving: false,
    isDashing: false,
    spriteId: '',
    propKind: 'barrel',
    behaviorIdx: 0
  }));

  private readonly warmLightPool: WarmLightSlot[] = Array.from({ length: 48 }, () => ({
    x: 0,
    y: 0,
    radius: 40,
    tint: 'fire',
    phase: 0
  }));

  constructor(canvas: HTMLCanvasElement, assets: SpriteAssets) {
    this.canvas = canvas;
    this.assets = assets;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(LOGICAL_HD_W * this.dpr);
    this.canvas.height = Math.round(LOGICAL_HD_H * this.dpr);

    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Unable to obtain 2D context');
    this.ctx = ctx;

    this.pixelCanvas = document.createElement('canvas');
    this.pixelCanvas.width = WORLD_VIEW_W;
    this.pixelCanvas.height = WORLD_VIEW_H;
    const pctx = this.pixelCanvas.getContext('2d', { alpha: false });
    if (!pctx) throw new Error('Unable to obtain offscreen pixel 2D context');
    pctx.imageSmoothingEnabled = false;
    this.pixelCtx = pctx;

    this.fireGlowSprite = createGlowTexture('rgba(255, 214, 118, 0.56)', 'rgba(240, 126, 46, 0.24)');
    this.relicGlowSprite = createGlowTexture('rgba(255, 240, 152, 0.50)', 'rgba(98, 206, 224, 0.20)');
    this.vignetteSprite = createVignetteTexture();
  }

  getTelemetry(): DualLayerTelemetry {
    return {
      pixelBufferWidth: this.pixelCanvas.width,
      pixelBufferHeight: this.pixelCanvas.height,
      pixelSmoothing: this.pixelCtx.imageSmoothingEnabled,
      lightingPassSmoothing: RENDER_PIPELINE_SPEC.lightingPassSmoothing,
      displayCanvasWidth: this.canvas.width,
      displayCanvasHeight: this.canvas.height,
      activeLightCount: this.lastActiveLights
    };
  }

  private ensureMapCache(map: MapConfig, mapVersion = 1): void {
    if (this.cachedMapId === map.id && this.cachedMapVersion === mapVersion && this.terrainCache) return;
    this.cachedMapId = map.id;
    this.cachedMapVersion = mapVersion;

    const ts = map.tileSize;
    const worldW = map.width * ts;
    const worldH = map.height * ts;

    const cache = document.createElement('canvas');
    cache.width = worldW;
    cache.height = worldH;
    const g = cache.getContext('2d', { alpha: false });
    if (!g) return;
    g.imageSmoothingEnabled = false;

    this.foliageList = [];
    this.waterTiles = [];
    this.treeTiles = [];
    this.decorTiles = [];
    this.archPositions = [];

    const isWater = (tx: number, ty: number): boolean => {
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return false;
      const gId = map.layers.ground[ty * map.width + tx];
      const cId = map.layers.collision[ty * map.width + tx];
      return gId === TileId.WATER_STREAM || gId === TileId.STREAM_GAP || cId === CollisionType.WATER || cId === CollisionType.STREAM_GAP;
    };

    const isPath = (tx: number, ty: number): boolean => {
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return false;
      const gId = map.layers.ground[ty * map.width + tx];
      return gId === TileId.STONE_PATH || gId === TileId.PLAZA_TILE;
    };

    const isPlaza = (tx: number, ty: number): boolean => {
      if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return false;
      return map.layers.ground[ty * map.width + tx] === TileId.PLAZA_TILE;
    };

    // 1. Seamless pixel grass / cavern / summit / harbor base palette
    g.fillStyle =
      map.biome === 'cavern'
        ? '#425668'
        : map.biome === 'summit'
          ? '#576d7c'
          : map.biome === 'forest'
            ? '#4a6b44'
            : map.biome === 'harbor'
              ? '#749052'
              : '#6c8c50';
    g.fillRect(0, 0, worldW, worldH);

    // Subtle quantized organic moss/mineral patches (2x2 crisp pixel grain, zero grid lines)
    for (let py = 0; py < worldH; py += 2) {
      for (let px = 0; px < worldW; px += 2) {
        const n = hash2d(Math.floor(px / 8), Math.floor(py / 8)) * 0.65 + hash2d(px, py) * 0.35;
        if (n < 0.25) {
          g.fillStyle =
            map.biome === 'cavern' ? '#364858' : map.biome === 'summit' ? '#485d6c' : '#5a7744';
          g.fillRect(px, py, 2, 2);
        } else if (n > 0.78) {
          g.fillStyle =
            map.biome === 'cavern' ? '#536b7f' : map.biome === 'summit' ? '#6b8494' : '#7c9d5c';
          g.fillRect(px, py, 2, 2);
        }
      }
    }

    // Scattered micro pebbles & wildflower flecks on ground
    for (let i = 0; i < 420; i++) {
      const fx = Math.floor(hash2d(i, 19) * (worldW - 4)) + 2;
      const fy = Math.floor(hash2d(i, 73) * (worldH - 4)) + 2;
      const col = hash2d(i, 111);
      if (map.biome === 'cavern' || map.biome === 'summit') {
        g.fillStyle = col > 0.76 ? '#8ce8f6' : col > 0.48 ? '#708aa0' : '#314252';
      } else {
        g.fillStyle = col > 0.72 ? '#f2ebd2' : col > 0.48 ? '#98b66f' : '#4f7242';
      }
      g.fillRect(fx, fy, 1, 1);
    }

    // 2. Ground features (Stone Path, Plaza, Garden Soil, Ledges, Bridge, 3D Water Banks)
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const idx = ty * map.width + tx;
        const groundId = map.layers.ground[idx];
        const decorId = map.layers.decor[idx];
        const overheadId = map.layers.overhead[idx];
        const px = tx * ts;
        const py = ty * ts;

        if (groundId === TileId.STONE_PATH) {
          const nP = isPath(tx, ty - 1);
          const sP = isPath(tx, ty + 1);
          const wP = isPath(tx - 1, ty);
          const eP = isPath(tx + 1, ty);
          // Warm Stardew dirt/cobble lane
          g.fillStyle = '#7d5642';
          g.fillRect(px + (wP ? 0 : 1), py + (nP ? 0 : 1), ts - (wP ? 0 : 1) - (eP ? 0 : 1), ts - (nP ? 0 : 1) - (sP ? 0 : 1));
          g.fillStyle = '#b5855c';
          g.fillRect(px + (wP ? 0 : 2), py + (nP ? 0 : 2), ts - (wP ? 0 : 2) - (eP ? 0 : 2), ts - (nP ? 0 : 2) - (sP ? 0 : 2));
          // Embedded cobbles
          g.fillStyle = '#cfa276';
          g.fillRect(px + 3, py + 3, 4, 3);
          g.fillRect(px + 9, py + 8, 5, 4);
          if (hash2d(tx, ty) > 0.45) {
            g.fillStyle = '#e5c59c';
            g.fillRect(px + 4, py + 3, 2, 1);
            g.fillRect(px + 10, py + 9, 3, 1);
          }
        } else if (groundId === TileId.PLAZA_TILE) {
          const nZ = isPlaza(tx, ty - 1);
          const sZ = isPlaza(tx, ty + 1);
          const wZ = isPlaza(tx - 1, ty);
          const eZ = isPlaza(tx + 1, ty);

          g.fillStyle = '#cfa276';
          g.fillRect(px, py, ts, ts);
          // Warm outer border only along edges meeting grass
          g.fillStyle = '#7d5642';
          if (!nZ) g.fillRect(px, py, ts, 1);
          if (!sZ) g.fillRect(px, py + ts - 1, ts, 1);
          if (!wZ) g.fillRect(px, py, 1, ts);
          if (!eZ) g.fillRect(px + ts - 1, py, 1, ts);

          // Soft irregular cobblestone flagstone joints (no harsh checkerboard!)
          g.fillStyle = '#b4865d';
          g.fillRect(px + 7, py + 1, 1, ts - 2);
          g.fillRect(px + 1, py + 8, ts - 2, 1);
          g.fillStyle = '#dbb184';
          g.fillRect(px + 2, py + 2, 4, 2);
          g.fillRect(px + 9, py + 10, 5, 2);
          if (hash2d(tx, ty) > 0.72) {
            g.fillStyle = '#6c8c50';
            g.fillRect(px + 12, py + 12, 3, 2);
          }
        } else if (groundId === TileId.GARDEN_SOIL) {
          g.fillStyle = '#5a7744';
          g.fillRect(px, py, ts, ts);
          g.fillStyle = '#754734';
          g.fillRect(px + 2, py + 2, ts - 4, ts - 4);
          g.fillStyle = '#905c44';
          g.fillRect(px + 3, py + 5, ts - 6, 2);
          g.fillRect(px + 3, py + 10, ts - 6, 2);
        } else if (groundId === TileId.LEDGE_SOUTH) {
          // 3D Terracotta cliff drop south
          g.fillStyle = '#7c9d5c';
          g.fillRect(px, py, ts, 4);
          g.fillStyle = '#262335';
          g.fillRect(px, py + 4, ts, 1);
          g.fillStyle = '#b27361';
          g.fillRect(px, py + 5, ts, 2);
          g.fillStyle = '#8e5449';
          g.fillRect(px, py + 7, ts, 5);
          g.fillStyle = '#472a2c';
          g.fillRect(px, py + 12, ts, 2);
          g.fillStyle = '#262335';
          g.fillRect(px, py + 14, ts, 1);
          // Subtle downward jump notch in middle
          g.fillStyle = '#e5c59c';
          g.fillRect(px + 6, py + 2, 4, 1);
          g.fillRect(px + 7, py + 3, 2, 1);
        } else if (groundId === TileId.LEDGE_EAST) {
          // 3D Terracotta cliff drop east
          g.fillStyle = '#7c9d5c';
          g.fillRect(px, py, 6, ts);
          g.fillStyle = '#262335';
          g.fillRect(px + 6, py, 1, ts);
          g.fillStyle = '#8e5449';
          g.fillRect(px + 7, py, 4, ts);
          g.fillStyle = '#472a2c';
          g.fillRect(px + 11, py, 2, ts);
          g.fillStyle = '#262335';
          g.fillRect(px + 13, py, 1, ts);
          g.fillStyle = '#e5c59c';
          g.fillRect(px + 3, py + 6, 1, 4);
          g.fillRect(px + 4, py + 7, 1, 2);
        }

        // Autotiled 3D Water & Stream Gap
        if (isWater(tx, ty)) {
          const isGap = groundId === TileId.STREAM_GAP;
          this.waterTiles.push({ tx, ty, isGap });
          const nW = isWater(tx, ty - 1);
          const sW = isWater(tx, ty + 1);
          const wW = isWater(tx - 1, ty);
          const eW = isWater(tx + 1, ty);

          // 3-depth layered water fill
          g.fillStyle = '#669fa3';
          g.fillRect(px, py, ts, ts);
          // Deep center channel
          if (wW && eW) {
            g.fillStyle = '#4b8590';
            g.fillRect(px + 2, py, ts - 4, ts);
          } else {
            g.fillStyle = '#4b8590';
            g.fillRect(px + (wW ? 0 : 4), py + (nW ? 0 : 7), ts - (wW ? 0 : 4) - (eW ? 0 : 4), ts - (nW ? 0 : 7) - (sW ? 0 : 3));
          }

          // Shallow rim where water meets earth
          g.fillStyle = '#8ab8b4';
          if (!wW) g.fillRect(px + 2, py, 2, ts);
          if (!eW) g.fillRect(px + ts - 4, py, 2, ts);
          if (!sW) g.fillRect(px, py + ts - 4, ts, 2);

          // 3D Terracotta bank on North edge
          if (!nW) {
            g.fillStyle = '#6c8c50';
            g.fillRect(px, py, ts, 2);
            g.fillStyle = '#262335';
            g.fillRect(px, py + 2, ts, 1);
            g.fillStyle = '#b27361';
            g.fillRect(px, py + 3, ts, 2);
            g.fillStyle = '#8e5449';
            g.fillRect(px, py + 5, ts, 3);
            g.fillStyle = '#472a2c';
            g.fillRect(px, py + 8, ts, 1);
            g.fillStyle = '#4b8590';
            g.fillRect(px, py + 9, ts, 2);
          }
          if (!sW) {
            g.fillStyle = '#8e5449';
            g.fillRect(px, py + ts - 2, ts, 2);
            g.fillStyle = '#262335';
            g.fillRect(px, py + ts - 3, ts, 1);
          }
          if (!wW) {
            g.fillStyle = '#8e5449';
            g.fillRect(px, py, 2, ts);
            g.fillStyle = '#262335';
            g.fillRect(px + 2, py, 1, ts);
          }
          if (!eW) {
            g.fillStyle = '#8e5449';
            g.fillRect(px + ts - 2, py, 2, ts);
            g.fillStyle = '#262335';
            g.fillRect(px + ts - 3, py, 1, ts);
          }

          // Stepping stones visual hint for jumpable STREAM_GAP
          if (isGap) {
            g.fillStyle = '#262335';
            g.fillRect(px + 2, py + 4, 6, 5);
            g.fillRect(px + 8, py + 7, 6, 5);
            g.fillStyle = '#9e9fae';
            g.fillRect(px + 3, py + 5, 4, 3);
            g.fillRect(px + 9, py + 8, 4, 3);
            g.fillStyle = '#dceeed';
            g.fillRect(px + 3, py + 9, 4, 1);
            g.fillRect(px + 9, py + 12, 4, 1);
          }
        }

        // Stepping stones & Garden Soil
        if (groundId === TileId.GARDEN_SOIL) {
          g.fillStyle = '#5c3828';
          g.fillRect(px, py, ts, ts);
          g.fillStyle = '#784a34';
          g.fillRect(px + 1, py + 1, ts - 2, ts - 2);
          g.fillStyle = '#4e2e20';
          g.fillRect(px + 2, py + 4, ts - 4, 2);
          g.fillRect(px + 2, py + 9, ts - 4, 2);
          g.fillRect(px + 2, py + 13, ts - 4, 1);
        }

        // Wood bridge over stream
        if (groundId === TileId.WOOD_BRIDGE) {
          g.fillStyle = '#4b8590';
          g.fillRect(px, py, ts, ts);
          g.fillStyle = '#262335';
          g.fillRect(px, py, ts, ts);
          g.fillStyle = '#754734';
          g.fillRect(px, py + 1, ts, ts - 2);
          for (let rx = 0; rx < ts; rx += 4) {
            g.fillStyle = '#a56b49';
            g.fillRect(px + rx, py + 2, 3, ts - 4);
            g.fillStyle = '#cf9468';
            g.fillRect(px + rx, py + 2, 3, 2);
          }
          g.fillStyle = '#482a23';
          g.fillRect(px, py + 1, ts, 2);
          g.fillRect(px, py + ts - 3, ts, 2);
        }

        // Swaying pixel grass tufts & flowers (walkable grass + richer emerald tall grass patches)
        const colType = map.layers.collision[idx];
        if (colType === CollisionType.TALL_GRASS) {
          g.fillStyle = '#3b733e';
          g.fillRect(px + 1, py + 1, ts - 2, ts - 2);
          g.fillStyle = '#4e914a';
          g.fillRect(px + 2, py + 3, ts - 4, ts - 5);
          for (let t = 0; t < 4; t++) {
            const gx = px + 3 + (t % 2) * 6 + ((tx + t) % 3);
            const gy = py + 5 + Math.floor(t / 2) * 6;
            this.foliageList.push({
              x: gx,
              y: gy,
              kind: 'grass',
              height: 6,
              phase: hash2d(tx + t, ty * 5) * Math.PI * 2
            });
          }
        } else if (
          (groundId === TileId.GRASS_PLAIN || groundId === TileId.GRASS_TUFT) &&
          decorId === 0 &&
          colType === CollisionType.WALKABLE
        ) {
          const density = groundId === TileId.GRASS_TUFT ? 2 : 1;
          for (let t = 0; t < density; t++) {
            const h = hash2d(tx * 5 + t, ty * 7 + t);
            if (groundId === TileId.GRASS_PLAIN && h < 0.62) continue;
            const gx = px + 3 + Math.floor(hash2d(tx + t, ty * 3) * 10);
            const gy = py + 5 + Math.floor(hash2d(tx * 3, ty + t) * 9);
            const rFlower = hash2d(gx, gy);
            const kind =
              rFlower > 0.90
                ? 'daisy'
                : rFlower > 0.83
                  ? 'pink'
                  : rFlower > 0.76
                    ? 'clover'
                    : 'grass';
            this.foliageList.push({
              x: gx,
              y: gy,
              kind,
              height: kind === 'grass' ? 3 + Math.floor(h * 2) : 4,
              phase: h * Math.PI * 2
            });
          }
        }

        if (decorId === TileId.FLOWER_SWAY) {
          for (let f = 0; f < 3; f++) {
            const gx = px + 3 + f * 5;
            const gy = py + 6 + ((f * 3 + tx) % 6);
            this.foliageList.push({
              x: gx,
              y: gy,
              kind: f === 1 ? 'pink' : 'daisy',
              height: 4,
              phase: (tx + ty + f) * 0.9
            });
          }
        } else if (decorId === TileId.TREE_BASE) {
          this.treeTiles.push({
            tx,
            ty,
            autumn: hash2d(tx * 13, ty * 29) > 0.80 && tx > 1 && ty > 1
          });
        } else if (decorId !== 0) {
          this.decorTiles.push({ tx, ty, tileId: decorId });
        }

        if (overheadId === TileId.ARCH_TOP) {
          this.archPositions.push({ tx, ty });
        }
      }
    }

    this.terrainCache = cache;
  }

  private sortEntityPool(count: number): void {
    for (let i = 1; i < count; i++) {
      const keySlot = this.entityPool[i];
      const keyY = keySlot.sortY;
      let j = i - 1;
      while (j >= 0 && this.entityPool[j].sortY > keyY) {
        this.entityPool[j + 1] = this.entityPool[j];
        j--;
      }
      this.entityPool[j + 1] = keySlot;
    }
  }

  render(
    realDeltaSec: number,
    map: MapConfig,
    player: RenderablePlayerState,
    objects: readonly RenderableObjectState[],
    camera: Camera2D,
    particles: ParticlePool,
    transition: TransitionController,
    wind: WindField,
    critters: readonly AmbientCritterState[] = [],
    mapVersion = 1,
    roamingCreatures: readonly RoamingCreatureRuntime[] = [],
    caretakerState?: CaretakerStateV1,
    boxCreatures: readonly CreatureInstance[] = []
  ): void {
    this.elapsedSec += realDeltaSec;
    this.ensureMapCache(map, mapVersion);

    const pctx = this.pixelCtx;
    const camX = Math.round(camera.renderX());
    const camY = Math.round(camera.renderY());
    const ts = map.tileSize;

    // ============ PASS 1: Crisp 480x270 Pixel World Buffer (imageSmoothingEnabled = false) ============
    pctx.imageSmoothingEnabled = false;
    pctx.fillStyle =
      map.biome === 'summit'
        ? '#485d6c'
        : map.biome === 'cavern'
          ? '#364858'
          : map.biome === 'forest'
            ? '#3c5838'
            : '#4f7242';
    pctx.fillRect(0, 0, WORLD_VIEW_W, WORLD_VIEW_H);

    if (this.terrainCache) {
      pctx.drawImage(
        this.terrainCache,
        camX,
        camY,
        WORLD_VIEW_W,
        WORLD_VIEW_H,
        0,
        0,
        WORLD_VIEW_W,
        WORLD_VIEW_H
      );
    }

    // Animated foam & water highlights
    const waterFrame = Math.floor(this.elapsedSec * 2.5) % 4;
    for (let i = 0; i < this.waterTiles.length; i++) {
      const wt = this.waterTiles[i];
      const sx = wt.tx * ts - camX;
      const sy = wt.ty * ts - camY;
      if (sx < -ts || sy < -ts || sx > WORLD_VIEW_W || sy > WORLD_VIEW_H) continue;
      const fx = ((wt.tx + wt.ty + waterFrame) % 4) * 3;
      pctx.fillStyle = '#dceeed';
      pctx.fillRect(sx + 3 + (fx % 7), sy + 9 + ((wt.tx + wt.ty) % 4), 3, 1);
      pctx.fillStyle = '#8ab8b4';
      pctx.fillRect(sx + 9 - (fx % 5), sy + 12, 4, 1);
    }

    // Real-time WindField swaying grass & flower tufts (quantized pixel lean + foot parting)
    for (let i = 0; i < this.foliageList.length; i++) {
      const f = this.foliageList[i];
      const sx = f.x - camX;
      const sy = f.y - camY;
      if (sx < -6 || sy < -6 || sx > WORLD_VIEW_W + 6 || sy > WORLD_VIEW_H + 6) continue;

      const bend = wind.sampleGrassBend(f.x, f.y, player.x, player.y);
      const leanPx = Math.round(bend * 2.3);

      // Base shadow & blades
      pctx.fillStyle = '#4f7242';
      pctx.fillRect(sx, sy - 1, 2, 2);
      pctx.fillStyle = '#98b66f';
      pctx.fillRect(sx + Math.round(leanPx * 0.5), sy - 2, 1, 2);
      pctx.fillRect(sx + leanPx, sy - f.height, 1, 2);

      if (f.kind === 'daisy') {
        pctx.fillStyle = '#262335';
        pctx.fillRect(sx + leanPx - 1, sy - f.height - 2, 3, 3);
        pctx.fillStyle = '#fbf4e4';
        pctx.fillRect(sx + leanPx - 1, sy - f.height - 1, 3, 1);
        pctx.fillRect(sx + leanPx, sy - f.height - 2, 1, 3);
        pctx.fillStyle = '#f9ba3f';
        pctx.fillRect(sx + leanPx, sy - f.height - 1, 1, 1);
      } else if (f.kind === 'pink') {
        pctx.fillStyle = '#ee9ba6';
        pctx.fillRect(sx + leanPx, sy - f.height - 1, 2, 2);
        pctx.fillStyle = '#fff4a8';
        pctx.fillRect(sx + leanPx, sy - f.height - 1, 1, 1);
      } else if (f.kind === 'clover') {
        pctx.fillStyle = '#7c9d5c';
        pctx.fillRect(sx + leanPx - 1, sy - 3, 3, 2);
      }
    }

    // Collect visible Y-sorted entities (Zero-GC)
    let activeCount = 0;

    // Starter village Stardew buildings
    if (map.id === 'starter_village') {
      activeCount = this.pushEntity(activeCount, 'cottage', 9 * ts - 1, 8.5 * ts, 9 * ts, 0, 0, false, 'down', 0, false, false, '');
      activeCount = this.pushEntity(activeCount, 'lab', 9 * ts - 1, 20 * ts, 9 * ts, 0, 0, false, 'down', 0, false, false, '');
    }

    for (let i = 0; i < this.treeTiles.length; i++) {
      const t = this.treeTiles[i];
      const wx = (t.tx + 0.5) * ts;
      const wy = (t.ty + 0.9) * ts;
      if (wx < camX - 28 || wy < camY - 36 || wx > camX + WORLD_VIEW_W + 28 || wy > camY + WORLD_VIEW_H + 36) {
        continue;
      }
      activeCount = this.pushEntity(activeCount, 'tree', wy, wx, wy, 0, t.autumn ? 1 : 0, false, 'down', 0, false, false, '');
    }

    for (let i = 0; i < this.decorTiles.length; i++) {
      const d = this.decorTiles[i];
      const wx = (d.tx + 0.5) * ts;
      const wy = (d.ty + 0.85) * ts;
      if (wx < camX - 28 || wy < camY - 36 || wx > camX + WORLD_VIEW_W + 28 || wy > camY + WORLD_VIEW_H + 36) {
        continue;
      }
      if (d.tileId === TileId.WOOD_FENCE) {
        activeCount = this.pushEntity(activeCount, 'fence', wy, wx, wy, 0, 0, false, 'down', 0, false, false, '');
      } else if (d.tileId === TileId.BOULDER) {
        activeCount = this.pushEntity(activeCount, 'boulder', wy, wx, wy, 0, 1, false, 'down', 0, false, false, '');
      } else if (d.tileId === TileId.LANTERN_POST) {
        activeCount = this.pushEntity(activeCount, 'lantern', wy, wx, wy, 0, 0, false, 'down', 0, false, false, '');
      } else if (d.tileId === TileId.WOOD_BENCH) {
        activeCount = this.pushEntity(activeCount, 'bench', wy, wx, wy, 0, 0, false, 'down', 0, false, false, '');
      }
    }

    if (map.decorProps) {
      for (let i = 0; i < map.decorProps.length; i++) {
        const p = map.decorProps[i];
        const wx = (p.x + 0.5) * ts;
        const wy = (p.y + 0.85) * ts;
        if (wx < camX - 24 || wy < camY - 28 || wx > camX + WORLD_VIEW_W + 24 || wy > camY + WORLD_VIEW_H + 28) {
          continue;
        }
        activeCount = this.pushEntity(activeCount, 'decorProp', wy, wx, wy, 0, p.variant ?? 0, Boolean(p.emitsLight), 'down', 0, false, false, p.id, p.kind);
      }
    }

    for (let i = 0; i < this.archPositions.length; i++) {
      const a = this.archPositions[i];
      activeCount = this.pushEntity(activeCount, 'arch', (a.ty + 0.8) * ts, (a.tx + 0.5) * ts, (a.ty + 0.8) * ts, 0, 0, false, 'down', 0, false, false, '');
    }

    for (let i = 0; i < objects.length; i++) {
      const obj = objects[i];
      if (
        obj.config.type === 'rest_bench' ||
        obj.config.type === 'rest_campfire' ||
        obj.config.type === 'puzzle_gate' ||
        obj.config.type === 'crystal_altar' ||
        obj.config.type === 'astral_monument'
      ) {
        continue;
      }
      const wx = (obj.config.x + 0.5) * ts;
      const wy = (obj.config.y + 0.85) * ts;
      if (obj.config.type === 'floor_switch') {
        activeCount = this.pushEntity(activeCount, 'floor_switch', wy - 12, wx, wy, 0, 0, obj.opened, 'down', 0, false, false, obj.config.uid);
        continue;
      }
      if (
        obj.config.type === 'garden_board' ||
        obj.config.type === 'cooking_fire' ||
        obj.config.type === 'waystone' ||
        obj.config.type === 'memory_echo'
      ) {
        activeCount = this.pushEntity(
          activeCount,
          obj.config.type,
          wy,
          wx,
          wy,
          0,
          0,
          Boolean(
            obj.config.memoryId &&
              caretakerState?.discoveredMemories.includes(obj.config.memoryId)
          ),
          'down',
          this.elapsedSec,
          false,
          false,
          obj.config.uid
        );
        continue;
      }
      if (obj.config.type === 'field_obstacle') {
        if (!obj.opened) {
          const kindIdx = OBSTACLE_KIND_INDEX[obj.config.obstacleKind ?? 'thorn_bush'] ?? 0;
          activeCount = this.pushEntity(
            activeCount,
            'field_obstacle',
            wy,
            wx,
            wy,
            0,
            kindIdx,
            false,
            'down',
            0,
            false,
            false,
            obj.config.uid
          );
        }
        continue;
      }
      const kind: EntityKind = obj.config.type === 'signpost' ? 'signpost' : 'relic';
      activeCount = this.pushEntity(activeCount, kind, wy, wx, wy, obj.bounceOffsetZ, 0, obj.opened, 'down', 0, false, false, obj.config.uid);
    }

    for (let i = 0; i < critters.length; i++) {
      const cr = critters[i];
      activeCount = this.pushEntity(
        activeCount,
        'critter',
        cr.y + 4,
        cr.x,
        cr.y + 4,
        cr.hopZ,
        cr.variant,
        cr.species === 'bloom_bud',
        cr.facing === 'right' ? 'right' : 'left',
        cr.hopPhase,
        true,
        false,
        cr.id
      );
    }

    for (let i = 0; i < roamingCreatures.length; i++) {
      const rc = roamingCreatures[i];
      if (
        rc.x < camX - 24 ||
        rc.y < camY - 24 ||
        rc.x > camX + WORLD_VIEW_W + 24 ||
        rc.y > camY + WORLD_VIEW_H + 24
      ) {
        continue;
      }
      const dexIdx = SPECIES_DEX_INDEX.get(rc.speciesId) ?? 0;
      const bIdx = rc.behavior === 'resting' ? 1 : rc.behavior === 'foraging' ? 2 : 0;
      activeCount = this.pushEntity(
        activeCount,
        'roaming_creature',
        rc.y + 4,
        rc.x,
        rc.y + 4,
        0,
        dexIdx,
        rc.temperament === 'corrupted',
        rc.facing,
        rc.bobPhase,
        rc.behavior !== 'resting',
        false,
        rc.uid,
        'barrel',
        bIdx
      );
    }

    if (map.id === 'sanctuary_garden' && caretakerState) {
      for (let i = 0; i < SANCTUARY_PLOT_TILE_COORDS.length; i++) {
        const coord = SANCTUARY_PLOT_TILE_COORDS[i];
        const plot = caretakerState.gardenPlots[coord.plotIndex];
        if (!plot || !plot.seedId) continue;
        const stage = plot.growthPct >= 100 ? 2 : plot.growthPct >= 40 ? 1 : 0;
        const cropIdx =
          plot.cropId === 'meadow_berry'
            ? 0
            : plot.cropId === 'glow_shroom'
              ? 1
              : plot.cropId === 'harbor_tea_leaf'
                ? 2
                : plot.cropId === 'coast_mint'
                  ? 3
                  : plot.cropId === 'hotspring_herb'
                    ? 4
                    : 5;
        activeCount = this.pushEntity(
          activeCount,
          'garden_crop',
          (coord.y + 0.85) * ts,
          (coord.x + 0.5) * ts,
          (coord.y + 0.85) * ts,
          stage,
          cropIdx,
          plot.watered,
          'down',
          0,
          false,
          false,
          plot.cropId ?? ''
        );
      }

      const maxBoxShow = Math.min(6, boxCreatures.length);
      for (let i = 0; i < maxBoxShow; i++) {
        const bc = boxCreatures[i];
        const dexIdx = SPECIES_DEX_INDEX.get(bc.speciesId) ?? 0;
        const anchorX = (8 + (i % 4) * 3) * ts;
        const anchorY = (10 + Math.floor(i / 4) * 4) * ts;
        const driftX = anchorX + Math.sin(this.elapsedSec * 0.8 + i * 1.7) * 14;
        const driftY = anchorY + Math.cos(this.elapsedSec * 0.65 + i * 2.1) * 7;
        activeCount = this.pushEntity(
          activeCount,
          'roaming_creature',
          driftY + 4,
          driftX,
          driftY + 4,
          0,
          dexIdx,
          false,
          Math.cos(this.elapsedSec * 0.8 + i * 1.7) >= 0 ? 'right' : 'left',
          this.elapsedSec + i,
          true,
          false,
          bc.uid,
          'barrel',
          2
        );
      }
    }

    for (let i = 0; i < map.npcs.length; i++) {
      const npc = map.npcs[i];
      activeCount = this.pushEntity(
        activeCount,
        'npc',
        (npc.y + 0.85) * ts,
        (npc.x + 0.5) * ts,
        (npc.y + 0.85) * ts,
        0,
        i,
        false,
        npc.facing,
        this.elapsedSec + i * 0.7,
        false,
        false,
        npc.spriteId
      );
    }

    activeCount = this.pushEntity(
      activeCount,
      'player',
      player.y + 4,
      player.x,
      player.y + 4,
      player.z,
      0,
      false,
      player.facing,
      player.walkAnimTimer,
      player.isMoving,
      player.isDashing,
      'hero'
    );

    this.sortEntityPool(activeCount);

    for (let i = 0; i < activeCount; i++) {
      this.drawEntityPixel(pctx, this.entityPool[i], camX, camY, wind);
    }

    // ============ PASS 2: Blit Crisp Pixels to 1280x720xDPR + HD Warm Lighting Pass ============
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 2a. Sharp nearest-neighbor upscale of the pixel world
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.pixelCanvas, 0, 0, LOGICAL_HD_W, LOGICAL_HD_H);

    // 2b. Pre-baked subtle edge vignette (Zero-GC)
    ctx.drawImage(this.vignetteSprite, 0, 0, LOGICAL_HD_W, LOGICAL_HD_H);

    // 2b+. Map ambient atmosphere glaze (golden_dusk / crystal_glow / bioluminescent)
    if (map.ambientLighting === 'golden_dusk') {
      ctx.fillStyle = 'rgba(246, 152, 74, 0.11)';
      ctx.fillRect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
    } else if (map.ambientLighting === 'crystal_glow') {
      ctx.fillStyle = 'rgba(42, 118, 178, 0.14)';
      ctx.fillRect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
    } else if (map.ambientLighting === 'bioluminescent') {
      ctx.fillStyle = 'rgba(24, 54, 72, 0.13)';
      ctx.fillRect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
    }

    const dayNight = caretakerState ? getDayNightLighting(caretakerState.worldTimeMinutes) : null;
    if (dayNight && dayNight.overlayAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = dayNight.overlayAlpha;
      ctx.fillStyle = dayNight.overlayColor;
      ctx.fillRect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
      ctx.restore();
    }

    // 2c. HD Dynamic Warm Lighting Overlay (imageSmoothingEnabled = true)
    ctx.imageSmoothingEnabled = RENDER_PIPELINE_SPEC.lightingPassSmoothing;
    ctx.imageSmoothingQuality = 'high';
    const lightCount = collectActiveWarmLights(map, objects, this.warmLightPool);
    this.lastActiveLights = lightCount;
    const lanternScale = dayNight ? dayNight.lanternBoost : 1;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lightCount; i++) {
      const l = this.warmLightPool[i];
      const screenX = (l.x - camX) * HD_SCALE;
      const screenY = (l.y - camY) * HD_SCALE;
      const flicker = 1 + Math.sin(this.elapsedSec * 7.2 + l.phase) * 0.055;
      const radHd = l.radius * HD_SCALE * flicker * lanternScale;
      if (screenX < -radHd || screenY < -radHd || screenX > LOGICAL_HD_W + radHd || screenY > LOGICAL_HD_H + radHd) {
        continue;
      }
      const sprite = l.tint === 'relic' ? this.relicGlowSprite : this.fireGlowSprite;
      ctx.drawImage(sprite, screenX - radHd, screenY - radHd, radHd * 2, radHd * 2);
    }

    // Subtle warm window glow for Cottage & Lab
    if (map.id === 'starter_village') {
      for (let i = 0; i < STARTER_VILLAGE_WINDOW_SPOTS.length; i++) {
        const sx = (STARTER_VILLAGE_WINDOW_SPOTS[i][0] - camX) * HD_SCALE;
        const sy = (STARTER_VILLAGE_WINDOW_SPOTS[i][1] - camY) * HD_SCALE;
        const r = 24 * HD_SCALE;
        if (sx >= -r && sx <= LOGICAL_HD_W + r) {
          ctx.globalAlpha = 0.45;
          ctx.drawImage(this.fireGlowSprite, sx - r, sy - r, r * 2, r * 2);
        }
      }
      ctx.globalAlpha = 1;
    } else if (map.ambientLighting === 'bioluminescent' || map.ambientLighting === 'crystal_glow') {
      const px = (player.x - camX) * HD_SCALE;
      const py = (player.y - camY) * HD_SCALE;
      const r = 64 * HD_SCALE;
      ctx.globalAlpha = 0.35;
      ctx.drawImage(this.relicGlowSprite, px - r, py - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 2d. Particles (smoke, warm embers, fireflies, petals, dust, sparkles)
    this.drawParticlesHd(ctx, particles, camX, camY);

    if (caretakerState?.weatherState === 'light_rain') {
      ctx.save();
      ctx.strokeStyle = 'rgba(182, 224, 255, 0.34)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const t = this.elapsedSec * 290;
      for (let i = 0; i < 28; i++) {
        const rx = ((i * 197 + t * 0.45) % (LOGICAL_HD_W + 60)) - 30;
        const ry = ((i * 131 + t * 1.35) % (LOGICAL_HD_H + 40)) - 20;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 14);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 2e. Iris / Fade Transition
    this.drawTransitionHd(ctx, transition, player.x - camX, player.y - camY);

    ctx.restore();
  }

  renderBattle(
    realDeltaSec: number,
    battle: BattleSession,
    wind: WindField,
    transition: TransitionController
  ): void {
    this.elapsedSec += realDeltaSec;
    const pctx = this.pixelCtx;
    const windTime = wind.getTime();

    // ============ PASS 1: Crisp 480x270 Pixel Battle Clearing ============
    pctx.imageSmoothingEnabled = false;

    // Warm golden sky & meadow horizon
    pctx.fillStyle = '#a8d8e6';
    pctx.fillRect(0, 0, WORLD_VIEW_W, 92);
    pctx.fillStyle = '#d7efc8';
    pctx.fillRect(0, 62, WORLD_VIEW_W, 34);

    // Distant lush Stardew treeline silhouettes (organic rounded canopies + trunks)
    for (let tx = -8; tx < WORLD_VIEW_W + 24; tx += 26) {
      const hOff = Math.abs((tx * 13) % 10);
      const cy = 66 + hOff;
      pctx.fillStyle = '#5c3928';
      pctx.fillRect(tx + 9, cy + 12, 4, 16);
      pctx.fillStyle = '#2f593b';
      pctx.beginPath();
      pctx.arc(tx + 11, cy + 6, 15, 0, Math.PI * 2);
      pctx.fill();
      pctx.fillStyle = '#487f4f';
      pctx.beginPath();
      pctx.arc(tx + 11, cy + 2, 12, 0, Math.PI * 2);
      pctx.fill();
      pctx.fillStyle = '#68a25f';
      pctx.beginPath();
      pctx.arc(tx + 9, cy - 1, 7, 0, Math.PI * 2);
      pctx.fill();
    }

    // Lush sunlit clearing ground
    pctx.fillStyle = '#5e914d';
    pctx.fillRect(0, 92, WORLD_VIEW_W, WORLD_VIEW_H - 92);
    pctx.fillStyle = '#6ea354';
    pctx.fillRect(0, 108, WORLD_VIEW_W, 128);

    // Swaying meadow grass tufts
    for (let i = 0; i < 36; i++) {
      const gx = (i * 37 + 19) % (WORLD_VIEW_W - 12);
      const gy = 104 + ((i * 23) % 132);
      const sway = Math.round(Math.sin(windTime * 2.2 + i * 0.7) * 1.4);
      pctx.fillStyle = '#406f3b';
      pctx.fillRect(gx, gy - 2, 1, 3);
      pctx.fillStyle = '#89bf64';
      pctx.fillRect(gx + sway, gy - 5, 2, 4);
    }

    // Battle platforms (shaded ellipses)
    const drawPad = (cx: number, cy: number, rx: number, ry: number): void => {
      pctx.fillStyle = '#36562e';
      pctx.beginPath();
      pctx.ellipse(cx, cy + 3, rx, ry, 0, 0, Math.PI * 2);
      pctx.fill();
      pctx.fillStyle = '#8abf67';
      pctx.beginPath();
      pctx.ellipse(cx, cy, rx - 3, ry - 2, 0, 0, Math.PI * 2);
      pctx.fill();
      pctx.fillStyle = '#a7d67e';
      pctx.beginPath();
      pctx.ellipse(cx, cy - 1, rx - 10, ry - 4, 0, 0, Math.PI * 2);
      pctx.fill();
    };

    const playerPadX = 136;
    const playerPadY = 186;
    const enemyPadX = 344;
    const enemyPadY = 126;

    drawPad(enemyPadX, enemyPadY, 46, 13);
    drawPad(playerPadX, playerPadY, 52, 15);

    // Helper to draw 32x32 creature sprite at crisp 2x scale (64x64 px)
    const animFrame = Math.floor(this.elapsedSec * 2.8) % 2;
    const drawCreature = (
      speciesId: string,
      cx: number,
      bottomY: number,
      flipX: boolean,
      bobPhase: number
    ): void => {
      const spec =
        battle.speciesCatalog.find((s) => s.id === speciesId) ?? battle.speciesCatalog[0];
      const idx = Math.max(0, (spec?.dexNumber ?? 1) - 1);
      const col = idx % 8;
      const row = Math.floor(idx / 8);
      const sx = col * 64 + animFrame * 32;
      const sy = row * 32;
      const bob = Math.round(Math.sin(this.elapsedSec * 3.8 + bobPhase) * 2);
      const size = 64;

      pctx.save();
      pctx.translate(cx, bottomY - size + bob);
      if (flipX) {
        pctx.scale(-1, 1);
        pctx.drawImage(this.assets.creatures, sx, sy, 32, 32, -size / 2, 0, size, size);
      } else {
        pctx.drawImage(this.assets.creatures, sx, sy, 32, 32, -size / 2, 0, size, size);
      }
      pctx.restore();
    };

    const playerActive = battle.getActivePlayer();
    drawCreature(battle.enemy.speciesId, enemyPadX, enemyPadY + 4, true, 0);
    drawCreature(playerActive.speciesId, playerPadX, playerPadY + 6, false, 1.5);

    // ============ PASS 2: Blit Crisp Pixels + HD Lighting & Action Command Ring ============
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.pixelCanvas, 0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
    ctx.drawImage(this.vignetteSprite, 0, 0, LOGICAL_HD_W, LOGICAL_HD_H);

    ctx.imageSmoothingEnabled = RENDER_PIPELINE_SPEC.lightingPassSmoothing;
    ctx.imageSmoothingQuality = 'high';
    this.lastActiveLights = 2;

    // Warm sunbeam glow over battle platforms
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42;
    ctx.drawImage(
      this.fireGlowSprite,
      enemyPadX * HD_SCALE - 170,
      enemyPadY * HD_SCALE - 190,
      340,
      340
    );
    ctx.drawImage(
      this.relicGlowSprite,
      playerPadX * HD_SCALE - 170,
      playerPadY * HD_SCALE - 190,
      340,
      340
    );
    ctx.restore();

    // HD Shrinking Action Command Ring (1280x720 crisp anti-aliased vector overlay)
    if (battle.phase === 'attack_timing' || battle.phase === 'enemy_guard_timing') {
      const targetX =
        (battle.phase === 'attack_timing' ? enemyPadX : playerPadX) * HD_SCALE;
      const targetY =
        ((battle.phase === 'attack_timing' ? enemyPadY : playerPadY) - 26) * HD_SCALE;
      const sweetRadius = 46;
      const startRadius = 152;
      const p = Math.min(1.15, Math.max(0, battle.timingProgress01));
      const activeRadius = Math.max(
        10,
        startRadius + ((sweetRadius - startRadius) * p) / SWEET_SPOT_PROGRESS
      );
      const nearSweet = Math.abs(p - SWEET_SPOT_PROGRESS) <= 0.14;

      ctx.save();
      // Target golden guide ring
      ctx.beginPath();
      ctx.arc(targetX, targetY, sweetRadius, 0, Math.PI * 2);
      ctx.strokeStyle = nearSweet ? 'rgba(255, 232, 92, 0.98)' : 'rgba(255, 244, 198, 0.72)';
      ctx.lineWidth = nearSweet ? 6 : 4;
      ctx.stroke();

      // Shrinking ring
      ctx.beginPath();
      ctx.arc(targetX, targetY, activeRadius, 0, Math.PI * 2);
      ctx.strokeStyle =
        battle.phase === 'attack_timing'
          ? nearSweet
            ? '#ffe45e'
            : '#ff944d'
          : nearSweet
            ? '#7ef7ff'
            : '#6ec2ff';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Inner crosshair glow
      ctx.beginPath();
      ctx.arc(targetX, targetY, 8, 0, Math.PI * 2);
      ctx.fillStyle = nearSweet ? '#fff3a8' : 'rgba(255, 255, 255, 0.75)';
      ctx.fill();
      ctx.restore();
    }

    this.drawTransitionHd(ctx, transition, WORLD_VIEW_W * 0.5, WORLD_VIEW_H * 0.5);
    ctx.restore();
  }

  private pushEntity(
    activeCount: number,
    kind: EntityKind,
    sortY: number,
    x: number,
    y: number,
    z: number,
    variant: number,
    flag: boolean,
    facing: Direction,
    animTimer: number,
    isMoving: boolean,
    isDashing: boolean,
    spriteId: string,
    propKind: MapDecorProp['kind'] = 'barrel',
    behaviorIdx = 0
  ): number {
    if (activeCount >= this.entityPool.length) return activeCount;
    const slot = this.entityPool[activeCount];
    slot.active = true;
    slot.kind = kind;
    slot.sortY = sortY;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.variant = variant;
    slot.flag = flag;
    slot.facing = facing;
    slot.animTimer = animTimer;
    slot.isMoving = isMoving;
    slot.isDashing = isDashing;
    slot.spriteId = spriteId;
    slot.propKind = propKind;
    slot.behaviorIdx = behaviorIdx;
    return activeCount + 1;
  }

  private drawEntityPixel(
    pctx: CanvasRenderingContext2D,
    slot: EntitySlot,
    camX: number,
    camY: number,
    wind: WindField
  ): void {
    const sx = Math.round(slot.x - camX);
    const sy = Math.round(slot.y - camY);

    if (slot.kind === 'cottage') {
      pctx.drawImage(this.assets.tileset, 0, 64, 80, 80, sx - 40, sy - 76, 80, 80);
      return;
    }

    if (slot.kind === 'lab') {
      pctx.drawImage(this.assets.tileset, 80, 64, 112, 88, sx - 56, sy - 84, 112, 88);
      return;
    }

    if (slot.kind === 'tree') {
      const gust = Math.round(wind.sampleTreeSway(slot.x, slot.y) * 0.7);
      pctx.fillStyle = 'rgba(28, 25, 40, 0.34)';
      pctx.fillRect(sx - 9, sy - 3, 18, 4);
      const srcX = slot.variant === 1 ? 24 : 0;
      pctx.drawImage(this.assets.tileset, srcX, 18, 24, 30, sx - 12 + gust, sy - 27, 24, 30);
      return;
    }

    if (slot.kind === 'fence') {
      pctx.fillStyle = '#262335';
      pctx.fillRect(sx - 8, sy - 11, 16, 11);
      pctx.fillStyle = '#754734';
      pctx.fillRect(sx - 7, sy - 10, 14, 9);
      pctx.fillStyle = '#a56b49';
      pctx.fillRect(sx - 7, sy - 9, 14, 2);
      pctx.fillRect(sx - 7, sy - 5, 14, 2);
      pctx.fillStyle = '#cf9468';
      pctx.fillRect(sx - 6, sy - 10, 3, 9);
      pctx.fillRect(sx + 3, sy - 10, 3, 9);
      return;
    }

    if (slot.kind === 'boulder') {
      pctx.drawImage(this.assets.objects, slot.variant === 1 ? 128 : 112, 0, 16, 16, sx - 8, sy - 13, 16, 16);
      return;
    }

    if (slot.kind === 'lantern') {
      pctx.drawImage(this.assets.objects, 64, 24, 16, 24, sx - 8, sy - 22, 16, 24);
      return;
    }

    if (slot.kind === 'bench') {
      pctx.drawImage(this.assets.objects, 160, 0, 32, 16, sx - 16, sy - 14, 32, 16);
      return;
    }

    if (slot.kind === 'floor_switch') {
      pctx.fillStyle = '#262335';
      pctx.fillRect(sx - 6, sy - 9, 12, 8);
      pctx.fillStyle = slot.flag ? '#56b870' : '#f4b43f';
      pctx.fillRect(sx - 5, sy - 8, 10, 6);
      pctx.fillStyle = slot.flag ? '#9df0ab' : '#fff09c';
      pctx.fillRect(sx - 3, sy - 7, 6, 3);
      return;
    }

    if (slot.kind === 'field_obstacle') {
      pctx.fillStyle = 'rgba(28, 25, 40, 0.36)';
      pctx.fillRect(sx - 7, sy - 2, 14, 3);
      pctx.fillStyle = '#262335';
      pctx.fillRect(sx - 7, sy - 14, 14, 13);
      const pair = OBSTACLE_COLORS[slot.variant] ?? OBSTACLE_COLORS[0];
      pctx.fillStyle = pair[0];
      pctx.fillRect(sx - 6, sy - 13, 12, 11);
      const pulse = Math.floor(this.elapsedSec * 4) % 2;
      pctx.fillStyle = pair[1];
      pctx.fillRect(sx - 3 + pulse, sy - 10, 5, 4);
      pctx.fillRect(sx - 1, sy - 12 - pulse, 3, 2);
      return;
    }

    if (slot.kind === 'roaming_creature') {
      const animFrame = Math.floor(this.elapsedSec * 2.4 + slot.animTimer) % 2;
      const idx = slot.variant;
      const col = idx % 8;
      const row = Math.floor(idx / 8);
      const srcX = col * 64 + animFrame * 32;
      const srcY = row * 32;
      const bob = slot.isMoving ? Math.round(Math.sin(slot.animTimer * 1.4)) : 0;

      // Shadow
      pctx.fillStyle = slot.flag ? 'rgba(104, 32, 142, 0.52)' : 'rgba(28, 25, 40, 0.34)';
      pctx.fillRect(sx - 8, sy - 2, 16, 3);

      // Integer 1:1 32x32 crisp pixel blit
      if (slot.facing === 'left') {
        pctx.save();
        pctx.translate(sx, 0);
        pctx.scale(-1, 1);
        pctx.drawImage(this.assets.creatures, srcX, srcY, 32, 32, -16, sy - 30 + bob, 32, 32);
        pctx.restore();
      } else {
        pctx.drawImage(this.assets.creatures, srcX, srcY, 32, 32, sx - 16, sy - 30 + bob, 32, 32);
      }

      if (slot.flag) {
        pctx.fillStyle = '#c464ff';
        pctx.fillRect(sx - 8, sy - 28 + bob, 2, 2);
        pctx.fillRect(sx + 7, sy - 25 + bob, 2, 2);
      } else {
        const floatY = sy - 32 + (Math.floor(this.elapsedSec * 2 + slot.animTimer) % 2);
        if (slot.behaviorIdx === 1) {
          pctx.fillStyle = '#b9f3ff';
          pctx.fillRect(sx + 3, floatY, 3, 1);
          pctx.fillRect(sx + 4, floatY + 1, 1, 1);
          pctx.fillRect(sx + 3, floatY + 2, 3, 1);
        } else if (slot.behaviorIdx === 2) {
          pctx.fillStyle = '#ffe97f';
          pctx.fillRect(sx + 3, floatY, 3, 1);
          pctx.fillRect(sx + 5, floatY + 1, 1, 3);
          pctx.fillRect(sx + 3, floatY + 3, 2, 2);
        } else {
          pctx.fillStyle = '#9ff7a3';
          pctx.fillRect(sx + 4, floatY + 1, 2, 2);
        }
      }
      return;
    }

    if (slot.kind === 'garden_board') {
      pctx.fillStyle = 'rgba(28, 25, 40, 0.30)';
      pctx.fillRect(sx - 7, sy - 2, 14, 3);
      pctx.fillStyle = '#262335';
      pctx.fillRect(sx - 7, sy - 16, 14, 15);
      pctx.fillStyle = '#9c6241';
      pctx.fillRect(sx - 6, sy - 15, 12, 10);
      pctx.fillStyle = '#68ab54';
      pctx.fillRect(sx - 4, sy - 13, 8, 6);
      pctx.fillStyle = '#754734';
      pctx.fillRect(sx - 2, sy - 5, 4, 4);
      return;
    }

    if (slot.kind === 'cooking_fire') {
      const fireFrame = Math.floor(this.elapsedSec * 7 + slot.x * 0.1) % 4;
      pctx.fillStyle = 'rgba(28, 25, 40, 0.34)';
      pctx.fillRect(sx - 7, sy - 2, 14, 3);
      pctx.drawImage(this.assets.objects, fireFrame * 16, 0, 16, 16, sx - 8, sy - 14, 16, 16);
      // Iron stew pot suspended above campfire
      pctx.fillStyle = '#262335';
      pctx.fillRect(sx - 5, sy - 16, 10, 6);
      pctx.fillStyle = '#535e70';
      pctx.fillRect(sx - 4, sy - 15, 8, 4);
      pctx.fillStyle = '#ffd269';
      pctx.fillRect(sx - 2, sy - 15, 4, 1);
      return;
    }

    if (slot.kind === 'waystone') {
      const pulse = Math.floor(this.elapsedSec * 3) % 2;
      pctx.fillStyle = 'rgba(28, 25, 40, 0.34)';
      pctx.fillRect(sx - 7, sy - 2, 14, 3);
      pctx.fillStyle = '#262335';
      pctx.fillRect(sx - 6, sy - 18, 12, 17);
      pctx.fillStyle = '#74829c';
      pctx.fillRect(sx - 5, sy - 17, 10, 15);
      pctx.fillStyle = pulse === 0 ? '#7fe8ff' : '#c4f8ff';
      pctx.fillRect(sx - 3, sy - 14, 6, 7);
      return;
    }

    if (slot.kind === 'garden_crop') {
      const pair = GARDEN_CROP_COLORS[slot.variant] ?? GARDEN_CROP_COLORS[0];
      if (slot.flag) {
        pctx.fillStyle = '#40261c';
        pctx.fillRect(sx - 6, sy - 6, 12, 5);
      }
      pctx.fillStyle = '#262335';
      pctx.fillRect(sx - 3, sy - 7 - slot.z * 3, 6, 5 + slot.z * 3);
      pctx.fillStyle = pair[0];
      pctx.fillRect(sx - 2, sy - 6 - slot.z * 3, 4, 4 + slot.z * 3);
      if (slot.z >= 1) {
        pctx.fillRect(sx - 5, sy - 7 - slot.z * 2, 3, 2);
        pctx.fillRect(sx + 2, sy - 7 - slot.z * 2, 3, 2);
      }
      if (slot.z >= 2) {
        pctx.fillStyle = pair[1];
        pctx.fillRect(sx - 3, sy - 12, 6, 4);
      }
      return;
    }

    if (slot.kind === 'memory_echo') {
      const bob = Math.round(Math.sin(this.elapsedSec * 3.2) * 2);
      pctx.fillStyle = 'rgba(28, 25, 40, 0.28)';
      pctx.fillRect(sx - 5, sy - 2, 10, 3);
      pctx.fillStyle = '#262335';
      pctx.fillRect(sx - 4, sy - 16 + bob, 8, 11);
      pctx.fillStyle = slot.flag ? '#88b4c4' : '#c69eff';
      pctx.fillRect(sx - 3, sy - 15 + bob, 6, 9);
      pctx.fillStyle = '#ffffff';
      pctx.fillRect(sx - 1, sy - 13 + bob, 2, 4);
      return;
    }

    if (slot.kind === 'signpost') {
      pctx.fillStyle = 'rgba(28, 25, 40, 0.30)';
      pctx.fillRect(sx - 6, sy - 2, 12, 3);
      pctx.drawImage(this.assets.objects, 144, 0, 16, 16, sx - 8, sy - 15, 16, 16);
      return;
    }

    if (slot.kind === 'arch') {
      pctx.fillStyle = '#262335';
      pctx.fillRect(sx - 10, sy - 22, 20, 22);
      pctx.fillStyle = '#a56b49';
      pctx.fillRect(sx - 9, sy - 21, 18, 5);
      pctx.fillRect(sx - 9, sy - 16, 3, 15);
      pctx.fillRect(sx + 6, sy - 16, 3, 15);
      pctx.fillStyle = '#f9ba3f';
      pctx.fillRect(sx - 2, sy - 20, 4, 3);
      return;
    }

    if (slot.kind === 'decorProp') {
      const fireFrame = Math.floor(this.elapsedSec * 7 + slot.x * 0.1) % 4;
      pctx.fillStyle = 'rgba(28, 25, 40, 0.32)';
      pctx.fillRect(sx - 6, sy - 2, 12, 3);
      if (slot.propKind === 'campfire') {
        pctx.drawImage(this.assets.objects, fireFrame * 16, 0, 16, 16, sx - 8, sy - 14, 16, 16);
      } else if (slot.propKind === 'brazier') {
        pctx.drawImage(this.assets.objects, fireFrame * 16, 24, 16, 24, sx - 8, sy - 21, 16, 24);
      } else if (slot.propKind === 'barrel') {
        pctx.drawImage(this.assets.objects, 64, 0, 16, 16, sx - 8, sy - 14, 16, 16);
      } else if (slot.propKind === 'crate') {
        pctx.drawImage(this.assets.objects, 80, 0, 16, 16, sx - 8, sy - 14, 16, 16);
      } else if (slot.propKind === 'stump') {
        pctx.drawImage(this.assets.objects, 96, 0, 16, 16, sx - 8, sy - 13, 16, 16);
      } else {
        pctx.drawImage(this.assets.objects, slot.variant === 1 ? 128 : 112, 0, 16, 16, sx - 8, sy - 13, 16, 16);
      }
      return;
    }

    if (slot.kind === 'relic') {
      pctx.fillStyle = 'rgba(28, 25, 40, 0.36)';
      pctx.fillRect(sx - 7, sy - 2, 14, 3);
      const liftY = Math.round(slot.z * 0.6);
      if (slot.flag) {
        pctx.drawImage(this.assets.objects, 144, 24, 16, 20, sx - 8, sy - 16 - liftY, 16, 20);
      } else {
        const frame = Math.floor(this.elapsedSec * 4) % 4;
        pctx.drawImage(this.assets.objects, 80 + frame * 16, 24, 16, 20, sx - 8, sy - 17 - liftY, 16, 20);
      }
      return;
    }

    if (slot.kind === 'critter') {
      const shadowW = Math.max(6, Math.round(10 - slot.z * 1.2));
      pctx.fillStyle = 'rgba(28, 25, 40, 0.35)';
      pctx.fillRect(sx - Math.floor(shadowW / 2), sy - 2, shadowW, 3);
      const frame = Math.floor(slot.animTimer * 1.8) % 4;
      const srcY = slot.flag ? 176 : 160; // flag=true -> bloom_bud
      const srcX = (slot.flag ? 0 : slot.variant * 64) + frame * 16;
      const drawY = Math.round(sy - 14 - slot.z);

      if (slot.facing === 'left') {
        pctx.save();
        pctx.translate(sx, 0);
        pctx.scale(-1, 1);
        pctx.drawImage(this.assets.characters, srcX, srcY, 16, 16, -8, drawY, 16, 16);
        pctx.restore();
      } else {
        pctx.drawImage(this.assets.characters, srcX, srcY, 16, 16, sx - 8, drawY, 16, 16);
      }
      return;
    }

    // Hero or NPC (Tiny RPG Chibi-Heroic 32x32 or External strip_horizontal_2dir)
    const charKey = slot.kind === 'player' ? 'hero' : slot.spriteId;
    const cfg = this.charactersConfig.characters[charKey] ?? this.charactersConfig.characters.hero;
    const fallbackCfg = this.charactersConfig.characters.hero;
    const animState: CharacterAnimState =
      slot.z > 0.5 ? 'jump' : slot.isMoving ? (slot.isDashing ? 'dash' : 'walk') : 'idle';
    const animClock =
      animState === 'idle' ? this.elapsedSec + slot.variant * 0.7 : slot.animTimer;
    const blinkPhase = Math.sin(this.elapsedSec * 1.6 + (slot.kind === 'player' ? 0 : slot.variant + 1));
    const blink = animState === 'idle' && slot.facing === 'down' && blinkPhase > 0.965;
    const query = {
      facing: slot.facing,
      state: animState,
      animTimer: animClock,
      blink
    };

    const rawTargetPath =
      cfg.mode === 'strip_horizontal_2dir'
        ? (animState === 'jump'
            ? (cfg.anims.jump?.imagePath ?? cfg.anims.walk.imagePath)
            : animState === 'walk' || animState === 'dash'
              ? cfg.anims.walk.imagePath
              : cfg.anims.idle.imagePath)
        : cfg.sheet;
    const externalReady = this.isExternalCharacterImageReady(rawTargetPath);
    const frame = resolveSafeCharacterRenderFrame(cfg, fallbackCfg, query, externalReady);

    // Co-shrinking shadow with Z jump
    const shadowHalfW = Math.max(3, Math.round(7 - slot.z * 0.16));
    pctx.fillStyle = 'rgba(28, 25, 40, 0.36)';
    pctx.fillRect(sx - shadowHalfW, sy - 2, shadowHalfW * 2, 3);

    const img = this.resolveCharacterImage(frame.imagePath);
    const drawY = Math.round(sy - frame.anchorY - slot.z);
    if (frame.flipX) {
      pctx.save();
      pctx.translate(sx, 0);
      pctx.scale(-1, 1);
      pctx.drawImage(
        img,
        frame.sx,
        frame.sy,
        frame.sw,
        frame.sh,
        -frame.anchorX,
        drawY,
        frame.sw,
        frame.sh
      );
      pctx.restore();
    } else {
      pctx.drawImage(
        img,
        frame.sx,
        frame.sy,
        frame.sw,
        frame.sh,
        sx - frame.anchorX,
        drawY,
        frame.sw,
        frame.sh
      );
    }
  }

  private isExternalCharacterImageReady(imagePath: string): boolean {
    if (!imagePath || imagePath === 'characters_sheet.png') return true;
    if (this.failedExternalImages.has(imagePath)) return false;
    const cached = this.externalImages.get(imagePath);
    if (cached) {
      return cached.complete && cached.naturalWidth > 0;
    }
    const img = new Image();
    img.decoding = 'sync';
    img.onerror = () => {
      this.failedExternalImages.add(imagePath);
    };
    const baseUrl = import.meta.env?.BASE_URL ?? '/';
    const resolvedSrc = imagePath.startsWith('/')
      ? `${baseUrl}${imagePath.slice(1)}`
      : imagePath;
    img.src = resolvedSrc;
    this.externalImages.set(imagePath, img);
    return false;
  }

  private resolveCharacterImage(imagePath: string): HTMLImageElement {
    if (!imagePath || imagePath === 'characters_sheet.png') {
      return this.assets.characters;
    }
    const cached = this.externalImages.get(imagePath);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      return cached;
    }
    return this.assets.characters;
  }

  private drawParticlesHd(
    ctx: CanvasRenderingContext2D,
    particles: ParticlePool,
    camX: number,
    camY: number
  ): void {
    for (let i = 0; i < particles.slots.length; i++) {
      const s = particles.slots[i];
      if (!s.active) continue;
      const sx = (s.x - camX) * HD_SCALE;
      const sy = (s.y - camY) * HD_SCALE;
      if (sx < -24 || sy < -24 || sx > LOGICAL_HD_W + 24 || sy > LOGICAL_HD_H + 24) continue;

      const t = s.life / s.maxLife;
      const alpha = s.kind === 'smoke' ? (1 - t) * 0.42 : 1 - t * 0.85;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = s.color;

      if (s.kind === 'ember' || s.kind === 'firefly') {
        const r = s.size * HD_SCALE;
        ctx.fillRect(Math.round(sx - r * 0.5), Math.round(sy - r * 0.5), Math.max(2, Math.round(r)), Math.max(2, Math.round(r)));
      } else if (s.kind === 'smoke') {
        ctx.beginPath();
        ctx.arc(sx, sy, s.size * HD_SCALE * 0.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const r = Math.max(2, Math.round(s.size * HD_SCALE * 0.75));
        ctx.fillRect(Math.round(sx - r * 0.5), Math.round(sy - r * 0.5), r, r);
      }
      ctx.restore();
    }
  }

  private drawTransitionHd(
    ctx: CanvasRenderingContext2D,
    transition: TransitionController,
    focusWorldX: number,
    focusWorldY: number
  ): void {
    if (!transition.isActive()) return;
    const cover = transition.getCoverAmount();
    if (cover <= 0.001) return;

    if (transition.getStyle() === 'slide_fade') {
      ctx.fillStyle = `rgba(38, 35, 53, ${Math.min(1, Math.max(0, cover))})`;
      ctx.fillRect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
      return;
    }

    const openness = Math.max(0, 1 - cover);
    const maxRadius = Math.hypot(LOGICAL_HD_W, LOGICAL_HD_H);
    const radius = Math.max(0, openness * maxRadius);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
    ctx.arc(focusWorldX * HD_SCALE, focusWorldY * HD_SCALE, radius, 0, Math.PI * 2, true);
    ctx.fillStyle = '#262335';
    ctx.fill('evenodd');
    ctx.restore();
  }
}
