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

interface YSortableDrawItem {
  sortY: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

const NPC_ROW_MAP: Record<string, number> = {
  npc_professor: 4,
  npc_scout: 5,
  npc_architect: 6,
  npc_elder: 7
};

const DIR_INDEX: Record<Direction, number> = {
  down: 0,
  up: 1,
  left: 2,
  right: 3
};

export class WorldRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly assets: SpriteAssets;
  private elapsedSec = 0;
  private readonly drawList: YSortableDrawItem[] = [];

  constructor(canvas: HTMLCanvasElement, assets: SpriteAssets) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.assets = assets;
  }

  render(
    dtSeconds: number,
    map: MapConfig,
    player: RenderablePlayerState,
    objects: RenderableObjectState[],
    camera: Camera2D,
    particles: ParticlePool,
    transition: TransitionController
  ): void {
    this.elapsedSec += dtSeconds;
    const ctx = this.ctx;
    ctx.imageSmoothingEnabled = false;

    const camX = camera.renderX();
    const camY = camera.renderY();
    const ts = map.tileSize;

    const minTileX = Math.max(0, Math.floor(camX / ts) - 1);
    const maxTileX = Math.min(map.width - 1, Math.ceil((camX + camera.viewportWidth) / ts) + 1);
    const minTileY = Math.max(0, Math.floor(camY / ts) - 1);
    const maxTileY = Math.min(map.height - 1, Math.ceil((camY + camera.viewportHeight) / ts) + 1);

    const waterFrames = [4, 24, 25, 26];
    const flowerFrames = [10, 27, 28];
    const waterSlot = waterFrames[Math.floor(this.elapsedSec * 5) % waterFrames.length];
    const flowerSlot = flowerFrames[Math.floor(this.elapsedSec * 3.5) % flowerFrames.length];

    // 1. Ground & Base Decor Layer
    for (let ty = minTileY; ty <= maxTileY; ty++) {
      for (let tx = minTileX; tx <= maxTileX; tx++) {
        const i = ty * map.width + tx;
        let gId = map.layers.ground[i];
        if (gId === TileId.WATER_STREAM) gId = waterSlot;
        this.drawTile(gId, tx * ts - camX, ty * ts - camY);

        let dId = map.layers.decor[i];
        if (dId !== TileId.NONE) {
          if (dId === TileId.FLOWER_SWAY) dId = flowerSlot;
          this.drawTile(dId, tx * ts - camX, ty * ts - camY);
        }
      }
    }

    // 2. Build Y-Sorted Entities (NPCs, Interactive Objects, Player)
    this.drawList.length = 0;

    for (const objState of objects) {
      const obj = objState.config;
      if (obj.mapId !== map.id || obj.type === 'rest_bench') continue;
      const worldX = obj.x * ts;
      const worldY = obj.y * ts;
      const elev = (obj.elevationZ ?? 0) + objState.bounceOffsetZ;

      this.drawList.push({
        sortY: worldY + ts,
        draw: (c) => {
          const sx = Math.round(worldX - camX);
          const sy = Math.round(worldY - camY);

          if (obj.type === 'mystery_block') {
            // Crisp dynamic ground shadow under floating '?' block
            c.fillStyle = 'rgba(24, 20, 37, 0.34)';
            c.beginPath();
            c.ellipse(sx + 8, sy + 13, 6, 2.5, 0, 0, Math.PI * 2);
            c.fill();

            const floatBob = objState.opened ? 0 : Math.round(Math.sin(this.elapsedSec * 4.5) * 1.4);
            const frameIdx = objState.opened
              ? 4
              : Math.floor(this.elapsedSec * 6) % 4;
            c.drawImage(
              this.assets.objects,
              frameIdx * 16,
              0,
              16,
              16,
              sx,
              Math.round(sy - elev - floatBob),
              16,
              16
            );
          } else if (obj.type === 'signpost') {
            c.drawImage(this.assets.objects, 5 * 16, 0, 16, 16, sx, sy, 16, 16);
          }
        }
      });
    }

    for (const npc of map.npcs) {
      const worldX = npc.x * ts + ts / 2;
      const worldY = npc.y * ts + ts - 2;
      const row = NPC_ROW_MAP[npc.spriteId] ?? 4;
      const col = DIR_INDEX[npc.facing];
      this.drawList.push({
        sortY: worldY,
        draw: (c) => {
          const sx = Math.round(worldX - camX);
          const sy = Math.round(worldY - camY);
          this.drawShadow(c, sx, sy, 0);
          c.drawImage(this.assets.characters, col * 20, row * 24, 20, 24, sx - 10, sy - 22, 20, 24);
        }
      });
    }

    // Player entity
    this.drawList.push({
      sortY: player.y,
      draw: (c) => {
        const sx = Math.round(player.x - camX);
        const sy = Math.round(player.y - camY);
        this.drawShadow(c, sx, sy, player.z);

        const row = DIR_INDEX[player.facing];
        let col = 0;
        if (player.z > 1) {
          col = 5; // jump pose
        } else if (player.isDashing && player.isMoving) {
          col = Math.floor(player.walkAnimTimer * 12) % 2 === 0 ? 4 : 1;
        } else if (player.isMoving) {
          const walkCycle = [0, 1, 2, 3];
          col = walkCycle[Math.floor(player.walkAnimTimer * 8) % 4];
        } else {
          col = Math.floor(this.elapsedSec * 2) % 2 === 0 ? 0 : 2;
        }

        c.drawImage(
          this.assets.characters,
          col * 20,
          row * 24,
          20,
          24,
          sx - 10,
          Math.round(sy - 22 - player.z),
          20,
          24
        );
      }
    });

    this.drawList.sort((a, b) => a.sortY - b.sortY);
    for (let i = 0; i < this.drawList.length; i++) {
      this.drawList[i].draw(ctx);
    }

    // 3. Overhead Canopies & Roofs (soft alpha cutout if player walks right behind roof)
    const playerTileX = Math.floor(player.x / ts);
    const playerTileY = Math.floor((player.y - 6) / ts);
    for (let ty = minTileY; ty <= maxTileY; ty++) {
      for (let tx = minTileX; tx <= maxTileX; tx++) {
        const oId = map.layers.overhead[ty * map.width + tx];
        if (oId !== TileId.NONE) {
          const nearBehind =
            Math.abs(tx - playerTileX) <= 1 && Math.abs(ty - playerTileY) <= 1;
          if (nearBehind) ctx.globalAlpha = 0.68;
          this.drawTile(oId, tx * ts - camX, ty * ts - camY);
          if (nearBehind) ctx.globalAlpha = 1;
        }
      }
    }

    // 4. Crisp Pixel Particles
    for (let i = 0; i < particles.slots.length; i++) {
      const p = particles.slots[i];
      if (!p.active) continue;
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - camX), Math.round(p.y - camY), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 5. Warm HD-2D Ambient Sunlight & Lantern Glow
    this.drawAmbientLighting(ctx, map, camX, camY);

    // 6. Iris / Cross-Fade Transition Overlay
    if (transition.isActive()) {
      const cover = transition.getCoverAmount();
      if (transition.getStyle() === 'iris') {
        const fx = Math.round(player.x - camX);
        const fy = Math.round(player.y - 10 - camY);
        const maxRadius = 320;
        const radius = Math.max(0, maxRadius * (1 - cover));
        ctx.save();
        ctx.fillStyle = '#181425';
        ctx.beginPath();
        ctx.rect(0, 0, this.canvas.width, this.canvas.height);
        ctx.arc(fx, fy, radius, 0, Math.PI * 2, true);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(24, 20, 37, ${cover.toFixed(3)})`;
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }
  }

  private drawTile(slot: number, dx: number, dy: number): void {
    const sx = (slot % 16) * 16;
    const sy = Math.floor(slot / 16) * 16;
    this.ctx.drawImage(this.assets.tileset, sx, sy, 16, 16, Math.round(dx), Math.round(dy), 16, 16);
  }

  private drawShadow(ctx: CanvasRenderingContext2D, sx: number, sy: number, z: number): void {
    const scale = Math.max(0.45, 1 - z / 26);
    const alpha = Math.max(0.16, 0.36 * scale);
    ctx.fillStyle = `rgba(24, 20, 37, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 6 * scale, 2.6 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawAmbientLighting(
    ctx: CanvasRenderingContext2D,
    map: MapConfig,
    camX: number,
    camY: number
  ): void {
    // Subtle golden sunbeam corner glow + soft vignette for modern HD-2D feel
    const sunGrad = ctx.createRadialGradient(70, 30, 10, 120, 70, 280);
    sunGrad.addColorStop(0, 'rgba(254, 231, 97, 0.11)');
    sunGrad.addColorStop(1, 'rgba(254, 174, 52, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Warm glow around village lanterns
    const ts = map.tileSize;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.layers.decor[y * map.width + x] === TileId.LANTERN_POST) {
          const lx = x * ts + 8 - camX;
          const ly = y * ts + 5 - camY;
          if (lx > -40 && lx < 520 && ly > -40 && ly < 310) {
            const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 28);
            g.addColorStop(0, 'rgba(254, 231, 97, 0.24)');
            g.addColorStop(1, 'rgba(254, 174, 52, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(lx - 28, ly - 28, 56, 56);
          }
        }
      }
    }
  }
}
