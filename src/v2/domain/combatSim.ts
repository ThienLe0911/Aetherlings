import rawStages from '../data/stages.config.json';
import { createDefaultUpgrades } from './bonfireUpgrades';
import { checkBossPhaseTransition, createBossEntity } from './bosses';
import { createEnemyFromArchetype } from './enemies';
import { FORM_SWITCH_COOLDOWN, ORI_FORMS, getFormStats } from './forms';
import type {
  BonfireUpgrades,
  CombatInput,
  CombatState,
  EnemyArchetypeId,
  EnemyEntity,
  HeroFormId,
  PillarObstacle,
  StageConfig,
  StageId
} from './types';

export const STAGES: StageConfig[] = rawStages as StageConfig[];

export function getStageConfig(stageId: StageId): StageConfig {
  const found = STAGES.find((s) => s.id === stageId);
  return found ?? STAGES[0];
}

export function getNextStageId(stageId: StageId): StageId | null {
  const idx = STAGES.findIndex((s) => s.id === stageId);
  if (idx < 0 || idx >= STAGES.length - 1) return null;
  return STAGES[idx + 1].id;
}

function nextId(state: CombatState, prefix: string): string {
  state.nextId += 1;
  return `${prefix}_${state.nextId}`;
}

function nextRand(state: CombatState): number {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 0xffffffff;
}

function normalize(x: number, z: number): { x: number; z: number; len: number } {
  const len = Math.hypot(x, z);
  if (len <= 1e-6) return { x: 0, z: 0, len: 0 };
  return { x: x / len, z: z / len, len };
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function clampToArenaAndPillars(
  x: number,
  z: number,
  entityRadius: number,
  arenaRadius: number,
  pillars: PillarObstacle[]
): { x: number; z: number } {
  let rx = x;
  let rz = z;

  for (const p of pillars) {
    const dx = rx - p.x;
    const dz = rz - p.z;
    const minDist = p.radius + entityRadius;
    const dist = Math.hypot(dx, dz);
    if (dist < minDist) {
      if (dist > 1e-5) {
        rx = p.x + (dx / dist) * minDist;
        rz = p.z + (dz / dist) * minDist;
      } else {
        rx = p.x + minDist;
      }
    }
  }

  const maxR = Math.max(1, arenaRadius - entityRadius);
  const d = Math.hypot(rx, rz);
  if (d > maxR) {
    rx = (rx / d) * maxR;
    rz = (rz / d) * maxR;
  }

  return { x: rx, z: rz };
}

export function createCombatState(
  stageId: StageId,
  initialForm: HeroFormId = 'moonlit',
  upgrades: BonfireUpgrades = createDefaultUpgrades()
): CombatState {
  const stage = getStageConfig(stageId);
  const stats = getFormStats(initialForm, upgrades);

  const state: CombatState = {
    stage,
    biome: stage.biome,
    arenaRadius: stage.arenaRadius,
    time: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    upgrades: { ...upgrades },
    player: {
      x: 0,
      z: 2.2,
      vx: 0,
      vz: 0,
      facingX: 0,
      facingZ: -1,
      radius: 0.56,
      form: initialForm,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      atk: stats.atk,
      def: stats.def,
      moveSpeed: stats.moveSpeed,
      potions: stats.maxPotions,
      maxPotions: stats.maxPotions,
      comboStep: 0,
      comboWindowTimer: 0,
      attackCooldown: 0,
      attackAnimTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirZ: -1,
      iframeTimer: 0,
      skill1Cooldown: 0,
      skill1AnimTimer: 0,
      skill2Cooldown: 0,
      skill2AnimTimer: 0,
      formSwitchCooldown: 0,
      formSwitchFlashTimer: 0,
      wispCooldown: 0.8,
      hitFlashTimer: 0,
      invulnHurtTimer: 0,
      animTime: 0,
      isMoving: false
    },
    pillars: stage.pillars.map((p) => ({ ...p })),
    enemies: [],
    projectiles: [],
    pickups: [],
    slashes: [],
    floatingDamages: [],
    waveIndex: 0,
    totalWaves: stage.waves.length,
    waveSpawned: false,
    portalActive: false,
    portalX: 0,
    portalZ: -(stage.arenaRadius - 2.4),
    portalRadius: 1.55,
    essencesEarned: 0,
    kills: 0,
    phase: 'playing',
    events: [],
    nextId: 1,
    rngState: 0x9e3779b9 ^ (stage.order * 7919),
    wispAngle: 0
  };

  spawnWave(state, 0);
  return state;
}

export function spawnEnemyForTest(
  state: CombatState,
  archetype: EnemyArchetypeId,
  x: number,
  z: number,
  hpOverride?: number
): EnemyEntity {
  const enemy = createEnemyFromArchetype(nextId(state, 'e'), archetype, x, z, state.stage.chapter, hpOverride);
  state.enemies.push(enemy);
  return enemy;
}

export function spawnWave(state: CombatState, waveIndex: number): void {
  const wave = state.stage.waves[waveIndex];
  if (!wave) return;

  state.waveIndex = waveIndex;
  state.waveSpawned = true;

  if (wave.bossId) {
    const bossPos = clampToArenaAndPillars(0, -5.2, 1.5, state.arenaRadius, state.pillars);
    const boss = createBossEntity(nextId(state, 'boss'), wave.bossId, bossPos.x, bossPos.z);
    state.enemies.push(boss);
  }

  let totalRegular = 0;
  for (const s of wave.spawns) totalRegular += s.count;

  let slot = 0;
  for (const s of wave.spawns) {
    for (let i = 0; i < s.count; i += 1) {
      const angle = (slot / Math.max(1, totalRegular)) * Math.PI * 2 + 0.4;
      const dist = wave.bossId ? state.arenaRadius * 0.62 : state.arenaRadius * 0.58 + (slot % 2) * 1.4;
      const rawX = Math.cos(angle) * dist;
      const rawZ = Math.sin(angle) * dist - (wave.bossId ? 1.5 : 0);
      const clamped = clampToArenaAndPillars(rawX, rawZ, 0.9, state.arenaRadius, state.pillars);
      const enemy = createEnemyFromArchetype(
        nextId(state, 'e'),
        s.archetype,
        clamped.x,
        clamped.z,
        state.stage.chapter
      );
      state.enemies.push(enemy);
      slot += 1;
    }
  }
}

export function switchPlayerForm(state: CombatState, targetForm: HeroFormId): boolean {
  if (state.phase !== 'playing' && state.phase !== 'portal_open') return false;
  if (state.player.form === targetForm) return false;
  if (state.player.formSwitchCooldown > 0) return false;

  const ratio = state.player.maxHp > 0 ? state.player.hp / state.player.maxHp : 1;
  const stats = getFormStats(targetForm, state.upgrades);

  state.player.form = targetForm;
  state.player.maxHp = stats.maxHp;
  state.player.hp = Math.max(1, Math.min(stats.maxHp, Math.round(stats.maxHp * ratio)));
  state.player.atk = stats.atk;
  state.player.def = stats.def;
  state.player.moveSpeed = stats.moveSpeed;
  state.player.maxPotions = stats.maxPotions;
  state.player.formSwitchCooldown = FORM_SWITCH_COOLDOWN;
  state.player.formSwitchFlashTimer = 0.32;
  state.events.push({ type: 'form_switch', form: targetForm });
  return true;
}

export function triggerHealPotion(state: CombatState): boolean {
  if (state.phase !== 'playing' && state.phase !== 'portal_open') return false;
  if (state.player.potions <= 0 || state.player.hp >= state.player.maxHp) return false;
  state.player.potions -= 1;
  const healAmt = Math.round(state.player.maxHp * 0.45);
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + healAmt);
  state.floatingDamages.push({
    id: nextId(state, 'fd'),
    x: state.player.x,
    z: state.player.z,
    amount: healAmt,
    kind: 'heal',
    age: 0,
    duration: 0.9
  });
  state.events.push({ type: 'player_heal', amount: healAmt });
  return true;
}

