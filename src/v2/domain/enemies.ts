import type { EnemyArchetypeId, EnemyEntity } from './types';

export interface EnemyArchetypeConfig {
  id: EnemyArchetypeId;
  maxHp: number;
  shield: number;
  atk: number;
  moveSpeed: number;
  radius: number;
  attackRange: number;
  attackCooldown: number;
  windupDuration: number;
  essenceDrop: number;
}

export const ENEMY_ARCHETYPES: Record<EnemyArchetypeId, EnemyArchetypeConfig> = {
  stalker: {
    id: 'stalker',
    maxHp: 64,
    shield: 0,
    atk: 14,
    moveSpeed: 3.9,
    radius: 0.72,
    attackRange: 2.35,
    attackCooldown: 1.45,
    windupDuration: 0.52,
    essenceDrop: 14
  },
  spore: {
    id: 'spore',
    maxHp: 52,
    shield: 0,
    atk: 12,
    moveSpeed: 2.5,
    radius: 0.68,
    attackRange: 7.4,
    attackCooldown: 2.2,
    windupDuration: 0.62,
    essenceDrop: 16
  },
  golem: {
    id: 'golem',
    maxHp: 132,
    shield: 58,
    atk: 24,
    moveSpeed: 2.0,
    radius: 1.05,
    attackRange: 3.1,
    attackCooldown: 2.45,
    windupDuration: 0.85,
    essenceDrop: 26
  },
  weaver: {
    id: 'weaver',
    maxHp: 82,
    shield: 24,
    atk: 18,
    moveSpeed: 3.4,
    radius: 0.75,
    attackRange: 6.4,
    attackCooldown: 2.0,
    windupDuration: 0.58,
    essenceDrop: 22
  }
};

export function createEnemyFromArchetype(
  id: string,
  archetype: EnemyArchetypeId,
  x: number,
  z: number,
  chapterScale: number,
  hpOverride?: number
): EnemyEntity {
  const cfg = ENEMY_ARCHETYPES[archetype];
  const scale = 1 + (chapterScale - 1) * 0.24;
  const maxHp = hpOverride ?? Math.round(cfg.maxHp * scale);
  const maxShield = Math.round(cfg.shield * scale);

  return {
    id,
    archetype,
    isBoss: false,
    x,
    z,
    vx: 0,
    vz: 0,
    facingX: -1,
    facingZ: 0,
    radius: cfg.radius,
    hp: maxHp,
    maxHp,
    shield: maxShield,
    maxShield,
    atk: Math.round(cfg.atk * (1 + (chapterScale - 1) * 0.16)),
    moveSpeed: cfg.moveSpeed,
    attackRange: cfg.attackRange,
    attackCooldown: 0.6 + (id.length % 3) * 0.15,
    windupDuration: cfg.windupDuration,
    aiState: 'chase',
    stateTimer: 0,
    phase: 1,
    phaseTransitioned: false,
    attackPattern: 0,
    hitFlashTimer: 0,
    telegraphX: x,
    telegraphZ: z,
    telegraphRadius: 1.5,
    telegraphKind: 'none',
    essenceDrop: Math.round(cfg.essenceDrop * (1 + (chapterScale - 1) * 0.22))
  };
}
