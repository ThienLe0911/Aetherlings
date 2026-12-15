export type ParticleKind = 'petal' | 'dust' | 'sparkle' | 'leaf' | 'pollen' | 'smoke';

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

  constructor(capacity = 140) {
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
      '#e7dcc5'
    );
  }

  emitChimneySmoke(worldX: number, worldY: number): void {
    this.spawn(
      'smoke',
      worldX + (Math.random() * 2 - 1),
      worldY,
      3 + Math.random() * 4,
      -9 - Math.random() * 4,
      2.4,
      3.5,
      '#ffffff'
    );
  }

  emitQBlockBurst(worldX: number, worldY: number): void {
    const colors = ['#ffe885', '#f4a236', '#ffffff', '#6fd3e8'];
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
        i % 2 === 0 ? 2.2 : 3.0,
        colors[i % colors.length]
      );
    }
  }

  update(
    dtSeconds: number,
    camX: number,
    camY: number,
    enablePetals: boolean,
    windGust = 0
  ): void {
    if (enablePetals) {
      this.petalTimer += dtSeconds;
      if (this.petalTimer >= 0.28) {
        this.petalTimer = 0;
        const isLeaf = Math.random() > 0.55;
        this.spawn(
          isLeaf ? 'leaf' : 'petal',
          camX + Math.random() * 510,
          camY - 6,
          10 + windGust * 6 + Math.random() * 8,
          12 + Math.random() * 9,
          4.8,
          isLeaf ? 2.5 : 2.1,
          isLeaf ? '#b7db79' : Math.random() > 0.4 ? '#f48c94' : '#ffe885'
        );
      }

      this.pollenTimer += dtSeconds;
      if (this.pollenTimer >= 0.35) {
        this.pollenTimer = 0;
        this.spawn(
          'pollen',
          camX + Math.random() * 480,
          camY + Math.random() * 270,
          (Math.random() - 0.3) * 6,
          -3 - Math.random() * 4,
          3.4,
          1.4,
          '#ffe885'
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
        s.size += 1.6 * dtSeconds;
      }
    }
  }
}
