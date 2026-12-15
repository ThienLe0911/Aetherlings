import type { WindField } from './windField';
import { TileId, type Direction, type MapConfig, type MapInteractiveObject } from '../domain/types';
import type { Camera2D } from './camera';
import type { ParticlePool } from './particles';
import type { TransitionController } from './transition';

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

  const [tileset, objects, characters, icons] = await Promise.all([
    loadImg('tileset_overworld.png'),
    loadImg('objects_interactive.png'),
    loadImg('characters_sheet.png'),
    loadImg('vfx_and_ui_icons.png')
  ]);

  return { tileset, objects, characters, icons };
}

export const LOGICAL_HD_W = 1280;
export const LOGICAL_HD_H = 720;
export const WORLD_VIEW_W = 480;
export const WORLD_VIEW_H = 270;
const HD_SCALE = LOGICAL_HD_W / WORLD_VIEW_W; // 2.6666667

type EntityKind =
  | 'player'
  | 'npc'
  | 'tree'
  | 'boulder'
  | 'fence'
  | 'lantern'
  | 'bench'
  | 'signpost'
  | 'relic'
  | 'cottage'
  | 'lab'
  | 'arch';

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
}

interface GrassTuft {
  x: number;
  y: number;
  kind: 'grass' | 'daisy' | 'blossom' | 'lavender';
  height: number;
  phase: number;
  blades: number;
}

interface StreamTile {
  tx: number;
  ty: number;
  isGap: boolean;
  hasReedsLeft: boolean;
  hasReedsRight: boolean;
  hasLilypad: boolean;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

const NPC_PALETTES: Record<
  string,
  { hair: string; tunic: string; tunicDark: string; scarf: string; skin: string }
> = {
  npc_professor: {
    hair: '#dce4ea',
    tunic: '#f7f4ec',
    tunicDark: '#cfd6d2',
    scarf: '#38b6d9',
    skin: '#f6d5b8'
  },
  npc_scout: {
    hair: '#6d4c3d',
    tunic: '#4a8552',
    tunicDark: '#2f5d47',
    scarf: '#ffe885',
    skin: '#f2c7a5'
  },
  npc_architect: {
    hair: '#f4a236',
    tunic: '#d96b43',
    tunicDark: '#9e3c32',
    scarf: '#e7dcc5',
    skin: '#f5cfa8'
  },
  npc_elder: {
    hair: '#d5dde3',
    tunic: '#7d5b99',
    tunicDark: '#553a6d',
    scarf: '#f48c94',
    skin: '#f2cfb2'
  }
};

export class WorldRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly dpr: number;

  private elapsedSec = 0;
  private cachedMapId: string | null = null;
  private terrainCache: HTMLCanvasElement | null = null;
  private foliageList: GrassTuft[] = [];
  private streamTiles: StreamTile[] = [];
  private treeTiles: { tx: number; ty: number }[] = [];
  private decorTiles: { tx: number; ty: number; tileId: number }[] = [];
  private archPositions: { tx: number; ty: number }[] = [];

  // Zero-GC pre-allocated Y-sort slot pool
  private readonly entityPool: EntitySlot[] = Array.from({ length: 360 }, () => ({
    active: false,
    kind: 'grass' as unknown as EntityKind,
    sortY: 0,
    x: 0,
    y: 0,
    z: 0,
    variant: 0,
    flag: false,
    facing: 'down' as Direction,
    animTimer: 0,
    isMoving: false,
    isDashing: false,
    spriteId: ''
  }));
  private activeSlotCount = 0;
  private readonly activeSlotsView: EntitySlot[] = [];

  constructor(canvas: HTMLCanvasElement, _assets: SpriteAssets) {
    this.canvas = canvas;
    this.dpr =
      typeof window !== 'undefined' ? Math.min(2, Math.max(1, window.devicePixelRatio || 1)) : 1;

    this.canvas.width = Math.round(LOGICAL_HD_W * this.dpr);
    this.canvas.height = Math.round(LOGICAL_HD_H * this.dpr);

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
  }

