export type ParticleKind =
  | 'petal'
  | 'dust'
  | 'sparkle'
  | 'leaf'
  | 'pollen'
  | 'smoke'
  | 'ember'
  | 'firefly';

export interface ParticleSlot {
  active: boolean;
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export class ParticlePool {
  readonly slots: ParticleSlot[];
  private petalTimer = 0;
  private pollenTimer = 0;

  constructor(capacity = 180) {
    this.slots = Array.from({ length: capacity }, () => ({
      active: false,
      kind: 'petal',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      color: '#ffffff'
    }));
  }

  spawn(
    kind: ParticleKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    size: number,
    color: string
  ): void {
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) {
        s.active = true;
        s.kind = kind;
        s.x = x;
        s.y = y;
        s.vx = vx;
        s.vy = vy;
        s.life = 0;
        s.maxLife = maxLife;
        s.size = size;
        s.color = color;
        return;
      }
    }
  }

  emitDashDust(worldX: number, worldY: number): void {
    this.spawn(
      'dust',
      worldX + (Math.random() * 6 - 3),
      worldY + (Math.random() * 3 - 1),
      (Math.random() - 0.5) * 14,
      -5 - Math.random() * 7,
      0.34,
      2.2,
      '#e5c59c'
    );
  }

  emitChimneySmoke(worldX: number, worldY: number): void {
    this.spawn(
      'smoke',
      worldX + (Math.random() * 2 - 1),
      worldY,
      2.5 + Math.random() * 3.5,
      -8 - Math.random() * 4,
      2.4,
      3.0,
      '#efe2c8'
    );
  }

  emitFireEmber(worldX: number, worldY: number): void {
    const color = Math.random() > 0.4 ? '#f9ba3f' : '#ee762d';
    this.spawn(
      'ember',
      worldX + (Math.random() * 6 - 3),
      worldY - 2,
      (Math.random() - 0.5) * 7,
      -10 - Math.random() * 9,
      1.0 + Math.random() * 0.6,
      1.3,
      color
    );
  }

  emitQBlockBurst(worldX: number, worldY: number): void {
    const colors = ['#fff4a8', '#f9ba3f', '#ffffff', '#8ab8b4'];
    for (let i = 0; i < 14; i++) {
      const angle = (Math.PI * 2 * i) / 14;
      const speed = 26 + (i % 3) * 12;
      this.spawn(
        'sparkle',
        worldX,
        worldY,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 14,
        0.65,
        i % 2 === 0 ? 2.0 : 2.8,
        colors[i % colors.length]
      );
    }
  }

  update(
    dtSeconds: number,
    camX: number,
    camY: number,
    weather: boolean | 'drifting_petals' | 'fireflies' | 'sea_breeze' | 'none',
    windGust = 0
  ): void {
    const mode =
      weather === true ? 'drifting_petals' : weather === false ? 'none' : weather;

    if (mode === 'drifting_petals') {
      this.petalTimer += dtSeconds;
      if (this.petalTimer >= 0.34) {
        this.petalTimer = 0;
        const isLeaf = Math.random() > 0.52;
        this.spawn(
          isLeaf ? 'leaf' : 'petal',
          camX + Math.random() * 510,
          camY - 6,
          9 + windGust * 6 + Math.random() * 7,
          11 + Math.random() * 8,
          4.8,
          isLeaf ? 2.2 : 1.9,
          isLeaf ? '#98b66f' : Math.random() > 0.4 ? '#ee9ba6' : '#fff4a8'
        );
      }

      this.pollenTimer += dtSeconds;
      if (this.pollenTimer >= 0.42) {
        this.pollenTimer = 0;
        const isFirefly = Math.random() > 0.45;
        this.spawn(
          isFirefly ? 'firefly' : 'pollen',
          camX + Math.random() * 480,
          camY + Math.random() * 270,
          (Math.random() - 0.35) * 6,
          -2.5 - Math.random() * 3.5,
          3.4,
          isFirefly ? 1.8 : 1.3,
          '#fff4a8'
        );
      }
    } else if (mode === 'fireflies') {
      this.pollenTimer += dtSeconds;
      if (this.pollenTimer >= 0.16) {
        this.pollenTimer = 0;
        this.spawn(
          'firefly',
          camX + Math.random() * 480,
          camY + Math.random() * 270,
          (Math.random() - 0.5) * 8,
          -3 - Math.random() * 4,
          4.2,
          2.2,
          Math.random() > 0.35 ? '#a9f77e' : '#7ef4e6'
        );
      }
    } else if (mode === 'sea_breeze') {
      this.petalTimer += dtSeconds;
      if (this.petalTimer >= 0.24) {
        this.petalTimer = 0;
        const isSpray = Math.random() > 0.4;
        this.spawn(
          isSpray ? 'pollen' : 'petal',
          camX + 490,
          camY + Math.random() * 260,
          -22 - Math.abs(windGust) * 14 - Math.random() * 12,
          (Math.random() - 0.5) * 6,
          3.8,
          isSpray ? 1.8 : 2.1,
          isSpray ? '#d8f4ff' : '#ffe8a8'
        );
      }
    }

    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      s.life += dtSeconds;
      if (s.life >= s.maxLife) {
        s.active = false;
        continue;
      }
      s.x += s.vx * dtSeconds;
      s.y += s.vy * dtSeconds;
      if (s.kind === 'petal' || s.kind === 'leaf') {
        s.x += (Math.sin(s.life * 2.8) * 10 + windGust * 8) * dtSeconds;
      } else if (s.kind === 'sparkle') {
        s.vy += 42 * dtSeconds;
      } else if (s.kind === 'smoke') {
        s.x += (Math.sin(s.life * 2.2) * 4 + windGust * 5) * dtSeconds;
        s.size += 1.4 * dtSeconds;
      } else if (s.kind === 'ember') {
        s.x += (Math.sin(s.life * 6.5) * 6 + windGust * 4) * dtSeconds;
      } else if (s.kind === 'firefly') {
        s.x += Math.sin(s.life * 3.1) * 7 * dtSeconds;
        s.y += Math.cos(s.life * 2.4) * 4 * dtSeconds;
      }
    }
  }
}
