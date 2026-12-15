import {
  CollisionType,
  type MapConfig,
  type MapInteractiveObject,
  type RoamingBehavior,
  type RoamingCreatureRuntime
} from './types';

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

const BEHAVIORS: readonly RoamingBehavior[] = ['wandering', 'foraging', 'resting'];

export class RoamingCreatureSystem {
  private readonly map: MapConfig;
  private states: RoamingCreatureRuntime[];
  private readonly blockedTiles = new Set<number>();
  private rngSeed = 1337;

  constructor(map: MapConfig, mapObjects: readonly MapInteractiveObject[] = []) {
    this.map = map;
    this.rngSeed = hashStr(map.id);
    this.markReservedTiles(mapObjects);
    this.states = this.spawnInitialCreatures();
  }

  private markReservedTiles(mapObjects: readonly MapInteractiveObject[]): void {
    const w = this.map.width;
    // Keep a safe radius around spawn & portals so players are never ambushed upon arrival
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = this.map.spawn.x + dx;
        const ty = this.map.spawn.y + dy;
        if (tx >= 0 && ty >= 0 && tx < w && ty < this.map.height) {
          this.blockedTiles.add(ty * w + tx);
        }
      }
    }
    for (const p of this.map.portals) {
      for (let py = p.y - 1; py <= p.y + p.height; py++) {
        for (let px = p.x - 1; px <= p.x + p.width; px++) {
          if (px >= 0 && py >= 0 && px < w && py < this.map.height) {
            this.blockedTiles.add(py * w + px);
          }
        }
      }
    }
    for (const npc of this.map.npcs) {
      this.blockedTiles.add(npc.y * w + npc.x);
    }
    for (const obj of mapObjects) {
      if (obj.mapId === this.map.id) {
        this.blockedTiles.add(obj.y * w + obj.x);
      }
    }
    if (this.map.decorProps) {
      for (const prop of this.map.decorProps) {
        this.blockedTiles.add(prop.y * w + prop.x);
      }
    }
  }

  private spawnInitialCreatures(): RoamingCreatureRuntime[] {
    const table = this.map.encounterTable;
    if (!table || table.length === 0) return [];

    const candidates: Array<{ x: number; y: number; isGrass: boolean }> = [];
    for (let ty = 2; ty < this.map.height - 2; ty++) {
      for (let tx = 2; tx < this.map.width - 2; tx++) {
        const idx = ty * this.map.width + tx;
        if (this.blockedTiles.has(idx)) continue;
        const col = this.map.layers.collision[idx];
        if (col === CollisionType.TALL_GRASS || col === CollisionType.WALKABLE) {
          candidates.push({ x: tx, y: ty, isGrass: col === CollisionType.TALL_GRASS });
        }
      }
    }
    if (candidates.length === 0) return [];

    // Prioritize Tall Grass spots first, then open meadow/cave tiles with well-spaced spacing
    const grassSpots = candidates.filter((c) => c.isGrass);
    const pool = grassSpots.length >= 4 ? grassSpots : candidates;
    const count = Math.min(pool.length, 5, Math.max(3, table.length));
    const stride = Math.max(1, Math.floor(pool.length / count));
    const ts = this.map.tileSize;
    const chosen: RoamingCreatureRuntime[] = [];

    for (let i = 0; i < count; i++) {
      const spotIdx = Math.min(pool.length - 1, Math.floor(i * stride + stride * 0.4));
      const spot = pool[spotIdx];
      const enc = table[i % table.length];
      const lvl = Math.round((enc.minLevel + enc.maxLevel) / 2);
      const wx = spot.x * ts + ts * 0.5;
      const wy = spot.y * ts + ts * 0.5;

      chosen.push({
        uid: `${this.map.id}_roam_${i}_${enc.speciesId}`,
        speciesId: enc.speciesId,
        level: lvl,
        x: wx,
        y: wy,
        homeX: wx,
        homeY: wy,
        facing: i % 2 === 0 ? 'left' : 'right',
        behavior: BEHAVIORS[i % BEHAVIORS.length],
        temperament: i % 2 === 0 ? 'gentle' : 'corrupted',
        moveTimer: 0.4 + i * 0.3,
        pauseTimer: i === 2 ? 1.2 : 0.3,
        vx: 0,
        vy: 0,
        bobPhase: i * 1.4
      });
    }

    return chosen;
  }

  getStates(): readonly RoamingCreatureRuntime[] {
    return this.states;
  }

  removeCreature(uid: string): void {
    this.states = this.states.filter((c) => c.uid !== uid);
  }

  private nextRand(): number {
    let t = (this.rngSeed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private isWalkablePixel(px: number, py: number): boolean {
    const ts = this.map.tileSize;
    const tx = Math.floor(px / ts);
    const ty = Math.floor(py / ts);
    if (tx < 1 || ty < 1 || tx >= this.map.width - 1 || ty >= this.map.height - 1) return false;
    const col = this.map.layers.collision[ty * this.map.width + tx];
    return col === CollisionType.WALKABLE || col === CollisionType.TALL_GRASS;
  }

  step(dtSeconds: number): void {
    const dt = Math.min(0.05, Math.max(0, dtSeconds));
    for (const c of this.states) {
      c.bobPhase += dt * 3.2;

      if (c.behavior === 'resting') {
        c.vx = 0;
        c.vy = 0;
        c.pauseTimer -= dt;
        if (c.pauseTimer <= 0) {
          c.behavior = 'wandering';
          c.moveTimer = 0.8 + this.nextRand() * 1.2;
          this.pickVelocity(c);
        }
        continue;
      }

      if (c.pauseTimer > 0) {
        c.pauseTimer -= dt;
        c.vx = 0;
        c.vy = 0;
        if (c.pauseTimer <= 0) {
          c.moveTimer = 0.7 + this.nextRand() * 1.1;
          this.pickVelocity(c);
        }
        continue;
      }

      c.moveTimer -= dt;
      const nx = c.x + c.vx * dt;
      const ny = c.y + c.vy * dt;
      const distHome = Math.hypot(nx - c.homeX, ny - c.homeY);

      if (distHome <= 28 && this.isWalkablePixel(nx, ny)) {
        c.x = nx;
        c.y = ny;
      } else {
        // Turn gently back toward home tile
        c.vx = (c.homeX - c.x) * 0.5;
        c.vy = (c.homeY - c.y) * 0.5;
      }

      if (Math.abs(c.vx) > 0.5) {
        c.facing = c.vx < 0 ? 'left' : 'right';
      }

      if (c.moveTimer <= 0) {
        c.pauseTimer = 0.9 + this.nextRand() * 1.6;
        c.behavior = this.nextRand() > 0.7 ? 'resting' : c.behavior;
      }
    }
  }

  private pickVelocity(c: RoamingCreatureRuntime): void {
    const speed = c.behavior === 'foraging' ? 11 : 16;
    const angle = this.nextRand() * Math.PI * 2;
    c.vx = Math.cos(angle) * speed;
    c.vy = Math.sin(angle) * speed;
  }
}
