import type { BossId, EnemyEntity } from './types';

export interface BossDefinition {
  id: BossId;
  nameKey: string;
  titleKey: string;
  chapter: 1 | 2 | 3 | 4;
  maxHp: number;
  phase2Shield: number;
  atk: number;
  moveSpeed: number;
  radius: number;
  essenceDrop: number;
  accentColor: string;
}

export const BOSS_DEFINITIONS: Record<BossId, BossDefinition> = {
  stag_lord: {
    id: 'stag_lord',
    nameKey: 'boss.stag_lord.name',
    titleKey: 'boss.stag_lord.title',
    chapter: 1,
    maxHp: 560,
    phase2Shield: 130,
    atk: 24,
    moveSpeed: 3.1,
    radius: 1.35,
    essenceDrop: 120,
    accentColor: '#38bdf8'
  },
  spore_sovereign: {
    id: 'spore_sovereign',
    nameKey: 'boss.spore_sovereign.name',
    titleKey: 'boss.spore_sovereign.title',
    chapter: 2,
    maxHp: 780,
    phase2Shield: 170,
    atk: 28,
    moveSpeed: 2.6,
    radius: 1.45,
    essenceDrop: 165,
    accentColor: '#a3e635'
  },
  runic_colossus: {
    id: 'runic_colossus',
    nameKey: 'boss.runic_colossus.name',
    titleKey: 'boss.runic_colossus.title',
    chapter: 3,
    maxHp: 1020,
    phase2Shield: 240,
    atk: 34,
    moveSpeed: 2.3,
    radius: 1.6,
    essenceDrop: 215,
    accentColor: '#fbbf24'
  },
  aetherion_reborn: {
    id: 'aetherion_reborn',
    nameKey: 'boss.aetherion_reborn.name',
    titleKey: 'boss.aetherion_reborn.title',
    chapter: 4,
    maxHp: 1340,
    phase2Shield: 280,
    atk: 38,
    moveSpeed: 3.45,
    radius: 1.55,
    essenceDrop: 320,
    accentColor: '#c084fc'
  }
};

export function createBossEntity(id: string, bossId: BossId, x: number, z: number): EnemyEntity {
  const def = BOSS_DEFINITIONS[bossId];
  return {
    id,
    archetype: 'golem',
    isBoss: true,
    bossId,
    x,
    z,
    vx: 0,
    vz: 0,
    facingX: -1,
    facingZ: 0,
    radius: def.radius,
    hp: def.maxHp,
    maxHp: def.maxHp,
    shield: 0,
    maxShield: def.phase2Shield,
    atk: def.atk,
    moveSpeed: def.moveSpeed,
    attackRange: 6.2,
    attackCooldown: 1.15,
    windupDuration: 0.78,
    aiState: 'chase',
    stateTimer: 0,
    phase: 1,
    phaseTransitioned: false,
    attackPattern: 0,
    hitFlashTimer: 0,
    telegraphX: x,
    telegraphZ: z,
    telegraphRadius: 3.2,
    telegraphKind: 'none',
    essenceDrop: def.essenceDrop
  };
}

export function checkBossPhaseTransition(boss: EnemyEntity): boolean {
  if (!boss.isBoss || !boss.bossId || boss.phaseTransitioned || boss.hp <= 0) {
    return false;
  }
  if (boss.hp <= boss.maxHp * 0.5) {
    const def = BOSS_DEFINITIONS[boss.bossId];
    boss.phase = 2;
    boss.phaseTransitioned = true;
    boss.shield = def.phase2Shield;
    boss.maxShield = def.phase2Shield;
    boss.moveSpeed = def.moveSpeed * 1.24;
    boss.atk = Math.round(def.atk * 1.18);
    boss.attackCooldown = 0.55;
    boss.aiState = 'recover';
    boss.stateTimer = 0.6;
    boss.telegraphKind = 'none';
    return true;
  }
  return false;
}