function triggerShake(state: CombatState, intensity: number, duration: number): void {
  if (intensity >= state.shakeIntensity || state.shakeTimer <= 0) {
    state.shakeIntensity = intensity;
    state.shakeTimer = duration;
  }
}

export function damageEnemy(
  state: CombatState,
  enemy: EnemyEntity,
  rawDamage: number,
  shieldDamage: number,
  knockX: number,
  knockZ: number,
  isCrit = false
): void {
  if (enemy.hp <= 0) return;

  enemy.hitFlashTimer = 0.14;
  let remainingShieldDmg = shieldDamage;
  let hpDmg = rawDamage;
  let shieldHit = false;

  if (enemy.shield > 0) {
    shieldHit = true;
    const prevShield = enemy.shield;
    enemy.shield = Math.max(0, enemy.shield - remainingShieldDmg);
    hpDmg = Math.max(1, Math.round(rawDamage * 0.45));
    state.floatingDamages.push({
      id: nextId(state, 'fd'),
      x: enemy.x,
      z: enemy.z,
      amount: Math.round(prevShield - enemy.shield),
      kind: 'shield',
      age: 0,
      duration: 0.72
    });
    if (enemy.shield === 0) {
      enemy.aiState = 'stagger';
      enemy.stateTimer = 1.6;
      enemy.telegraphKind = 'none';
      state.hitStopTimer = 0.06;
      triggerShake(state, 0.42, 0.24);
      state.events.push({ type: 'shield_break', enemyId: enemy.id, x: enemy.x, z: enemy.z });
    }
  }

  enemy.hp = Math.max(0, enemy.hp - hpDmg);
  const knockMult = enemy.isBoss ? 0.15 : enemy.archetype === 'golem' ? 0.35 : 0.9;
  const n = normalize(knockX, knockZ);
  enemy.vx += n.x * 5.2 * knockMult;
  enemy.vz += n.z * 5.2 * knockMult;

  state.floatingDamages.push({
    id: nextId(state, 'fd'),
    x: enemy.x + (nextRand(state) - 0.5) * 0.45,
    z: enemy.z + (nextRand(state) - 0.5) * 0.35,
    amount: Math.round(hpDmg),
    kind: isCrit ? 'crit' : 'damage',
    age: 0,
    duration: 0.72
  });

  state.events.push({
    type: 'enemy_hit',
    enemyId: enemy.id,
    amount: Math.round(hpDmg),
    crit: isCrit,
    shieldHit,
    x: enemy.x,
    z: enemy.z
  });

  if (checkBossPhaseTransition(enemy) && enemy.bossId) {
    state.hitStopTimer = 0.08;
    triggerShake(state, 0.55, 0.4);
    state.slashes.push({
      id: nextId(state, 'sl'),
      kind: 'boss_nova',
      x: enemy.x,
      z: enemy.z,
      angle: 0,
      radius: 5.5,
      age: 0,
      duration: 0.5,
      color: '#c084fc'
    });
    state.events.push({ type: 'boss_phase2', bossId: enemy.bossId, x: enemy.x, z: enemy.z });
  }

  if (enemy.hp <= 0) {
    state.kills += 1;
    state.pickups.push({
      id: nextId(state, 'pk'),
      kind: 'essence',
      x: enemy.x,
      z: enemy.z,
      value: enemy.essenceDrop,
      age: 0
    });
    if (enemy.isBoss || nextRand(state) < 0.22) {
      state.pickups.push({
        id: nextId(state, 'pk'),
        kind: 'heal',
        x: enemy.x + 0.5,
        z: enemy.z + 0.2,
        value: Math.round(state.player.maxHp * 0.16),
        age: 0
      });
    }
    triggerShake(state, enemy.isBoss ? 0.65 : 0.2, enemy.isBoss ? 0.45 : 0.12);
    state.events.push({
      type: 'enemy_die',
      enemyId: enemy.id,
      isBoss: enemy.isBoss,
      x: enemy.x,
      z: enemy.z
    });
  }
}

