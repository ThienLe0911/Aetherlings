import { CollisionType, type CritterSpecies, type MapAmbientCritterConfig, type MapConfig } from './types';

export interface AmbientCritterState {
  id: string;
  species: CritterSpecies;
  variant: number;
  homeX: number;
  homeY: number;
  wanderRadius: number;
  x: number;
  y: number;
  facing: 'left' | 'right';
  hopPhase: number;
  hopZ: number;
  targetX: number;
  targetY: number;
  pauseTimer: number;
  seed: number;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 1;
}

function nextRand(state: { seed: number }): number {
  let t = (state.seed += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export class AmbientCritterSystem {
  private readonly map: MapConfig;
  private readonly states: AmbientCritterState[];
  private readonly reservedTiles: Set<number>;

  constructor(map: MapConfig) {
    this.map = map;
    const ts = map.tileSize;
    this.reservedTiles = new Set<number>();

    // Never wander onto east gate portals or stream exit tiles (27..28, 23)
    for (const p of map.portals) {
      for (let py = p.y; py < p.y + p.height; py++) {
        for (let px = p.x; px < p.x + p.width; px++) {
          this.reservedTiles.add(py * map.width + px);
        }
      }
    }
    if (map.id === 'starter_village') {
      this.reservedTiles.add(23 * map.width + 27);
      this.reservedTiles.add(23 * map.width + 28);
    }
    if (map.decorProps) {
      for (const prop of map.decorProps) {
        this.reservedTiles.add(prop.y * map.width + prop.x);
      }
    }

    const configs: MapAmbientCritterConfig[] = map.ambientCritters ?? [];
    this.states = configs.map((cfg, idx) => {
      const cx = (cfg.homeX + 0.5) * ts;
      const cy = (cfg.homeY + 0.5) * ts;
      return {
        id: cfg.id,
        species: cfg.species,
        variant: cfg.variant,
        homeX: cfg.homeX,
        homeY: cfg.homeY,
        wanderRadius: cfg.wanderRadius,
        x: cx,
        y: cy,
        facing: idx % 2 === 0 ? 'right' : 'left',
        hopPhase: (idx * 1.1) % (Math.PI * 2),
        hopZ: 0,
        targetX: cx,
        targetY: cy,
        pauseTimer: 0.4 + idx * 0.25,
        seed: hashSeed(cfg.id)
      };
    });
  }

  getStates(): readonly AmbientCritterState[] {
    return this.states;
  }

  step(dtSeconds: number): void {
    const dt = Math.min(Math.max(dtSeconds, 0), 0.05);
    if (dt === 0 || this.states.length === 0) return;

    const ts = this.map.tileSize;
    const maxStep = 1 / 60;
    let remaining = dt;
    while (remaining > 0) {
      const subDt = Math.min(remaining, maxStep);
      remaining -= subDt;

      for (let i = 0; i < this.states.length; i++) {
        const st = this.states[i];
        st.hopPhase += subDt * (st.species === 'meadow_slime' ? 4.2 : 3.2);

        if (st.pauseTimer > 0) {
          st.pauseTimer -= subDt;
          st.hopZ = 0;
          if (st.pauseTimer <= 0) {
            this.pickNextTarget(st);
          }
          continue;
        }

        const dx = st.targetX - st.x;
        const dy = st.targetY - st.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 0.6) {
          st.x = st.targetX;
          st.y = st.targetY;
          st.hopZ = 0;
          st.pauseTimer = 0.75 + nextRand(st) * 1.3;
          continue;
        }

        if (Math.abs(dx) > 0.15) {
          st.facing = dx >= 0 ? 'right' : 'left';
        }
        const speedPx = st.species === 'meadow_slime' ? 14 : 11;
        const moveDist = Math.min(dist, speedPx * subDt);
        const nx = st.x + (dx / dist) * moveDist;
        const ny = st.y + (dy / dist) * moveDist;

        if (this.isPointAllowed(nx, ny, st)) {
          st.x = nx;
          st.y = ny;
          st.hopZ = Math.abs(Math.sin(st.hopPhase)) * (st.species === 'meadow_slime' ? 2.5 : 1.5);
        } else {
          st.targetX = st.x;
          st.targetY = st.y;
          st.hopZ = 0;
          st.pauseTimer = 0.6;
        }

        // Clamp strictly within tile center home radius
        const homePx = (st.homeX + 0.5) * ts;
        const homePy = (st.homeY + 0.5) * ts;
        const maxPx = st.wanderRadius * ts;
        const dHome = Math.hypot(st.x - homePx, st.y - homePy);
        if (dHome > maxPx) {
          st.x = homePx + ((st.x - homePx) / dHome) * maxPx;
          st.y = homePy + ((st.y - homePy) / dHome) * maxPx;
        }
      }
    }
  }

  private pickNextTarget(st: AmbientCritterState): void {
    const ts = this.map.tileSize;
    const homePx = (st.homeX + 0.5) * ts;
    const homePy = (st.homeY + 0.5) * ts;

    for (let attempt = 0; attempt < 6; attempt++) {
      const angle = nextRand(st) * Math.PI * 2;
      const radiusPx = (0.35 + nextRand(st) * 0.6) * st.wanderRadius * ts;
      const txPx = homePx + Math.cos(angle) * radiusPx;
      const tyPx = homePy + Math.sin(angle) * radiusPx;
      if (this.isPointAllowed(txPx, tyPx, st)) {
        st.targetX = txPx;
        st.targetY = tyPx;
        return;
      }
    }
    st.targetX = homePx;
    st.targetY = homePy;
  }

  private isPointAllowed(px: number, py: number, st: AmbientCritterState): boolean {
    const ts = this.map.tileSize;
    const tx = Math.floor(px / ts);
    const ty = Math.floor(py / ts);
    if (tx < 1 || ty < 1 || tx >= this.map.width - 2 || ty >= this.map.height - 1) {
      return false;
    }
    const idx = ty * this.map.width + tx;
    if (this.reservedTiles.has(idx)) {
      return false;
    }
    if (this.map.layers.collision[idx] !== CollisionType.WALKABLE) {
      return false;
    }
    const distTiles = Math.hypot(px / ts - (st.homeX + 0.5), py / ts - (st.homeY + 0.5));
    return distTiles <= st.wanderRadius + 0.05;
  }
}