  render(
    dtSeconds: number,
    map: MapConfig,
    player: RenderablePlayerState,
    objects: RenderableObjectState[],
    camera: Camera2D,
    particles: ParticlePool,
    transition: TransitionController,
    wind?: WindField
  ): void {
    this.elapsedSec += dtSeconds;

    if (this.cachedMapId !== map.id) {
      this.prepareMapVisuals(map);
    }

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const camX = camera.renderX();
    const camY = camera.renderY();
    const windTime = wind ? wind.getTime() : this.elapsedSec;

    // 1. Blit Pre-baked HD Static Terrain Cache (Zero-GC, silky smooth grass/paths/plaza)
    if (this.terrainCache) {
      const sx = camX * HD_SCALE;
      const sy = camY * HD_SCALE;
      ctx.drawImage(
        this.terrainCache,
        sx,
        sy,
        LOGICAL_HD_W,
        LOGICAL_HD_H,
        0,
        0,
        LOGICAL_HD_W,
        LOGICAL_HD_H
      );
    } else {
      ctx.fillStyle = '#4a8552';
      ctx.fillRect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
    }

    // Enter HD-scaled world coordinates (480x270 logical -> 1280x720 Retina)
    ctx.save();
    ctx.scale(HD_SCALE, HD_SCALE);
    ctx.translate(-camX, -camY);

    // 2. Crystal Brook (Transparent water, riverbed pebbles, caustics, lilypads & swaying reeds)
    this.renderCrystalStream(ctx, map, camX, camY, windTime, wind);

    // 3. Living Interactive Grass & Wildflowers (Wind wave + elastic parting around player)
    this.renderLivingFoliage(ctx, player, camX, camY, windTime, wind);

    // 4. Y-Sorted Entities (Buildings, Trees, Relic Stones, Fences, Lanterns, NPCs, Player)
    this.populateAndSortEntities(map, player, objects);
    this.renderSortedEntities(ctx, player, windTime, wind);

    // 5. Atmosphere (Drifting leaves/petals/pollen/chimney smoke, Sunbeams & Lantern Glows)
    this.renderParticles(ctx, particles);
    this.renderAtmosphere(ctx, map, camX, camY, windTime);

    ctx.restore();

    // 6. Iris / Fade Transition Overlay in HD 1280x720
    if (transition.isActive()) {
      const cover = transition.getCoverAmount();
      if (transition.getStyle() === 'iris') {
        const fx = (player.x - camX) * HD_SCALE;
        const fy = (player.y - 10 - camY) * HD_SCALE;
        const maxRadius = 820;
        const radius = Math.max(0, maxRadius * (1 - cover));
        ctx.save();
        ctx.fillStyle = '#151c1b';
        ctx.beginPath();
        ctx.rect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
        ctx.arc(fx, fy, radius, 0, Math.PI * 2, true);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(21, 28, 27, ${cover.toFixed(3)})`;
        ctx.fillRect(0, 0, LOGICAL_HD_W, LOGICAL_HD_H);
      }
    }
  }

  private prepareMapVisuals(map: MapConfig): void {
    this.cachedMapId = map.id;
    const ts = map.tileSize;

    // 1. Pre-bake Static Terrain Cache
    const cache = document.createElement('canvas');
    cache.width = Math.ceil(map.width * ts * HD_SCALE);
    cache.height = Math.ceil(map.height * ts * HD_SCALE);
    const tctx = cache.getContext('2d', { alpha: false });
    if (tctx) {
      tctx.scale(HD_SCALE, HD_SCALE);
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = 'high';
      this.bakeTerrainLayer(tctx, map);
    }
    this.terrainCache = cache;

    // 2. Pre-index dynamic environment items (Zero-GC per frame)
    this.foliageList = [];
    this.streamTiles = [];
    this.treeTiles = [];
    this.decorTiles = [];
    this.archPositions = [];

    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const i = ty * map.width + tx;
        const g = map.layers.ground[i];
        const d = map.layers.decor[i];
        const o = map.layers.overhead[i];

        if (g === TileId.WATER_STREAM || g === TileId.STREAM_GAP) {
          const leftG = tx > 0 ? map.layers.ground[i - 1] : -1;
          const rightG = tx < map.width - 1 ? map.layers.ground[i + 1] : -1;
          this.streamTiles.push({
            tx,
            ty,
            isGap: g === TileId.STREAM_GAP,
            hasReedsLeft: leftG !== TileId.WATER_STREAM && hash2d(tx, ty) > 0.45,
            hasReedsRight: rightG !== TileId.WATER_STREAM && hash2d(tx + 9, ty) > 0.45,
            hasLilypad: g === TileId.WATER_STREAM && hash2d(tx * 3, ty * 7) > 0.8
          });
        }

        if (d === TileId.TREE_BASE) {
          this.treeTiles.push({ tx, ty });
        } else if (
          d === TileId.WOOD_FENCE ||
          d === TileId.BOULDER ||
          d === TileId.LANTERN_POST ||
          d === TileId.WOOD_BENCH
        ) {
          this.decorTiles.push({ tx, ty, tileId: d });
        }

        if (o === TileId.ARCH_TOP && ty === 12) {
          this.archPositions.push({ tx, ty });
        }

        // Populate rich organic grass tufts & wildflowers on meadow / garden tiles
        if (
          (g === TileId.GRASS_PLAIN || g === TileId.GRASS_TUFT || g === TileId.GARDEN_SOIL) &&
          d !== TileId.TREE_BASE &&
          d !== TileId.HOUSE_WALL &&
          d !== TileId.LAB_WALL
        ) {
          const count = d === TileId.FLOWER_SWAY ? 3 : g === TileId.GRASS_TUFT ? 2 : 1;
          for (let c = 0; c < count; c++) {
            const r1 = hash2d(tx * 13 + c, ty * 7);
            const r2 = hash2d(tx * 5, ty * 19 + c);
            const r3 = hash2d(tx * 11 + c, ty * 23);
            let kind: GrassTuft['kind'] = 'grass';
            if (d === TileId.FLOWER_SWAY || r3 > 0.88) {
              kind = r1 > 0.66 ? 'blossom' : r1 > 0.33 ? 'daisy' : 'lavender';
            }
            this.foliageList.push({
              x: tx * ts + 2.5 + r1 * (ts - 5),
              y: ty * ts + 3.5 + r2 * (ts - 5),
              kind,
              height: 4.5 + r3 * 3.8,
              phase: r1 * Math.PI * 2,
              blades: 3 + (Math.floor(r2 * 10) % 2)
            });
          }
        }
      }
    }
  }

  private bakeTerrainLayer(ctx: CanvasRenderingContext2D, map: MapConfig): void {
    const ts = map.tileSize;
    const wPx = map.width * ts;
    const hPx = map.height * ts;

    // 1. Lush organic sunlit meadow gradient base (no tile grid!)
    const bgGrad = ctx.createLinearGradient(0, 0, wPx * 0.4, hPx);
    bgGrad.addColorStop(0, '#5a9a58');
    bgGrad.addColorStop(0.5, '#4b8a52');
    bgGrad.addColorStop(1, '#3e7748');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, wPx, hPx);

    // Soft dappled meadow patches
    for (let i = 0; i < 85; i++) {
      const px = hash2d(i, 3) * wPx;
      const py = hash2d(7, i) * hPx;
      const rx = 24 + hash2d(i, 11) * 48;
      const ry = 16 + hash2d(13, i) * 30;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 196, 98, 0.16)' : 'rgba(34, 78, 56, 0.13)';
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, hash2d(i, 19) * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Smooth dirt border under Stone Paths & Plaza
    for (let ty = 0; ty < map.height; ty++) {
      for (let tx = 0; tx < map.width; tx++) {
        const g = map.layers.ground[ty * map.width + tx];
        const x = tx * ts;
        const y = ty * ts;

        if (g === TileId.STONE_PATH) {
          const hasUp = ty > 0 && map.layers.ground[(ty - 1) * map.width + tx] === TileId.STONE_PATH;
          const hasDown =
            ty < map.height - 1 && map.layers.ground[(ty + 1) * map.width + tx] === TileId.STONE_PATH;
          const hasLeft = tx > 0 && map.layers.ground[ty * map.width + (tx - 1)] === TileId.STONE_PATH;
          const hasRight =
            tx < map.width - 1 && map.layers.ground[ty * map.width + (tx + 1)] === TileId.STONE_PATH;

          const padL = hasLeft ? 0 : 1;
          const padR = hasRight ? 0 : 1;
          const padT = hasUp ? 0 : 1;
          const padB = hasDown ? 0 : 1;
          const rTL = !hasUp && !hasLeft ? 6 : 0;
          const rTR = !hasUp && !hasRight ? 6 : 0;
          const rBR = !hasDown && !hasRight ? 6 : 0;
          const rBL = !hasDown && !hasLeft ? 6 : 0;

          ctx.fillStyle = '#c4a173';
          ctx.beginPath();
          ctx.roundRect(
            x - (hasLeft ? 0 : 1.5),
            y - (hasUp ? 0 : 1.5),
            ts + (hasLeft ? 0 : 1.5) + (hasRight ? 0 : 1.5),
            ts + (hasUp ? 0 : 1.5) + (hasDown ? 0 : 1.5),
            [rTL, rTR, rBR, rBL]
          );
          ctx.fill();

          ctx.fillStyle = '#dcc197';
          ctx.beginPath();
          ctx.roundRect(
            x + padL,
            y + padT,
            ts - padL - padR,
            ts - padT - padB,
            [rTL ? 4 : 0, rTR ? 4 : 0, rBR ? 4 : 0, rBL ? 4 : 0]
          );
          ctx.fill();

          // Smooth rounded cobblestones
          for (let k = 0; k < 3; k++) {
            const sx = x + 3 + hash2d(tx * 7 + k, ty) * 9;
            const sy = y + 3 + hash2d(tx, ty * 11 + k) * 9;
            const rw = 4.2 + hash2d(k, tx + ty) * 2.5;
            const rh = 3.2 + hash2d(tx + k, ty) * 2.0;
            ctx.fillStyle = '#9c7c5c';
            ctx.beginPath();
            ctx.ellipse(sx, sy + 0.8, rw * 0.5, rh * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = k === 0 ? '#ede3cd' : '#dfd2b5';
            ctx.beginPath();
            ctx.ellipse(sx, sy, rw * 0.5, rh * 0.5, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (g === TileId.PLAZA_TILE) {
          ctx.fillStyle = '#9da89f';
          ctx.fillRect(x, y, ts, ts);
          // Cream flagstone slabs with organic rounded corners
          const tone = (tx + ty) % 2 === 0 ? '#ece3cf' : '#e0d6be';
          ctx.fillStyle = tone;
          ctx.beginPath();
          ctx.roundRect(x + 0.8, y + 0.8, ts - 1.6, ts - 1.6, 2.5);
          ctx.fill();
          if (hash2d(tx * 3, ty * 5) > 0.72) {
            ctx.fillStyle = 'rgba(95, 148, 86, 0.38)';
            ctx.beginPath();
            ctx.arc(x + 2.5, y + ts - 2.5, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (g === TileId.GARDEN_SOIL) {
          ctx.fillStyle = '#734a39';
          ctx.beginPath();
          ctx.roundRect(x + 1, y + 1, ts - 2, ts - 2, 4);
          ctx.fill();
          ctx.fillStyle = '#5c392b';
          for (let k = 0; k < 4; k++) {
            ctx.beginPath();
            ctx.arc(x + 4 + k * 2.5, y + 5 + (k % 2) * 5, 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (g === TileId.LEDGE_SOUTH) {
          // Rocky terraced ledge facing South
          ctx.fillStyle = 'rgba(20, 42, 34, 0.35)';
          ctx.fillRect(x, y + 12, ts, 4);
          ctx.fillStyle = '#6e6562';
          ctx.fillRect(x, y + 6, ts, 8);
          ctx.fillStyle = '#8b7f78';
          ctx.fillRect(x + 1, y + 7, ts - 2, 4);
          // Lush overhanging grass lip
          ctx.fillStyle = '#6db357';
          ctx.beginPath();
          ctx.roundRect(x, y, ts, 8, [0, 0, 3, 3]);
          ctx.fill();
          ctx.fillStyle = '#9fd16f';
          ctx.fillRect(x, y + 5, ts, 2);
        } else if (g === TileId.LEDGE_EAST) {
          // Rocky terraced ledge facing East
          ctx.fillStyle = 'rgba(20, 42, 34, 0.35)';
          ctx.fillRect(x + 12, y, 4, ts);
          ctx.fillStyle = '#6e6562';
          ctx.fillRect(x + 6, y, 8, ts);
          ctx.fillStyle = '#8b7f78';
          ctx.fillRect(x + 7, y + 1, 4, ts - 2);
          ctx.fillStyle = '#6db357';
          ctx.fillRect(x, y, 8, ts);
          ctx.fillStyle = '#9fd16f';
          ctx.fillRect(x + 5, y, 2, ts);
        } else if (g === TileId.WOOD_BRIDGE) {
          // Soft bank shadow underneath bridge
          ctx.fillStyle = '#185b82';
          ctx.fillRect(x, y, ts, ts);
          // Warm oak planks
          ctx.fillStyle = '#8b5e42';
          ctx.fillRect(x, y + 1, ts, ts - 2);
          for (let py = 2; py < ts - 2; py += 4) {
            ctx.fillStyle = '#b98965';
            ctx.beginPath();
            ctx.roundRect(x + 0.5, y + py, ts - 1, 3, 1);
            ctx.fill();
            ctx.fillStyle = '#6d4c3d';
            ctx.fillRect(x + 2, y + py + 1, 1, 1);
            ctx.fillRect(x + ts - 3, y + py + 1, 1, 1);
          }
          // Top/Bottom wooden railing edge
          ctx.fillStyle = '#5c3b2c';
          ctx.fillRect(x, y, ts, 2);
          ctx.fillRect(x, y + ts - 2, ts, 2);
        }
      }
    }
  }

  private renderCrystalStream(
    ctx: CanvasRenderingContext2D,
    map: MapConfig,
    camX: number,
    camY: number,
    windTime: number,
    wind?: WindField
  ): void {
    const ts = map.tileSize;
    for (let i = 0; i < this.streamTiles.length; i++) {
      const st = this.streamTiles[i];
      const wx = st.tx * ts;
      const wy = st.ty * ts;
      if (
        wx + ts < camX - 16 ||
        wx > camX + WORLD_VIEW_W + 16 ||
        wy + ts < camY - 16 ||
        wy > camY + WORLD_VIEW_H + 16
      ) {
        continue;
      }

      // Sandy banks ONLY on land-adjacent outer edges so multi-tile stream flows seamlessly!
      if (st.hasReedsLeft || map.layers.ground[st.ty * map.width + Math.max(0, st.tx - 1)] !== TileId.WATER_STREAM) {
        ctx.fillStyle = '#d4be92';
        ctx.fillRect(wx - 1.5, wy, 3, ts);
      }
      if (st.hasReedsRight || map.layers.ground[st.ty * map.width + Math.min(map.width - 1, st.tx + 1)] !== TileId.WATER_STREAM) {
        ctx.fillStyle = '#d4be92';
        ctx.fillRect(wx + ts - 1.5, wy, 3, ts);
      }

      const waterGrad = ctx.createLinearGradient(wx, wy, wx + ts, wy);
      waterGrad.addColorStop(0, st.hasReedsLeft ? '#2e9fc4' : '#2088b2');
      waterGrad.addColorStop(0.5, '#1d7aa6');
      waterGrad.addColorStop(1, st.hasReedsRight ? '#2e9fc4' : '#2088b2');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(wx, wy, ts + 0.5, ts + 0.5);

      // Visible submerged riverbed pebbles
      for (let p = 0; p < 3; p++) {
        const px = wx + 3.5 + hash2d(st.tx * 7 + p, st.ty) * 9;
        const py = wy + 3.5 + hash2d(st.tx, st.ty * 9 + p) * 9;
        ctx.fillStyle = p === 0 ? 'rgba(218, 200, 168, 0.42)' : 'rgba(22, 66, 98, 0.45)';
        ctx.beginPath();
        ctx.ellipse(px, py, 2.2, 1.5, p * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flowing sunlight caustic ripples
      const flowY = ((windTime * 11 + st.ty * 5 + st.tx * 3) % ts) + wy;
      ctx.strokeStyle = 'rgba(223, 248, 255, 0.52)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(wx + 3, flowY);
      ctx.quadraticCurveTo(wx + ts * 0.5, flowY + 1.5, wx + ts - 3, flowY);
      ctx.stroke();

      // Foam edge only along outer shoreline
      ctx.fillStyle = 'rgba(223, 248, 255, 0.45)';
      if (map.layers.ground[st.ty * map.width + Math.max(0, st.tx - 1)] !== TileId.WATER_STREAM) {
        ctx.fillRect(wx + 0.5, wy, 1.1, ts);
      }
      if (map.layers.ground[st.ty * map.width + Math.min(map.width - 1, st.tx + 1)] !== TileId.WATER_STREAM) {
        ctx.fillRect(wx + ts - 1.6, wy, 1.1, ts);
      }

      // If this is the jumpable STREAM_GAP tile (29, 21), draw mossy stepping stones + gentle ripples
      if (st.isGap) {
        const rippleR = 5.5 + Math.sin(windTime * 3.2) * 1.2;
        ctx.strokeStyle = 'rgba(223, 248, 255, 0.65)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(wx + 8, wy + 8, rippleR, rippleR * 0.6, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#7e8e85';
        ctx.beginPath();
        ctx.ellipse(wx + 8, wy + 8.5, 5.2, 3.8, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c8d1c7';
        ctx.beginPath();
        ctx.ellipse(wx + 7.5, wy + 7.6, 4.2, 2.8, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#72b05b';
        ctx.beginPath();
        ctx.arc(wx + 9.5, wy + 7.2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (st.hasLilypad) {
        const lx = wx + 8 + Math.sin(windTime * 1.4 + st.ty) * 0.9;
        const ly = wy + 8 + Math.cos(windTime * 1.1 + st.tx) * 0.6;
        ctx.fillStyle = '#4a9352';
        ctx.beginPath();
        ctx.arc(lx, ly, 3.1, 0.2, Math.PI * 1.9);
        ctx.lineTo(lx, ly);
        ctx.fill();
        ctx.fillStyle = '#f48c94';
        ctx.beginPath();
        ctx.arc(lx - 0.8, ly - 0.5, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Swaying riverside reeds
      if (st.hasReedsLeft) {
        this.drawReedCluster(ctx, wx + 1, wy + 12, windTime, wind);
      }
      if (st.hasReedsRight) {
        this.drawReedCluster(ctx, wx + ts - 1, wy + 10, windTime + 1.2, wind);
      }
    }
  }

  private drawReedCluster(
    ctx: CanvasRenderingContext2D,
    bx: number,
    by: number,
    windTime: number,
    wind?: WindField
  ): void {
    const sway = (wind ? wind.sampleTreeSway(bx, by) : Math.sin(windTime * 2)) * 2.4;
    ctx.strokeStyle = '#38764a';
    ctx.lineWidth = 0.9;
    ctx.lineCap = 'round';
    for (let r = -1; r <= 1; r++) {
      ctx.beginPath();
      ctx.moveTo(bx + r * 1.5, by);
      ctx.quadraticCurveTo(bx + r * 1.8 + sway * 0.5, by - 4, bx + r * 2.2 + sway, by - 7.5);
      ctx.stroke();
    }
  }

  private renderLivingFoliage(
    ctx: CanvasRenderingContext2D,
    player: RenderablePlayerState,
    camX: number,
    camY: number,
    windTime: number,
    wind?: WindField
  ): void {
    ctx.lineCap = 'round';
    for (let i = 0; i < this.foliageList.length; i++) {
      const f = this.foliageList[i];
      if (
        f.x < camX - 14 ||
        f.x > camX + WORLD_VIEW_W + 14 ||
        f.y < camY - 14 ||
        f.y > camY + WORLD_VIEW_H + 14
      ) {
        continue;
      }

      const bend = wind
        ? wind.sampleGrassBend(f.x, f.y, player.x, player.y)
        : Math.sin(windTime * 2.1 + f.phase) * 0.45;
      const tipX = bend * 3.8;

      // Draw swaying grass blades
      for (let b = 0; b < f.blades; b++) {
        const offset = (b - (f.blades - 1) * 0.5) * 1.8;
        const h = f.height * (b === 1 ? 1.0 : 0.78);
        ctx.strokeStyle = b % 2 === 0 ? '#3a7a47' : '#8ac964';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(f.x + offset, f.y);
        ctx.quadraticCurveTo(
          f.x + offset + tipX * 0.45,
          f.y - h * 0.55,
          f.x + offset * 1.25 + tipX,
          f.y - h
        );
        ctx.stroke();
      }

      if (f.kind !== 'grass') {
        const fx = f.x + tipX * 0.85;
        const fy = f.y - f.height * 0.88;
        const petalColor =
          f.kind === 'blossom' ? '#f48c94' : f.kind === 'lavender' ? '#c9a7eb' : '#ffffff';
        ctx.fillStyle = petalColor;
        for (let p = 0; p < 4; p++) {
          const ang = (Math.PI * 0.5 * p) + f.phase;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(ang) * 1.3, fy + Math.sin(ang) * 1.3, 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#ffe885';
        ctx.beginPath();
        ctx.arc(fx, fy, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private populateAndSortEntities(
    map: MapConfig,
    player: RenderablePlayerState,
    objects: RenderableObjectState[]
  ): void {
    const ts = map.tileSize;
    this.activeSlotCount = 0;

    const pushSlot = (
      kind: EntityKind,
      sortY: number,
      x: number,
      y: number,
      z = 0,
      variant = 0,
      flag = false,
      facing: Direction = 'down',
      animTimer = 0,
      isMoving = false,
      isDashing = false,
      spriteId = ''
    ) => {
      if (this.activeSlotCount >= this.entityPool.length) return;
      const slot = this.entityPool[this.activeSlotCount++];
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
    };

    // Village buildings (multi-tile cozy architecture in starter_village)
    if (map.id === 'starter_village') {
      pushSlot('cottage', 9 * ts, 8.5 * ts, 8.8 * ts);
      pushSlot('lab', 9 * ts, 20 * ts, 8.8 * ts);
    }

    for (let i = 0; i < this.treeTiles.length; i++) {
      const t = this.treeTiles[i];
      pushSlot('tree', (t.ty + 1) * ts, t.tx * ts + 8, t.ty * ts + 13, 0, (t.tx * 7 + t.ty) % 3);
    }

    for (let i = 0; i < this.decorTiles.length; i++) {
      const d = this.decorTiles[i];
      const wx = d.tx * ts + 8;
      const wy = d.ty * ts + 12;
      if (d.tileId === TileId.BOULDER) pushSlot('boulder', wy + 2, wx, wy);
      else if (d.tileId === TileId.WOOD_FENCE) pushSlot('fence', wy + 2, wx, wy);
      else if (d.tileId === TileId.LANTERN_POST) pushSlot('lantern', wy + 2, wx, wy);
      else if (d.tileId === TileId.WOOD_BENCH) pushSlot('bench', wy + 2, wx, wy);
    }

    for (let i = 0; i < this.archPositions.length; i++) {
      const a = this.archPositions[i];
      pushSlot('arch', (a.ty + 3) * ts, a.tx * ts + 8, (a.ty + 2) * ts);
    }

    for (let i = 0; i < objects.length; i++) {
      const o = objects[i];
      if (o.config.mapId !== map.id || o.config.type === 'rest_bench') continue;
      const wx = o.config.x * ts + 8;
      const wy = o.config.y * ts + 12;
      if (o.config.type === 'mystery_block') {
        pushSlot(
          'relic',
          wy + 3,
          wx,
          wy,
          (o.config.elevationZ ?? 10) + o.bounceOffsetZ,
          i,
          o.opened
        );
      } else if (o.config.type === 'signpost') {
        pushSlot('signpost', wy + 2, wx, wy);
      }
    }

    for (let i = 0; i < map.npcs.length; i++) {
      const npc = map.npcs[i];
      const wx = npc.x * ts + 8;
      const wy = npc.y * ts + 14;
      pushSlot('npc', wy, wx, wy, 0, i, false, npc.facing, this.elapsedSec, false, false, npc.spriteId);
    }

    pushSlot(
      'player',
      player.y,
      player.x,
      player.y,
      player.z,
      0,
      false,
      player.facing,
      player.walkAnimTimer,
      player.isMoving,
      player.isDashing,
      'player'
    );

    this.activeSlotsView.length = this.activeSlotCount;
    for (let i = 0; i < this.activeSlotCount; i++) {
      this.activeSlotsView[i] = this.entityPool[i];
    }
    this.activeSlotsView.sort((a, b) => a.sortY - b.sortY);
  }

  private renderSortedEntities(
    ctx: CanvasRenderingContext2D,
    player: RenderablePlayerState,
    windTime: number,
    wind?: WindField
  ): void {
    for (let i = 0; i < this.activeSlotsView.length; i++) {
      const s = this.activeSlotsView[i];
      switch (s.kind) {
        case 'tree':
          this.drawCozyTree(ctx, s.x, s.y, s.variant, windTime, wind);
          break;
        case 'cottage':
          this.drawPlayerCottage(ctx, s.x, s.y, player);
          break;
        case 'lab':
          this.drawResearchLab(ctx, s.x, s.y, player, windTime);
          break;
        case 'boulder':
          this.drawMossyBoulder(ctx, s.x, s.y);
          break;
        case 'fence':
          this.drawWoodenFence(ctx, s.x, s.y);
          break;
        case 'lantern':
          this.drawGardenLantern(ctx, s.x, s.y, windTime);
          break;
        case 'bench':
          this.drawRiversideBench(ctx, s.x, s.y);
          break;
        case 'signpost':
          this.drawWoodenSignpost(ctx, s.x, s.y);
          break;
        case 'relic':
          this.drawAncientRelic(ctx, s.x, s.y, s.z, s.flag, s.variant, windTime);
          break;
        case 'arch':
          this.drawEastGateArch(ctx, s.x, s.y);
          break;
        case 'npc':
          this.drawIllustratedCharacter(
            ctx,
            s.x,
            s.y,
            0,
            s.facing,
            false,
            false,
            windTime,
            s.spriteId,
            wind
          );
          break;
        case 'player':
          this.drawIllustratedCharacter(
            ctx,
            s.x,
            s.y,
            s.z,
            s.facing,
            s.isMoving,
            s.isDashing,
            s.animTimer,
            'player',
            wind
          );
          break;
      }
    }
  }

  private drawCozyTree(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    variant: number,
    windTime: number,
    wind?: WindField
  ): void {
    const sway = (wind ? wind.sampleTreeSway(x, y, variant) : Math.sin(windTime + x)) * 1.45;

    // Dappled soft leaf shadow on grass
    ctx.fillStyle = 'rgba(24, 52, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + sway * 0.4, y + 1.5, 11.5, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm textured oak trunk
    ctx.fillStyle = '#5c3c2e';
    ctx.beginPath();
    ctx.moveTo(x - 3.6, y + 1);
    ctx.quadraticCurveTo(x - 2.4, y - 6, x - 2.2, y - 12);
    ctx.lineTo(x + 2.2, y - 12);
    ctx.quadraticCurveTo(x + 2.4, y - 6, x + 3.8, y + 1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#8b6248';
    ctx.fillRect(x - 1.2, y - 10, 1.4, 9);

    // Layered botanical canopy breathing with wind
    const cy = y - 16;
    ctx.fillStyle = '#255241';
    ctx.beginPath();
    ctx.arc(x - 5 + sway * 0.6, cy + 3, 7.2, 0, Math.PI * 2);
    ctx.arc(x + 5.5 + sway * 0.6, cy + 3, 7.0, 0, Math.PI * 2);
    ctx.arc(x + sway * 0.7, cy - 3, 8.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = variant === 1 ? '#4f9154' : '#3e7d4b';
    ctx.beginPath();
    ctx.arc(x - 4.2 + sway * 0.9, cy + 1.2, 6.2, 0, Math.PI * 2);
    ctx.arc(x + 4.5 + sway * 0.9, cy + 1.4, 6.0, 0, Math.PI * 2);
    ctx.arc(x + sway, cy - 4.2, 7.2, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit crown highlights
    ctx.fillStyle = '#8ecf6a';
    ctx.beginPath();
    ctx.arc(x - 1.5 + sway * 1.1, cy - 6.2, 4.4, 0, Math.PI * 2);
    ctx.arc(x + 3.2 + sway * 1.0, cy - 3.2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    if (variant === 2) {
      // Subtle blossoms in tree canopy
      ctx.fillStyle = '#f48c94';
      ctx.beginPath();
      ctx.arc(x - 3 + sway, cy - 2, 1.2, 0, Math.PI * 2);
      ctx.arc(x + 4 + sway, cy - 4, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPlayerCottage(
    ctx: CanvasRenderingContext2D,
    cx: number,
    by: number,
    player: RenderablePlayerState
  ): void {
    const w = 78;
    const h = 44;
    const left = cx - w / 2;
    const top = by - h;
    const behind = player.y < by - 26 && Math.abs(player.x - cx) < 42;

    ctx.save();
    if (behind) ctx.globalAlpha = 0.62;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(24, 52, 42, 0.3)';
    ctx.beginPath();
    ctx.roundRect(left - 2, by - 4, w + 4, 9, 4);
    ctx.fill();

    // Cream plaster walls with warm oak timber beams
    ctx.fillStyle = '#f2e8d4';
    ctx.strokeStyle = '#5c3c2e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(left, top + 10, w, h - 10, 3);
    ctx.fill();
    ctx.stroke();

    // Stone chimney on upper right roof
    ctx.fillStyle = '#8b7f78';
    ctx.strokeStyle = '#473e3c';
    ctx.beginPath();
    ctx.roundRect(left + 58, top - 14, 10, 18, 1.5);
    ctx.fill();
    ctx.stroke();

    // Warm terracotta shingled roof
    const roofGrad = ctx.createLinearGradient(left, top - 16, left, top + 18);
    roofGrad.addColorStop(0, '#d96b43');
    roofGrad.addColorStop(1, '#a94235');
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(left - 5, top + 14);
    ctx.lineTo(left + 8, top - 12);
    ctx.lineTo(left + w - 8, top - 12);
    ctx.lineTo(left + w + 5, top + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5c2820';
    ctx.stroke();

    // Shingle wave lines
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.35)';
    ctx.lineWidth = 0.8;
    for (let ry = top - 5; ry <= top + 8; ry += 6) {
      ctx.beginPath();
      ctx.moveTo(left + 5, ry);
      ctx.lineTo(left + w - 5, ry);
      ctx.stroke();
    }

    // Arched oak front door
    ctx.fillStyle = '#8b5e42';
    ctx.strokeStyle = '#472d21';
    ctx.beginPath();
    ctx.roundRect(cx - 7, by - 19, 14, 19, [6, 6, 0, 0]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe885';
    ctx.beginPath();
    ctx.arc(cx + 3.5, by - 9, 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Sunlit cozy windows with flower boxes
    for (const wx of [left + 11, left + w - 25]) {
      ctx.fillStyle = '#ffe885';
      ctx.strokeStyle = '#5c3c2e';
      ctx.beginPath();
      ctx.roundRect(wx, by - 22, 14, 11, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#6d4c3d';
      ctx.fillRect(wx - 1, by - 11, 16, 3);
      ctx.fillStyle = '#f48c94';
      ctx.beginPath();
      ctx.arc(wx + 3, by - 11.5, 1.8, 0, Math.PI * 2);
      ctx.arc(wx + 8, by - 11.5, 1.8, 0, Math.PI * 2);
      ctx.arc(wx + 12, by - 11.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawResearchLab(
    ctx: CanvasRenderingContext2D,
    cx: number,
    by: number,
    player: RenderablePlayerState,
    windTime: number
  ): void {
    const w = 124;
    const h = 48;
    const left = cx - w / 2;
    const top = by - h;
    const behind = player.y < by - 28 && Math.abs(player.x - cx) < 64;

    ctx.save();
    if (behind) ctx.globalAlpha = 0.62;

    // Ground shadow
    ctx.fillStyle = 'rgba(24, 52, 42, 0.28)';
    ctx.beginPath();
    ctx.roundRect(left - 2, by - 4, w + 4, 9, 4);
    ctx.fill();

    // Bright limestone facade
    ctx.fillStyle = '#ebe8dc';
    ctx.strokeStyle = '#52686e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(left, top + 8, w, h - 8, 4);
    ctx.fill();
    ctx.stroke();

    // Azure crystal dome roof
    const domeGrad = ctx.createLinearGradient(left, top - 22, left, top + 14);
    domeGrad.addColorStop(0, '#5ecbe0');
    domeGrad.addColorStop(1, '#1d6f96');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.moveTo(left - 4, top + 12);
    ctx.quadraticCurveTo(cx, top - 34, left + w + 4, top + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#194964';
    ctx.stroke();

    // Glowing Aether spire crystal on apex
    const pulse = 0.65 + Math.sin(windTime * 2.5) * 0.25;
    ctx.fillStyle = `rgba(111, 211, 232, ${(pulse * 0.4).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, top - 16, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dff8ff';
    ctx.beginPath();
    ctx.moveTo(cx, top - 23);
    ctx.lineTo(cx + 4, top - 16);
    ctx.lineTo(cx, top - 10);
    ctx.lineTo(cx - 4, top - 16);
    ctx.closePath();
    ctx.fill();

    // Double glass archway entrance
    ctx.fillStyle = '#9fe7f5';
    ctx.strokeStyle = '#315463';
    ctx.beginPath();
    ctx.roundRect(cx - 14, by - 22, 28, 22, [8, 8, 0, 0]);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, by - 22);
    ctx.lineTo(cx, by);
    ctx.stroke();

    // Lab panorama windows
    for (const wx of [left + 12, left + 31, left + w - 45, left + w - 26]) {
      ctx.fillStyle = '#8ad8eb';
      ctx.strokeStyle = '#486069';
      ctx.beginPath();
      ctx.roundRect(wx, by - 24, 13, 13, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(wx + 2, by - 22, 3, 8);
    }

    ctx.restore();
  }

  private drawMossyBoulder(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = 'rgba(24, 52, 42, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 7.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#6c7775';
    ctx.beginPath();
    ctx.ellipse(x, y - 3.5, 6.8, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#9faaa4';
    ctx.beginPath();
    ctx.ellipse(x - 1.2, y - 5, 4.5, 3.1, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#72b05b';
    ctx.beginPath();
    ctx.arc(x + 2.8, y - 5.2, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawWoodenFence(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = 'rgba(24, 52, 42, 0.22)';
    ctx.fillRect(x - 7, y, 14, 2.5);

    ctx.fillStyle = '#8b5e42';
    ctx.fillRect(x - 8, y - 7, 16, 2);
    ctx.fillRect(x - 8, y - 3.5, 16, 2);

    ctx.fillStyle = '#a97c5b';
    ctx.strokeStyle = '#4e3325';
    ctx.lineWidth = 0.8;
    for (const px of [x - 5.5, x + 2.5]) {
      ctx.beginPath();
      ctx.roundRect(px, y - 10, 3, 11, 1);
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawGardenLantern(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    windTime: number
  ): void {
    ctx.fillStyle = 'rgba(24, 52, 42, 0.26)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 4.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#473a35';
    ctx.fillRect(x - 1.2, y - 12, 2.4, 13);

    const glow = 0.85 + Math.sin(windTime * 4 + x) * 0.15;
    ctx.fillStyle = `rgba(255, 232, 133, ${(0.28 * glow).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(x, y - 14, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffe885';
    ctx.strokeStyle = '#473a35';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(x - 2.8, y - 17, 5.6, 5.5, 1.5);
    ctx.fill();
    ctx.stroke();
  }

  private drawRiversideBench(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = 'rgba(24, 52, 42, 0.25)';
    ctx.beginPath();
    ctx.roundRect(x - 8, y - 1, 16, 4, 2);
    ctx.fill();

    ctx.fillStyle = '#5c3c2e';
    ctx.fillRect(x - 6, y - 3, 2, 4);
    ctx.fillRect(x + 4, y - 3, 2, 4);

    ctx.fillStyle = '#b98965';
    ctx.strokeStyle = '#472d21';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(x - 7.5, y - 9, 15, 4, 1);
    ctx.roundRect(x - 8, y - 5, 16, 3.2, 1);
    ctx.fill();
    ctx.stroke();
  }

  private drawWoodenSignpost(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = 'rgba(24, 52, 42, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 4.5, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#6d4c3d';
    ctx.fillRect(x - 1.4, y - 6, 2.8, 7);

    ctx.fillStyle = '#c49368';
    ctx.strokeStyle = '#4e3325';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.roundRect(x - 6.8, y - 14, 13.6, 8.5, 1.8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5ecd9';
    ctx.fillRect(x - 4.5, y - 11.5, 9, 1.2);
    ctx.fillRect(x - 4.5, y - 9, 6.5, 1.2);
  }

  private drawAncientRelic(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    elevZ: number,
    opened: boolean,
    variant: number,
    windTime: number
  ): void {
    // Mossy stone pedestal
    ctx.fillStyle = 'rgba(24, 52, 42, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 7.2, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#75827c';
    ctx.beginPath();
    ctx.ellipse(x, y - 1, 6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    const hover = opened ? 0 : Math.sin(windTime * 3.1 + variant) * 1.8;
    const cy = y - elevZ - hover;

    if (!opened) {
      // Soft amber spirit aura
      const glowGrad = ctx.createRadialGradient(x, cy, 1.5, x, cy, 13);
      glowGrad.addColorStop(0, 'rgba(255, 232, 133, 0.55)');
      glowGrad.addColorStop(1, 'rgba(244, 162, 54, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(x, cy, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating faceted Runic Crystal Stone
    ctx.fillStyle = opened ? '#6c7a74' : '#8b9991';
    ctx.strokeStyle = '#293534';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, cy - 8.5);
    ctx.lineTo(x + 6.5, cy - 1.5);
    ctx.lineTo(x + 4.8, cy + 5.5);
    ctx.lineTo(x - 4.8, cy + 5.5);
    ctx.lineTo(x - 6.5, cy - 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Moss & glowing center rune
    ctx.fillStyle = '#72b05b';
    ctx.beginPath();
    ctx.arc(x + 3.5, cy + 3.2, 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = opened ? '#98a69e' : '#ffe885';
    ctx.beginPath();
    ctx.moveTo(x, cy - 4);
    ctx.lineTo(x + 2.8, cy);
    ctx.lineTo(x, cy + 3.5);
    ctx.lineTo(x - 2.8, cy);
    ctx.closePath();
    ctx.fill();

    if (!opened) {
      // 3 Orbiting firefly motes
      ctx.fillStyle = '#ffffff';
      for (let m = 0; m < 3; m++) {
        const ang = windTime * 2.2 + (Math.PI * 2 * m) / 3 + variant;
        ctx.beginPath();
        ctx.arc(x + Math.cos(ang) * 9, cy + Math.sin(ang) * 4.5, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawEastGateArch(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = '#6d4c3d';
    ctx.strokeStyle = '#3b2820';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 42, 12, 6, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f4a236';
    ctx.fillRect(x - 4, y - 40, 8, 2);
  }

  private drawIllustratedCharacter(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    z: number,
    facing: Direction,
    isMoving: boolean,
    isDashing: boolean,
    animTimer: number,
    spriteId: string,
    wind?: WindField
  ): void {
    const isPlayer = spriteId === 'player';
    const pal = isPlayer
      ? {
          hair: '#2f3542',
          tunic: '#2489b5',
          tunicDark: '#16537e',
          scarf: '#f4a236',
          skin: '#f7d8bc'
        }
      : (NPC_PALETTES[spriteId] ?? NPC_PALETTES.npc_professor);

    // 1. Soft ground shadow scaling cleanly with Z height
    const shadowScale = Math.max(0.45, 1 - z / 28);
    ctx.fillStyle = `rgba(24, 52, 42, ${(0.34 * shadowScale).toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, 6.2 * shadowScale, 2.7 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    const bob = isMoving ? Math.abs(Math.sin(animTimer * (isDashing ? 14 : 9))) * 1.4 : Math.sin(this.elapsedSec * 2.4) * 0.35;
    const stride = isMoving ? Math.sin(animTimer * (isDashing ? 14 : 9)) * 2.4 : 0;
    const stretchY = z > 1 ? 1.07 : 1;
    const stretchX = z > 1 ? 0.94 : 1;

    ctx.save();
    ctx.translate(x, y - z);
    ctx.scale(stretchX, stretchY);

    // 2. Boots / Walking legs
    ctx.fillStyle = '#3b2820';
    ctx.beginPath();
    ctx.ellipse(-2.3, -1.2 + (stride > 0 ? -stride * 0.45 : 0), 1.9, 1.5, 0, 0, Math.PI * 2);
    ctx.ellipse(2.3, -1.2 + (stride < 0 ? stride * 0.45 : 0), 1.9, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3. Flowing scarf tail behind character (responds to WindField & Dash speed!)
    const gust = wind ? wind.getGlobalGust() : Math.sin(this.elapsedSec * 2);
    const scarfDir =
      facing === 'right' ? -1 : facing === 'left' ? 1 : gust >= 0 ? 1 : -1;
    const scarfLen = isDashing ? 8.5 : isMoving ? 6.2 : 4.2;
    const flutter = Math.sin(this.elapsedSec * (isDashing ? 15 : 6) + x * 0.1) * 1.8;
    ctx.strokeStyle = pal.scarf;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -10.5 - bob);
    ctx.quadraticCurveTo(
      scarfDir * scarfLen * 0.55,
      -10.5 - bob + flutter * 0.5,
      scarfDir * scarfLen + gust * 1.5,
      -9 - bob + flutter
    );
    ctx.stroke();

    // 4. Tunic & Arms
    ctx.fillStyle = pal.tunic;
    ctx.strokeStyle = '#1f292d';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.roundRect(-4.6, -11.5 - bob, 9.2, 8.6, 3);
    ctx.fill();
    ctx.stroke();

    // Tunic hem & scarf collar
    ctx.fillStyle = pal.tunicDark;
    ctx.fillRect(-4.2, -5.2 - bob, 8.4, 2);
    ctx.fillStyle = pal.scarf;
    ctx.beginPath();
    ctx.roundRect(-4.4, -12 - bob, 8.8, 2.8, 1.4);
    ctx.fill();

    // Arms swinging naturally
    ctx.fillStyle = pal.tunic;
    ctx.beginPath();
    ctx.ellipse(-5.4, -8.5 - bob + stride * 0.35, 1.5, 2.5, 0.15, 0, Math.PI * 2);
    ctx.ellipse(5.4, -8.5 - bob - stride * 0.35, 1.5, 2.5, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // 5. Expressive Head & Layered Hair
    const headY = -16.8 - bob;
    ctx.fillStyle = pal.skin;
    ctx.strokeStyle = '#1f292d';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, headY, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair cap & bangs
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    if (facing === 'up') {
      ctx.arc(0, headY, 5.6, 0, Math.PI * 2);
    } else {
      ctx.arc(0, headY - 1.2, 5.6, Math.PI * 0.92, Math.PI * 2.08);
      ctx.quadraticCurveTo(3.2, headY - 1.8, 0, headY - 3.2);
      ctx.quadraticCurveTo(-3.2, headY - 1.8, -5.4, headY - 0.5);
    }
    ctx.fill();
    ctx.stroke();

    // Eyes (with periodic natural blink!)
    const blinking = Math.sin(this.elapsedSec * 1.3 + x * 0.05) > 0.965;
    if (facing !== 'up') {
      const lookX = facing === 'left' ? -1.4 : facing === 'right' ? 1.4 : 0;
      ctx.fillStyle = '#1f292d';
      if (blinking) {
        ctx.fillRect(-2.6 + lookX, headY + 0.5, 1.6, 0.6);
        ctx.fillRect(1.0 + lookX, headY + 0.5, 1.6, 0.6);
      } else {
        ctx.beginPath();
        ctx.arc(-1.9 + lookX, headY + 0.5, 0.95, 0, Math.PI * 2);
        ctx.arc(1.9 + lookX, headY + 0.5, 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2.2 + lookX, headY - 0.1, 0.6, 0.6);
        ctx.fillRect(1.6 + lookX, headY - 0.1, 0.6, 0.6);
      }

      // Cozy rosy cheeks
      ctx.fillStyle = 'rgba(244, 140, 148, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-3.1 + lookX * 0.5, headY + 2.1, 1.0, 0.6, 0, 0, Math.PI * 2);
      ctx.ellipse(3.1 + lookX * 0.5, headY + 2.1, 1.0, 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D, particles: ParticlePool): void {
    for (let i = 0; i < particles.slots.length; i++) {
      const p = particles.slots[i];
      if (!p.active) continue;
      const ratio = p.life / p.maxLife;
      const alpha = p.kind === 'smoke' ? (1 - ratio) * 0.42 : Math.max(0, 1 - ratio);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;

      if (p.kind === 'petal' || p.kind === 'leaf') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.life * 2.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.9, p.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  private renderAtmosphere(
    ctx: CanvasRenderingContext2D,
    map: MapConfig,
    camX: number,
    camY: number,
    windTime: number
  ): void {
    // 1. Diagonal warm sunlit rays drifting lazily across the valley
    const sunShift = Math.sin(windTime * 0.35) * 14;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 240, 175, 0.065)';
    for (let b = 0; b < 3; b++) {
      const bx = camX + 60 + b * 155 + sunShift;
      ctx.beginPath();
      ctx.moveTo(bx, camY - 10);
      ctx.lineTo(bx + 54, camY - 10);
      ctx.lineTo(bx - 42, camY + WORLD_VIEW_H + 10);
      ctx.lineTo(bx - 96, camY + WORLD_VIEW_H + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. Soft golden morning warmth at top-left edge
    const sunGrad = ctx.createRadialGradient(camX + 60, camY + 30, 10, camX + 95, camY + 55, 260);
    sunGrad.addColorStop(0, 'rgba(255, 232, 133, 0.14)');
    sunGrad.addColorStop(1, 'rgba(244, 162, 54, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(camX, camY, WORLD_VIEW_W, WORLD_VIEW_H);

    // Keep map param referenced cleanly
    void map;
  }
}