export function applyPlayerDamage(state: CombatState, rawAmount: number): boolean {
  if (state.phase !== 'playing') return false;
  if (state.player.iframeTimer > 0 || state.player.invulnHurtTimer > 0) return false;

  const mitigation = state.player.def * 0.45;
  const dmg = Math.max(2, Math.round(rawAmount - mitigation));
  state.player.hp = Math.max(0, state.player.hp - dmg);
  state.player.hitFlashTimer = 0.22;
  state.player.invulnHurtTimer = 0.48;
  triggerShake(state, 0.36, 0.22);

  state.floatingDamages.push({
    id: nextId(state, 'fd'),
    x: state.player.x,
    z: state.player.z,
    amount: dmg,
    kind: 'hurt',
    age: 0,
    duration: 0.78
  });

  state.events.push({ type: 'player_hit', amount: dmg });

  if (state.player.hp <= 0) {
    state.phase = 'defeat';
    state.events.push({ type: 'player_defeat', stageId: state.stage.id });
  }
  return true;
}

export function triggerAttack(state: CombatState, aimX?: number, aimZ?: number): boolean {
  if (state.phase !== 'playing' && state.phase !== 'portal_open') return false;
  if (state.player.attackCooldown > 0) return false;

  const formDef = ORI_FORMS[state.player.form];
  const stats = getFormStats(state.player.form, state.upgrades);
  const aim = normalize(aimX ?? state.player.facingX, aimZ ?? state.player.facingZ);
  if (aim.len > 0) {
    state.player.facingX = aim.x;
    state.player.facingZ = aim.z;
  }

  const nextStep: 1 | 2 | 3 =
    state.player.comboWindowTimer > 0
      ? state.player.comboStep === 1
        ? 2
        : state.player.comboStep === 2
          ? 3
          : 1
      : 1;

  state.player.comboStep = nextStep;
  state.player.comboWindowTimer = 0.65;
  state.player.attackCooldown = formDef.attackCooldown * (nextStep === 3 ? 1.25 : 1.0);
  state.player.attackAnimTimer = 0.22;

  const stepMult = nextStep === 1 ? 1.0 : nextStep === 2 ? 1.28 : 1.68;
  const dmg = Math.round(state.player.atk * stepMult);
  const shieldDmg = Math.round(dmg * stats.shieldBreakMult * (nextStep === 3 ? 1.35 : 0.85));
  const facingAngle = Math.atan2(state.player.facingZ, state.player.facingX);
  const arc = nextStep === 3 ? formDef.attackArcRad * 1.28 : formDef.attackArcRad;
  const range = nextStep === 3 ? formDef.attackRange * 1.16 : formDef.attackRange;

  state.slashes.push({
    id: nextId(state, 'sl'),
    kind: nextStep === 1 ? 'combo1' : nextStep === 2 ? 'combo2' : 'combo3',
    x: state.player.x,
    z: state.player.z,
    angle: facingAngle,
    radius: range,
    age: 0,
    duration: nextStep === 3 ? 0.26 : 0.19,
    color: formDef.glowColor
  });

  // Small forward lunge step for crisp action feel
  state.player.vx += state.player.facingX * (nextStep === 3 ? 5.2 : 2.8);
  state.player.vz += state.player.facingZ * (nextStep === 3 ? 5.2 : 2.8);

  let hitAny = false;
  for (const enemy of [...state.enemies]) {
    const dx = enemy.x - state.player.x;
    const dz = enemy.z - state.player.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= range + enemy.radius) {
      const ang = Math.atan2(dz, dx);
      if (dist <= enemy.radius + 1.15 || angleDiff(ang, facingAngle) <= arc * 0.5) {
        damageEnemy(state, enemy, dmg, shieldDmg, dx, dz, nextStep === 3);
        hitAny = true;
      }
    }
  }

  if (hitAny && nextStep === 3) {
    state.hitStopTimer = 0.038;
    triggerShake(state, 0.24, 0.14);
  }

  state.events.push({ type: 'slash', form: state.player.form, comboStep: nextStep });
  return true;
}

