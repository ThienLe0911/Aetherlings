export type ParticleKind = 'petal' | 'dust' | 'sparkle';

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

  constructor(capacity = 96) {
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
      -6 - Math.random() * 8,
      0.32,
      2,
      '#ead4aa'
    );
  }

  emitQBlockBurst(worldX: number, worldY: number): void {
    const colors = ['#fee761', '#feae34', '#ffffff', '#2ce8f5'];
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12;
      const speed = 26 + (i % 3) * 12;
      this.spawn(
        'sparkle',
        worldX,
        worldY,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 14,
        0.55,
        i % 2 === 0 ? 2 : 3,
        colors[i % colors.length]
      );
    }
  }

  update(dtSeconds: number, camX: number, camY: number, enablePetals: boolean): void {
    if (enablePetals) {
      this.petalTimer += dtSeconds;
      if (this.petalTimer >= 0.24) {
        this.petalTimer = 0;
        this.spawn(
          'petal',
          camX + Math.random() * 500,
          camY - 6,
          -12 - Math.random() * 10,
          14 + Math.random() * 10,
          4.2,
          2,
          Math.random() > 0.35 ? '#f6757a' : '#fee761'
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
      if (s.kind === 'petal') {
        s.x += Math.sin(s.life * 3.2) * 8 * dtSeconds;
      } else if (s.kind === 'sparkle') {
        s.vy += 45 * dtSeconds;
      }
    }
  }
}