export function triggerDash(state: CombatState, dirX?: number, dirZ?: number): boolean {
  if (state.phase !== 'playing' && state.phase !== 'portal_open') return false;
  if (state.player.dashCooldown > 0 || state.player.dashTimer > 0) return false;

  const formDef = ORI_FORMS[state.player.form];
  const stats = getFormStats(state.player.form, state.upgrades);
  const dir = normalize(dirX ?? state.player.facingX, dirZ ?? state.player.facingZ);
  const fx = dir.len > 0 ? dir.x : state.player.facingX;
  const fz = dir.len > 0 ? dir.z : state.player.facingZ;

  state.player.facingX = fx;
  state.player.facingZ = fz;
  state.player.dashDirX = fx;
  state.player.dashDirZ = fz;
  state.player.dashTimer = formDef.dashDuration;
  state.player.dashCooldown = stats.dashCooldown;
  state.player.iframeTimer = Math.max(state.player.iframeTimer, formDef.dashIframe);

  state.events.push({ type: 'dash', form: state.player.form });
  return true;
}

export function triggerSkill1(state: CombatState, aimX?: number, aimZ?: number): boolean {
  if (state.phase !== 'playing' && state.phase !== 'portal_open') return false;
  if (state.player.skill1Cooldown > 0) return false;

  const stats = getFormStats(state.player.form, state.upgrades);
  const aim = normalize(aimX ?? state.player.facingX, aimZ ?? state.player.facingZ);
  if (aim.len > 0) {
    state.player.facingX = aim.x;
    state.player.facingZ = aim.z;
  }
  const facingAngle = Math.atan2(state.player.facingZ, state.player.facingX);

  state.player.skill1Cooldown = stats.skill1Cooldown;
  state.player.skill1AnimTimer = 0.34;
  state.events.push({ type: 'skill1', form: state.player.form });

  if (state.player.form === 'moonlit') {
    // Acrobatic Slash — wide 360° moonlit spin
    const radius = 3.9;
    const dmg = Math.round(state.player.atk * 1.9);
    const shieldDmg = Math.round(dmg * stats.shieldBreakMult * 1.0);
    state.slashes.push({
      id: nextId(state, 'sl'),
      kind: 'acrobatic',
      x: state.player.x,
      z: state.player.z,
      angle: facingAngle,
      radius,
      age: 0,
      duration: 0.36,
      color: '#67e8f9'
    });
    for (const enemy of [...state.enemies]) {
      const dx = enemy.x - state.player.x;
      const dz = enemy.z - state.player.z;
      if (Math.hypot(dx, dz) <= radius + enemy.radius) {
        damageEnemy(state, enemy, dmg, shieldDmg, dx, dz, true);
      }
    }
    triggerShake(state, 0.25, 0.16);
    return true;
  }

  if (state.player.form === 'fox') {
    // Dashing Lunge + piercing Crescent Wave projectile
    const dmg = Math.round(state.player.atk * 1.85);
    state.player.vx += state.player.facingX * 14.0;
    state.player.vz += state.player.facingZ * 14.0;
    state.player.iframeTimer = Math.max(state.player.iframeTimer, 0.22);

    state.projectiles.push({
      id: nextId(state, 'pr'),
      kind: 'crescent',
      owner: 'player',
      x: state.player.x + state.player.facingX * 0.9,
      z: state.player.z + state.player.facingZ * 0.9,
      vx: state.player.facingX * 15.5,
      vz: state.player.facingZ * 15.5,
      radius: 1.05,
      damage: dmg,
      shieldDamage: Math.round(dmg * stats.shieldBreakMult * 0.9),
      life: 0,
      maxLife: 0.95,
      pierce: true,
      hitIds: [],
      color: '#38bdf8'
    });
    state.slashes.push({
      id: nextId(state, 'sl'),
      kind: 'crescent',
      x: state.player.x,
      z: state.player.z,
      angle: facingAngle,
      radius: 3.1,
      age: 0,
      duration: 0.28,
      color: '#38bdf8'
    });
    return true;
  }

  // Knight — Cross-Slash twin dagger X strike with huge shield break
  const radius = 3.7;
  const dmg = Math.round(state.player.atk * 2.1);
  const shieldDmg = Math.round(dmg * stats.shieldBreakMult * 1.75);
  state.slashes.push({
    id: nextId(state, 'sl'),
    kind: 'cross',
    x: state.player.x + state.player.facingX * 0.9,
    z: state.player.z + state.player.facingZ * 0.9,
    angle: facingAngle,
    radius,
    age: 0,
    duration: 0.34,
    color: '#34d399'
  });
  for (const enemy of [...state.enemies]) {
    const dx = enemy.x - state.player.x;
    const dz = enemy.z - state.player.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= radius + enemy.radius) {
      damageEnemy(state, enemy, dmg, shieldDmg, dx, dz, true);
    }
  }
  state.hitStopTimer = 0.045;
  triggerShake(state, 0.35, 0.2);
  return true;
}

export function triggerSkill2(state: CombatState): boolean {
  if (state.phase !== 'playing' && state.phase !== 'portal_open') return false;
  if (state.player.skill2Cooldown > 0) return false;

  const stats = getFormStats(state.player.form, state.upgrades);
  state.player.skill2Cooldown = stats.skill2Cooldown;
  state.player.skill2AnimTimer = 0.48;
  state.player.iframeTimer = Math.max(state.player.iframeTimer, 0.38);

  const radius = 5.4;
  const dmg = Math.round(state.player.atk * 2.65);
  const shieldDmg = Math.round(dmg * 1.65);

  state.slashes.push({
    id: nextId(state, 'sl'),
    kind: 'runic_burst',
    x: state.player.x,
    z: state.player.z,
    angle: 0,
    radius,
    age: 0,
    duration: 0.46,
    color: '#93c5fd'
  });

  for (const enemy of [...state.enemies]) {
    const dx = enemy.x - state.player.x;
    const dz = enemy.z - state.player.z;
    if (Math.hypot(dx, dz) <= radius + enemy.radius) {
      damageEnemy(state, enemy, dmg, shieldDmg, dx, dz, true);
    }
  }

  state.hitStopTimer = 0.055;
  triggerShake(state, 0.48, 0.28);
  state.events.push({ type: 'skill2' });
  return true;
}

function updateEnemyAi(state: CombatState, enemy: EnemyEntity, dt: number): void {
  const dx = state.player.x - enemy.x;
  const dz = state.player.z - enemy.z;
  const dist = Math.hypot(dx, dz);
  const toPlayer = normalize(dx, dz);
  if (toPlayer.len > 0) {
    enemy.facingX = toPlayer.x;
    enemy.facingZ = toPlayer.z;
  }

  enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
  enemy.attackCooldown = Math.max(0, enemy.attackCooldown - dt);

  if (enemy.aiState === 'stagger') {
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.aiState = 'chase';
      if (enemy.isBoss) {
        enemy.shield = 0;
      }
    }
    return;
  }

  if (enemy.aiState === 'recover') {
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.aiState = 'chase';
    }
    return;
  }

  if (enemy.aiState === 'windup') {
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      executeEnemyAttack(state, enemy);
      enemy.telegraphKind = 'none';
      enemy.aiState = 'recover';
      enemy.stateTimer = enemy.isBoss ? (enemy.phase === 2 ? 0.55 : 0.72) : 0.55;
      enemy.attackCooldown = enemy.isBoss
        ? enemy.phase === 2
          ? 1.15
          : 1.55
        : enemy.archetype === 'stalker'
          ? 1.4
          : 2.05;
    }
    return;
  }

  // Chase / positioning
  const bossNextIsNova = enemy.isBoss && enemy.attackPattern % 3 === 0;
  const desiredRange = enemy.isBoss
    ? bossNextIsNova
      ? 4.0
      : 7.2
    : enemy.archetype === 'spore' || enemy.archetype === 'weaver'
      ? 5.6
      : 1.95;

  if (dist > desiredRange) {
    enemy.x += toPlayer.x * enemy.moveSpeed * dt;
    enemy.z += toPlayer.z * enemy.moveSpeed * dt;
  } else if ((enemy.archetype === 'spore' || enemy.archetype === 'weaver') && dist < 3.0) {
    enemy.x -= toPlayer.x * enemy.moveSpeed * 0.65 * dt;
    enemy.z -= toPlayer.z * enemy.moveSpeed * 0.65 * dt;
  }

  const canTriggerAttack = enemy.attackCooldown <= 0 && dist <= enemy.attackRange + state.player.radius + 0.8;
  if (canTriggerAttack) {
    enemy.aiState = 'windup';
    enemy.stateTimer = enemy.isBoss && enemy.phase === 2 ? enemy.windupDuration * 0.84 : enemy.windupDuration;
    enemy.telegraphX = bossNextIsNova ? enemy.x : state.player.x;
    enemy.telegraphZ = bossNextIsNova ? enemy.z : state.player.z;
    enemy.telegraphRadius = enemy.isBoss ? (bossNextIsNova ? (enemy.phase === 2 ? 4.9 : 3.9) : 2.1) : enemy.archetype === 'golem' ? 2.85 : 1.7;
    enemy.telegraphKind = enemy.isBoss
      ? bossNextIsNova
        ? 'ring'
        : 'none'
      : enemy.archetype === 'golem'
        ? 'ring'
        : enemy.archetype === 'stalker'
          ? 'circle'
          : 'none';
  }
}

function executeEnemyAttack(state: CombatState, enemy: EnemyEntity): void {
  if (enemy.isBoss) {
    const pattern = enemy.attackPattern % 3;
    enemy.attackPattern += 1;

    if (pattern === 0) {
      // Shockwave ring / nova around boss
      const radius = enemy.phase === 2 ? 4.9 : 3.9;
      state.slashes.push({
        id: nextId(state, 'sl'),
        kind: 'boss_nova',
        x: enemy.x,
        z: enemy.z,
        angle: 0,
        radius,
        age: 0,
        duration: 0.42,
        color: enemy.phase === 2 ? '#c084fc' : '#f97316'
      });
      if (Math.hypot(state.player.x - enemy.x, state.player.z - enemy.z) <= radius + state.player.radius) {
        applyPlayerDamage(state, enemy.atk);
      }
      return;
    }

    // Radial spirit orbs
    const count = enemy.phase === 2 ? 8 : 5;
    const baseAng = Math.atan2(state.player.z - enemy.z, state.player.x - enemy.x);
    for (let i = 0; i < count; i += 1) {
      const ang = baseAng + (i / count) * Math.PI * 2;
      state.projectiles.push({
        id: nextId(state, 'ep'),
        kind: 'boss_orb',
        owner: 'enemy',
        x: enemy.x,
        z: enemy.z,
        vx: Math.cos(ang) * (enemy.phase === 2 ? 7.6 : 6.2),
        vz: Math.sin(ang) * (enemy.phase === 2 ? 7.6 : 6.2),
        radius: 0.45,
        damage: Math.round(enemy.atk * 0.8),
        shieldDamage: 0,
        life: 0,
        maxLife: 2.8,
        pierce: false,
        hitIds: [],
        color: enemy.phase === 2 ? '#e879f9' : '#fb923c'
      });
    }
    return;
  }

  if (enemy.archetype === 'stalker') {
    const dx = state.player.x - enemy.x;
    const dz = state.player.z - enemy.z;
    const n = normalize(dx, dz);
    enemy.vx += n.x * 11.5;
    enemy.vz += n.z * 11.5;
    if (Math.hypot(dx, dz) <= 2.4 + state.player.radius) {
      applyPlayerDamage(state, enemy.atk);
    }
    return;
  }

  if (enemy.archetype === 'golem') {
    const radius = 3.05;
    state.slashes.push({
      id: nextId(state, 'sl'),
      kind: 'boss_nova',
      x: enemy.x,
      z: enemy.z,
      angle: 0,
      radius,
      age: 0,
      duration: 0.34,
      color: '#f59e0b'
    });
    if (Math.hypot(state.player.x - enemy.x, state.player.z - enemy.z) <= radius + state.player.radius) {
      applyPlayerDamage(state, enemy.atk);
    }
    return;
  }

  // Spore & Weaver ranged bolts
  const baseAng = Math.atan2(state.player.z - enemy.z, state.player.x - enemy.x);
  const spread = enemy.archetype === 'weaver' ? [-0.22, 0.22] : [0];
  for (const offset of spread) {
    const ang = baseAng + offset;
    state.projectiles.push({
      id: nextId(state, 'ep'),
      kind: enemy.archetype === 'spore' ? 'spore' : 'dark_bolt',
      owner: 'enemy',
      x: enemy.x,
      z: enemy.z,
      vx: Math.cos(ang) * (enemy.archetype === 'weaver' ? 7.8 : 5.8),
      vz: Math.sin(ang) * (enemy.archetype === 'weaver' ? 7.8 : 5.8),
      radius: 0.36,
      damage: enemy.atk,
      shieldDamage: 0,
      life: 0,
      maxLife: 2.6,
      pierce: false,
      hitIds: [],
      color: enemy.archetype === 'spore' ? '#a3e635' : '#c084fc'
    });
  }
}

export function stepCombat(state: CombatState, input: CombatInput, rawDt: number): void {
  const dt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0, rawDt)) : 0;
  state.time += dt;
  state.wispAngle += dt * 2.4;

  state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.shakeTimer <= 0) state.shakeIntensity = 0;

  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - dt);
    return;
  }

  if (state.phase === 'stage_clear' || state.phase === 'defeat') {
    return;
  }

  const p = state.player;
  p.animTime += dt;
  p.comboWindowTimer = Math.max(0, p.comboWindowTimer - dt);
  if (p.comboWindowTimer <= 0) p.comboStep = 0;
  p.attackCooldown = Math.max(0, p.attackCooldown - dt);
  p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.iframeTimer = Math.max(0, p.iframeTimer - dt);
  p.skill1Cooldown = Math.max(0, p.skill1Cooldown - dt);
  p.skill1AnimTimer = Math.max(0, p.skill1AnimTimer - dt);
  p.skill2Cooldown = Math.max(0, p.skill2Cooldown - dt);
  p.skill2AnimTimer = Math.max(0, p.skill2AnimTimer - dt);
  p.formSwitchCooldown = Math.max(0, p.formSwitchCooldown - dt);
  p.formSwitchFlashTimer = Math.max(0, p.formSwitchFlashTimer - dt);
  p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
  p.invulnHurtTimer = Math.max(0, p.invulnHurtTimer - dt);

  const formDef = ORI_FORMS[p.form];

  if (p.dashTimer > 0) {
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.x += p.dashDirX * formDef.dashSpeed * dt;
    p.z += p.dashDirZ * formDef.dashSpeed * dt;
    p.isMoving = true;
  } else {
    const move = normalize(input.moveX, input.moveZ);
    p.isMoving = move.len > 0.05;
    if (p.isMoving) {
      p.x += move.x * p.moveSpeed * dt;
      p.z += move.z * p.moveSpeed * dt;
      p.facingX = move.x;
      p.facingZ = move.z;
    } else if (input.aimX !== undefined && input.aimZ !== undefined) {
      const aim = normalize(input.aimX, input.aimZ);
      if (aim.len > 0.05) {
        p.facingX = aim.x;
        p.facingZ = aim.z;
      }
    }
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    const damp = Math.exp(-10 * dt);
    p.vx *= damp;
    p.vz *= damp;
  }

  const clampedP = clampToArenaAndPillars(p.x, p.z, p.radius, state.arenaRadius, state.pillars);
  p.x = clampedP.x;
  p.z = clampedP.z;

  // Moonlit Wisp Companion auto-bolt
  if (formDef.hasWispCompanion && state.enemies.length > 0) {
    p.wispCooldown -= dt;
    if (p.wispCooldown <= 0) {
      let nearest: EnemyEntity | null = null;
      let bestDist = 9.5;
      for (const e of state.enemies) {
        if (e.hp <= 0) continue;
        const d = Math.hypot(e.x - p.x, e.z - p.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = e;
        }
      }
      if (nearest) {
        const wispX = p.x + Math.cos(state.wispAngle) * 1.1;
        const wispZ = p.z + Math.sin(state.wispAngle) * 1.1;
        const dir = normalize(nearest.x - wispX, nearest.z - wispZ);
        state.projectiles.push({
          id: nextId(state, 'wp'),
          kind: 'wisp',
          owner: 'player',
          x: wispX,
          z: wispZ,
          vx: dir.x * 13.0,
          vz: dir.z * 13.0,
          radius: 0.34,
          damage: Math.max(8, Math.round(p.atk * 0.62)),
          shieldDamage: Math.max(4, Math.round(p.atk * 0.3)),
          life: 0,
          maxLife: 1.4,
          pierce: false,
          hitIds: [],
          color: '#fde68a'
        });
        p.wispCooldown = 1.6;
        state.events.push({ type: 'wisp_fire' });
      } else {
        p.wispCooldown = 0.25;
      }
    }
  }

  // Update enemies
  for (const enemy of state.enemies) {
    updateEnemyAi(state, enemy, dt);
    enemy.x += enemy.vx * dt;
    enemy.z += enemy.vz * dt;
    const damp = Math.exp(-9 * dt);
    enemy.vx *= damp;
    enemy.vz *= damp;
  }

  // Soft enemy separation so sprites stay crisp & readable
  for (let i = 0; i < state.enemies.length; i += 1) {
    for (let j = i + 1; j < state.enemies.length; j += 1) {
      const a = state.enemies[i];
      const b = state.enemies[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const minSep = a.radius + b.radius;
      const dist = Math.hypot(dx, dz);
      if (dist < minSep) {
        const push = (minSep - dist) * 0.5;
        const nx = dist > 1e-4 ? dx / dist : 1;
        const nz = dist > 1e-4 ? dz / dist : 0;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;
      }
    }
  }

  // Clamp enemies AFTER separation so none are nudged into pillars or outside arena
  for (const enemy of state.enemies) {
    const clampedE = clampToArenaAndPillars(enemy.x, enemy.z, enemy.radius, state.arenaRadius, state.pillars);
    enemy.x = clampedE.x;
    enemy.z = clampedE.z;
  }

  // Update projectiles
  const aliveProjectiles = [];
  for (const pr of state.projectiles) {
    pr.life += dt;
    pr.x += pr.vx * dt;
    pr.z += pr.vz * dt;
    let remove = pr.life >= pr.maxLife || Math.hypot(pr.x, pr.z) > state.arenaRadius + 1.5;

    if (!remove && pr.owner === 'player') {
      for (const enemy of [...state.enemies]) {
        if (enemy.hp <= 0 || pr.hitIds.includes(enemy.id)) continue;
        if (Math.hypot(enemy.x - pr.x, enemy.z - pr.z) <= enemy.radius + pr.radius) {
          damageEnemy(state, enemy, pr.damage, pr.shieldDamage, pr.vx, pr.vz, pr.kind === 'crescent');
          pr.hitIds.push(enemy.id);
          if (!pr.pierce) {
            remove = true;
            break;
          }
        }
      }
    } else if (!remove && pr.owner === 'enemy') {
      if (Math.hypot(p.x - pr.x, p.z - pr.z) <= p.radius + pr.radius) {
        applyPlayerDamage(state, pr.damage);
        remove = true;
      }
    }

    if (!remove) aliveProjectiles.push(pr);
  }
  state.projectiles = aliveProjectiles;

  // Prune dead enemies
  state.enemies = state.enemies.filter((e) => e.hp > 0);

  // Update pickups (magnetic pull toward player)
  const remainingPickups = [];
  for (const pk of state.pickups) {
    pk.age += dt;
    const dx = p.x - pk.x;
    const dz = p.z - pk.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 4.5 || state.portalActive) {
      const pull = normalize(dx, dz);
      const speed = state.portalActive ? 11.5 : 8.5;
      pk.x += pull.x * speed * dt;
      pk.z += pull.z * speed * dt;
    }
    if (dist < p.radius + 0.65) {
      if (pk.kind === 'essence') {
        state.essencesEarned += pk.value;
      } else {
        p.hp = Math.min(p.maxHp, p.hp + pk.value);
        state.floatingDamages.push({
          id: nextId(state, 'fd'),
          x: p.x,
          z: p.z,
          amount: pk.value,
          kind: 'heal',
          age: 0,
          duration: 0.78
        });
      }
      state.events.push({ type: 'pickup', kind: pk.kind, value: pk.value });
    } else {
      remainingPickups.push(pk);
    }
  }
  state.pickups = remainingPickups;

  // Update slashes & floating damages
  state.slashes = state.slashes
    .map((s) => ({ ...s, age: s.age + dt }))
    .filter((s) => s.age < s.duration);

  state.floatingDamages = state.floatingDamages
    .map((f) => ({ ...f, age: f.age + dt }))
    .filter((f) => f.age < f.duration);

  // Check wave / portal progression
  if (state.phase === 'playing' && state.waveSpawned && state.enemies.length === 0) {
    const clearedIdx = state.waveIndex;
    state.events.push({ type: 'wave_clear', waveIndex: clearedIdx });
    if (clearedIdx + 1 < state.totalWaves) {
      spawnWave(state, clearedIdx + 1);
    } else {
      state.portalActive = true;
      state.phase = 'portal_open';
    }
  }

  // Enter portal to finish stage
  if (
    state.phase === 'portal_open' &&
    Math.hypot(p.x - state.portalX, p.z - state.portalZ) <= state.portalRadius + p.radius
  ) {
    // Collect any remaining pickups automatically
    for (const pk of state.pickups) {
      if (pk.kind === 'essence') state.essencesEarned += pk.value;
    }
    state.pickups = [];
    state.essencesEarned += state.stage.essenceReward;
    state.phase = 'stage_clear';
    state.events.push({
      type: 'stage_clear',
      stageId: state.stage.id,
      essenceBonus: state.stage.essenceReward
    });
  }
}

export function drainCombatEvents(state: CombatState) {
  const out = state.events;
  state.events = [];
  return out;
}
