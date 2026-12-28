import type {
  AttackPhase,
  HeroActionState,
  V3EnemyState,
  V3FormId,
  V3SliceInput,
  V3SliceState
} from './sliceTypes';

export const V3_WORLD_MIN_X = -20;
export const V3_WORLD_MAX_X = 20;
export const V3_GROUND_Y = 0;
export const V3_RESPAWN_DELAY = 2.5;

export interface V3FormSpec {
  id: V3FormId;
  order: 1 | 2 | 3;
  name: string;
  role: string;
  moveSpeed: number;
  jumpVel: number;
  doubleJumpVel: number;
  dashSpeed: number;
  dashCooldown: number;
  atk: number;
  color: string;
  glow: string;
}

export const V3_FORMS: Record<V3FormId, V3FormSpec> = {
  moonlit: {
    id: 'moonlit',
    order: 1,
    name: 'Nguyệt Linh',
    role: 'Xoay Kiếm Trăng • Wisp',
    moveSpeed: 9.2,
    jumpVel: 15.2,
    doubleJumpVel: 13.8,
    dashSpeed: 21,
    dashCooldown: 0.72,
    atk: 26,
    color: '#e8fbff',
    glow: '#67e8f9'
  },
  fox: {
    id: 'fox',
    order: 2,
    name: 'Hồ Ly',
    role: 'Lướt Nhanh • Lưỡi Liềm',
    moveSpeed: 11.4,
    jumpVel: 16.0,
    doubleJumpVel: 14.8,
    dashSpeed: 27,
    dashCooldown: 0.48,
    atk: 28,
    color: '#e0f7ff',
    glow: '#38bdf8'
  },
  knight: {
    id: 'knight',
    order: 3,
    name: 'Hiệp Sĩ Lá',
    role: 'Song Đoản • Chém Chéo X',
    moveSpeed: 8.2,
    jumpVel: 14.4,
    doubleJumpVel: 13.0,
    dashSpeed: 19,
    dashCooldown: 0.85,
    atk: 32,
    color: '#c9f8e1',
    glow: '#34d399'
  }
};

interface AttackTiming {
  anticipation: number;
  swing: number;
  followThrough: number;
  rangeX: number;
  rangeY: number;
  damageMult: number;
  lungeVx: number;
  lungeVy: number;
  hitStop: number;
  shake: number;
}

export const ATTACK_TIMINGS: Record<'attack1' | 'attack2' | 'attack3' | 'skill1', AttackTiming> = {
  attack1: {
    anticipation: 0.06,
    swing: 0.11,
    followThrough: 0.14,
    rangeX: 3.7,
    rangeY: 2.5,
    damageMult: 1.0,
    lungeVx: 6.5,
    lungeVy: 0,
    hitStop: 0.032,
    shake: 0.16
  },
  attack2: {
    anticipation: 0.05,
    swing: 0.11,
    followThrough: 0.14,
    rangeX: 3.9,
    rangeY: 2.8,
    damageMult: 1.28,
    lungeVx: 7.8,
    lungeVy: 1.2,
    hitStop: 0.038,
    shake: 0.22
  },
  attack3: {
    anticipation: 0.08,
    swing: 0.14,
    followThrough: 0.18,
    rangeX: 4.5,
    rangeY: 3.0,
    damageMult: 1.75,
    lungeVx: 10.5,
    lungeVy: 0.5,
    hitStop: 0.058,
    shake: 0.34
  },
  skill1: {
    anticipation: 0.07,
    swing: 0.16,
    followThrough: 0.22,
    rangeX: 4.8,
    rangeY: 3.6,
    damageMult: 2.15,
    lungeVx: 14.0,
    lungeVy: 3.8,
    hitStop: 0.065,
    shake: 0.38
  }
};

function totalDur(t: AttackTiming): number {
  return t.anticipation + t.swing + t.followThrough;
}

function nextId(state: V3SliceState, prefix: string): string {
  state.nextId += 1;
  return `${prefix}_${state.nextId}`;
}

function rand(state: V3SliceState): number {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 0xffffffff;
}

function isAttackAction(a: HeroActionState): a is 'attack1' | 'attack2' | 'attack3' | 'skill1' {
  return a === 'attack1' || a === 'attack2' || a === 'attack3' || a === 'skill1';
}

function spawnSparks(state: V3SliceState, x: number, y: number, color: string, count: number): void {
  for (let i = 0; i < count; i += 1) {
    const ang = rand(state) * Math.PI * 2;
    const spd = 3.5 + rand(state) * 8.5;
    state.sparks.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd + 1.8,
      life: 0,
      maxLife: 0.28 + rand(state) * 0.24,
      size: 0.1 + rand(state) * 0.14,
      color
    });
  }
}

export function createV3SliceState(initialForm: V3FormId = 'moonlit'): V3SliceState {
  const enemies: V3EnemyState[] = [
    {
      id: 'briar_1',
      name: 'Shadow Briar',
      x: 6.2,
      y: 0,
      vx: 0,
      vy: 0,
      facing: -1,
      patrolCenterX: 6.5,
      patrolHalfWidth: 3.4,
      hp: 190,
      maxHp: 190,
      alive: true,
      respawnTimer: 0,
      aiState: 'patrol',
      stateTimer: 0,
      hitFlashTimer: 0,
      attackCooldown: 1.4,
      animTime: 0,
      width: 2.9,
      height: 2.1
    },
    {
      id: 'briar_2',
      name: 'Shadow Briar',
      x: 13.5,
      y: 0,
      vx: 0,
      vy: 0,
      facing: -1,
      patrolCenterX: 13.0,
      patrolHalfWidth: 3.8,
      hp: 190,
      maxHp: 190,
      alive: true,
      respawnTimer: 0,
      aiState: 'patrol',
      stateTimer: 0,
      hitFlashTimer: 0,
      attackCooldown: 1.8,
      animTime: 1.2,
      width: 2.9,
      height: 2.1
    }
  ];

  return {
    minX: V3_WORLD_MIN_X,
    maxX: V3_WORLD_MAX_X,
    groundY: V3_GROUND_Y,
    time: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    comboCount: 0,
    comboDecayTimer: 0,
    platforms: [
      { id: 'ledge_left', x: -8.2, y: 2.4, width: 5.4, height: 0.45 },
      { id: 'ledge_mid', x: 0.4, y: 4.2, width: 5.2, height: 0.45 },
      { id: 'ledge_right', x: 9.8, y: 2.4, width: 5.4, height: 0.45 }
    ],
    hero: {
      x: -2.0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      jumpsRemaining: 2,
      form: initialForm,
      hp: 120,
      maxHp: 120,
      action: 'idle',
      actionTimer: 0,
      landTimer: 0,
      attackPhase: 'none',
      attackProgress: 0,
      attackDuration: 0,
      attackHitIds: [],
      comboStep: 0,
      comboWindowTimer: 0,
      queuedAttack: false,
      dashTimer: 0,
      dashCooldown: 0,
      iframeTimer: 0,
      skill1Cooldown: 0,
      formSwitchCooldown: 0,
      formFlashTimer: 0,
      hitFlashTimer: 0,
      animTime: 0,
      doubleJumpSpin: 0
    },
    enemies,
    projectiles: [],
    slashes: [],
    sparks: [],
    damages: [],
    events: [],
    nextId: 1,
    rngState: 0x51a7beef
  };
}

export function switchV3Form(state: V3SliceState, form: V3FormId): boolean {
  if (state.hero.form === form || state.hero.formSwitchCooldown > 0) return false;
  state.hero.form = form;
  state.hero.formSwitchCooldown = 0.25;
  state.hero.formFlashTimer = 0.34;
  spawnSparks(state, state.hero.x, state.hero.y + 1.25, V3_FORMS[form].glow, 14);
  state.events.push({ type: 'form_switch', form });
  return true;
}

export function startV3Attack(state: V3SliceState, kind: 'combo' | 'skill1'): boolean {
  const h = state.hero;
  if (kind === 'skill1') {
    if (h.skill1Cooldown > 0) return false;
    const timing = ATTACK_TIMINGS.skill1;
    h.action = 'skill1';
    h.actionTimer = 0;
    h.attackPhase = 'anticipation';
    h.attackProgress = 0;
    h.attackDuration = totalDur(timing);
    h.attackHitIds = [];
    h.skill1Cooldown = 1.45;
    h.iframeTimer = Math.max(h.iframeTimer, 0.28);
    h.queuedAttack = false;
    if (h.form === 'moonlit') {
      h.vy = Math.max(h.vy, 7.6);
      h.grounded = false;
    } else if (h.form === 'fox') {
      h.vx = h.facing * 18.0;
    }
    return true;
  }

  if (isAttackAction(h.action)) {
    if (h.attackProgress > 0.35 && h.action !== 'skill1') {
      h.queuedAttack = true;
    }
    return false;
  }

  const nextStep: 1 | 2 | 3 =
    h.comboWindowTimer > 0
      ? h.comboStep === 1
        ? 2
        : h.comboStep === 2
          ? 3
          : 1
      : 1;
  const act: 'attack1' | 'attack2' | 'attack3' =
    nextStep === 1 ? 'attack1' : nextStep === 2 ? 'attack2' : 'attack3';
  const timing = ATTACK_TIMINGS[act];

  h.comboStep = nextStep;
  h.action = act;
  h.actionTimer = 0;
  h.attackPhase = 'anticipation';
  h.attackProgress = 0;
  h.attackDuration = totalDur(timing);
  h.attackHitIds = [];
  h.comboWindowTimer = 0.65;
  h.queuedAttack = false;
  return true;
}

export function triggerV3Dash(state: V3SliceState, moveX?: number): boolean {
  const h = state.hero;
  if (h.dashCooldown > 0 || h.dashTimer > 0) return false;
  const spec = V3_FORMS[h.form];
  if (moveX && Math.abs(moveX) > 0.1) {
    h.facing = moveX > 0 ? 1 : -1;
  }
  h.dashTimer = 0.2;
  h.dashCooldown = spec.dashCooldown;
  h.iframeTimer = Math.max(h.iframeTimer, 0.28);
  h.action = 'dash';
  h.attackPhase = 'none';
  h.vx = h.facing * spec.dashSpeed;
  h.vy = 0;
  spawnSparks(state, h.x, h.y + 1.0, spec.glow, 8);
  state.events.push({ type: 'dash', form: h.form });
  return true;
}

function damageV3Enemy(
  state: V3SliceState,
  enemy: V3EnemyState,
  dmg: number,
  crit: boolean,
  knockX: number,
  hitStop: number,
  shake: number
): void {
  if (!enemy.alive) return;
  enemy.hp = Math.max(0, enemy.hp - dmg);
  enemy.hitFlashTimer = 0.14;
  enemy.vx = knockX;
  enemy.vy = Math.max(enemy.vy, crit ? 4.8 : 2.5);
  enemy.aiState = 'stagger';
  enemy.stateTimer = crit ? 0.42 : 0.26;
  state.hitStopTimer = Math.max(state.hitStopTimer, hitStop);
  state.shakeTimer = Math.max(state.shakeTimer, 0.18);
  state.shakeIntensity = Math.max(state.shakeIntensity, shake);
  state.comboCount += 1;
  state.comboDecayTimer = 2.6;

  state.damages.push({
    id: nextId(state, 'dmg'),
    x: enemy.x + (rand(state) - 0.5) * 0.6,
    y: enemy.y + enemy.height + 0.35,
    amount: Math.round(dmg),
    crit,
    age: 0,
    duration: 0.72
  });
  spawnSparks(state, enemy.x, enemy.y + enemy.height * 0.55, crit ? '#fde047' : V3_FORMS[state.hero.form].glow, crit ? 14 : 8);
  state.events.push({ type: 'hit', enemyId: enemy.id, amount: Math.round(dmg), crit, x: enemy.x, y: enemy.y });

  if (enemy.hp <= 0) {
    enemy.alive = false;
    enemy.respawnTimer = V3_RESPAWN_DELAY;
    spawnSparks(state, enemy.x, enemy.y + 1.0, '#c084fc', 22);
    state.events.push({ type: 'enemy_ko', enemyId: enemy.id, x: enemy.x, y: enemy.y });
  }
}

function executeSwingVisuals(
  state: V3SliceState,
  action: 'attack1' | 'attack2' | 'attack3' | 'skill1'
): void {
  const h = state.hero;
  const spec = V3_FORMS[h.form];
  const timing = ATTACK_TIMINGS[action];

  if (!h.grounded && action !== 'skill1') {
    h.vx = h.facing * timing.lungeVx * 0.65;
  } else {
    h.vx = h.facing * timing.lungeVx;
    if (timing.lungeVy > 0 && h.grounded) {
      h.vy = timing.lungeVy;
      h.grounded = false;
    }
  }

  let slashKind: 'attack1' | 'attack2' | 'attack3' | 'spin360' | 'crescent_burst' | 'cross_x' =
    action === 'skill1'
      ? h.form === 'moonlit'
        ? 'spin360'
        : h.form === 'fox'
          ? 'crescent_burst'
          : 'cross_x'
      : action;

  state.slashes.push({
    id: nextId(state, 'sl'),
    kind: slashKind,
    x: h.x + (slashKind === 'spin360' ? 0 : h.facing * 1.45),
    y: h.y + 1.35,
    facing: h.facing,
    radius: slashKind === 'spin360' ? 3.8 : slashKind === 'cross_x' ? 3.9 : slashKind === 'attack3' ? 3.6 : 3.0,
    age: 0,
    duration: slashKind === 'spin360' || slashKind === 'cross_x' ? 0.36 : 0.25,
    color: spec.glow,
    accentColor: h.form === 'knight' ? '#a7f3d0' : '#ffffff'
  });

  if (action === 'skill1' && h.form === 'fox') {
    state.projectiles.push({
      id: nextId(state, 'pr'),
      kind: 'crescent',
      x: h.x + h.facing * 1.6,
      y: h.y + 1.35,
      vx: h.facing * 20.5,
      vy: 0,
      facing: h.facing,
      radius: 1.5,
      damage: Math.round(spec.atk * 1.85),
      life: 0,
      maxLife: 0.72,
      pierce: true,
      hitIds: [],
      color: '#38bdf8'
    });
  }

  spawnSparks(state, h.x + h.facing * 1.8, h.y + 1.35, spec.glow, action === 'skill1' ? 12 : 6);
  state.events.push({ type: 'attack_swing', action, form: h.form });
}

function checkActiveSwingHits(
  state: V3SliceState,
  action: 'attack1' | 'attack2' | 'attack3' | 'skill1'
): void {
  const h = state.hero;
  const spec = V3_FORMS[h.form];
  const timing = ATTACK_TIMINGS[action];
  const isOmni = action === 'skill1' && h.form === 'moonlit';

  for (const enemy of state.enemies) {
    if (!enemy.alive || h.attackHitIds.includes(enemy.id)) continue;
    const dx = enemy.x - h.x;
    const dy = (enemy.y + enemy.height * 0.5) - (h.y + 1.25);
    const inFront = isOmni || dx * h.facing >= -1.1;
    if (inFront && Math.abs(dx) <= timing.rangeX + enemy.width * 0.4 && Math.abs(dy) <= timing.rangeY) {
      h.attackHitIds.push(enemy.id);
      const dmg = Math.round(spec.atk * timing.damageMult);
      const crit = action === 'attack3' || action === 'skill1';
      damageV3Enemy(state, enemy, dmg, crit, (dx >= 0 ? 1 : -1) * (crit ? 9.5 : 5.2), timing.hitStop, timing.shake);
    }
  }
}

export function stepV3Slice(state: V3SliceState, input: V3SliceInput, rawDt: number): void {
  const dt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0, rawDt)) : 0;
  state.time += dt;
  state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.shakeTimer <= 0) state.shakeIntensity = 0;

  if (state.comboDecayTimer > 0) {
    state.comboDecayTimer -= dt;
    if (state.comboDecayTimer <= 0) state.comboCount = 0;
  }

  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - dt);
    return;
  }

  const h = state.hero;
  const spec = V3_FORMS[h.form];

  h.animTime += dt;
  h.landTimer = Math.max(0, h.landTimer - dt);
  h.comboWindowTimer = Math.max(0, h.comboWindowTimer - dt);
  if (h.comboWindowTimer <= 0 && !isAttackAction(h.action)) h.comboStep = 0;
  h.dashCooldown = Math.max(0, h.dashCooldown - dt);
  h.iframeTimer = Math.max(0, h.iframeTimer - dt);
  h.skill1Cooldown = Math.max(0, h.skill1Cooldown - dt);
  h.formSwitchCooldown = Math.max(0, h.formSwitchCooldown - dt);
  h.formFlashTimer = Math.max(0, h.formFlashTimer - dt);
  h.hitFlashTimer = Math.max(0, h.hitFlashTimer - dt);

  if (input.dashPressed) triggerV3Dash(state, input.moveX);
  if (input.skill1Pressed) startV3Attack(state, 'skill1');
  if (input.attackPressed) startV3Attack(state, 'combo');

  // Horizontal motion & state transitions
  const moveDir = Math.max(-1, Math.min(1, input.moveX));
  if (h.dashTimer > 0) {
    h.dashTimer = Math.max(0, h.dashTimer - dt);
    h.action = 'dash';
    if (h.dashTimer <= 0) {
      h.vx *= 0.45;
      h.action = h.grounded ? 'idle' : 'fall';
    }
  } else if (isAttackAction(h.action)) {
    const act = h.action;
    const timing = ATTACK_TIMINGS[act];
    const prevPhase: AttackPhase = h.attackPhase;
    h.actionTimer += dt;
    h.attackProgress = Math.min(1, h.actionTimer / Math.max(0.01, h.attackDuration));

    if (h.actionTimer < timing.anticipation) {
      h.attackPhase = 'anticipation';
    } else if (h.actionTimer < timing.anticipation + timing.swing) {
      h.attackPhase = 'swing';
      if (prevPhase === 'anticipation') {
        executeSwingVisuals(state, act);
      }
      checkActiveSwingHits(state, act);
    } else {
      h.attackPhase = 'follow_through';
    }

    // Damp lunge smoothly
    h.vx *= Math.exp(-8.5 * dt);
    if (Math.abs(moveDir) > 0.2 && h.attackPhase === 'anticipation') {
      h.facing = moveDir > 0 ? 1 : -1;
    }

    if (h.actionTimer >= h.attackDuration) {
      h.attackPhase = 'none';
      h.attackProgress = 0;
      const chain = h.queuedAttack && act !== 'skill1';
      h.queuedAttack = false;
      h.action = h.grounded ? 'idle' : 'fall';
      if (chain) {
        startV3Attack(state, 'combo');
      }
    }
  } else {
    const targetVx = moveDir * spec.moveSpeed;
    const accel = h.grounded ? 18 : 11;
    h.vx += (targetVx - h.vx) * Math.min(1, accel * dt);
    if (Math.abs(moveDir) > 0.1) {
      h.facing = moveDir > 0 ? 1 : -1;
    }
  }

  // Jump & Double Jump
  if (input.jumpPressed && h.jumpsRemaining > 0 && h.dashTimer <= 0) {
    const isDouble = !h.grounded && h.jumpsRemaining === 1;
    h.vy = isDouble ? spec.doubleJumpVel : spec.jumpVel;
    h.grounded = false;
    h.jumpsRemaining -= 1;
    h.attackPhase = 'none';
    h.queuedAttack = false;
    h.action = isDouble ? 'double_jump' : 'jump';
    if (isDouble) h.doubleJumpSpin = Math.PI * 2;
    spawnSparks(state, h.x, h.y + 0.1, spec.glow, isDouble ? 10 : 5);
    state.events.push({ type: 'jump', isDouble });
  }

  if (h.doubleJumpSpin > 0) {
    h.doubleJumpSpin = Math.max(0, h.doubleJumpSpin - dt * 15);
  }

  // Gravity & one-way platform landing
  const prevY = h.y;
  if (h.dashTimer <= 0) {
    h.vy -= 36.0 * dt;
  }
  h.x += h.vx * dt;
  h.y += h.vy * dt;

  // Bounds
  h.x = Math.max(state.minX + 1.0, Math.min(state.maxX - 1.0, h.x));

  const wasGrounded = h.grounded;
  h.grounded = false;

  if (h.vy <= 0) {
    for (const p of state.platforms) {
      const halfW = p.width * 0.5 + 0.35;
      if (h.x >= p.x - halfW && h.x <= p.x + halfW) {
        if (prevY >= p.y - 0.12 && h.y <= p.y) {
          h.y = p.y;
          h.vy = 0;
          h.grounded = true;
          h.jumpsRemaining = 2;
          break;
        }
      }
    }
  }

  if (!h.grounded && h.y <= state.groundY) {
    h.y = state.groundY;
    h.vy = 0;
    h.grounded = true;
    h.jumpsRemaining = 2;
  }

  if (h.grounded && !wasGrounded) {
    h.landTimer = 0.14;
    state.events.push({ type: 'land' });
  }

  // Set locomotion action if not dashing/attacking
  if (h.dashTimer <= 0 && !isAttackAction(h.action)) {
    if (!h.grounded) {
      if (h.doubleJumpSpin > 0) h.action = 'double_jump';
      else h.action = h.vy > 0.5 ? 'jump' : 'fall';
    } else if (h.landTimer > 0 && Math.abs(h.vx) < 1.2) {
      h.action = 'land';
    } else if (Math.abs(h.vx) > 0.9) {
      h.action = 'run';
    } else {
      h.action = 'idle';
    }
  }

  // Update Enemies
  for (const e of state.enemies) {
    e.animTime += dt;
    e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);

    if (!e.alive) {
      e.respawnTimer -= dt;
      if (e.respawnTimer <= 0) {
        e.alive = true;
        e.hp = e.maxHp;
        e.x = e.patrolCenterX;
        e.y = 0;
        e.vx = 0;
        e.vy = 0;
        e.aiState = 'patrol';
        spawnSparks(state, e.x, 1.0, '#67e8f9', 16);
        state.events.push({ type: 'enemy_respawn', enemyId: e.id, x: e.x, y: e.y });
      }
      continue;
    }

    const dx = h.x - e.x;
    const dist = Math.abs(dx);

    if (e.aiState === 'stagger') {
      e.stateTimer -= dt;
      e.vx *= Math.exp(-7 * dt);
      if (e.stateTimer <= 0) e.aiState = 'chase';
    } else if (e.aiState === 'windup') {
      e.stateTimer -= dt;
      e.vx *= Math.exp(-9 * dt);
      if (e.stateTimer <= 0) {
        e.aiState = 'lunge';
        e.stateTimer = 0.28;
        e.vx = e.facing * 12.5;
        e.vy = 4.5;
      }
    } else if (e.aiState === 'lunge') {
      e.stateTimer -= dt;
      if (Math.abs(h.x - e.x) < 1.6 && Math.abs(h.y - e.y) < 1.6 && h.iframeTimer <= 0 && h.hitFlashTimer <= 0) {
        h.hp = Math.max(10, h.hp - 12);
        h.hitFlashTimer = 0.22;
        h.iframeTimer = 0.6;
        h.vx = (h.x >= e.x ? 1 : -1) * 7.5;
        state.events.push({ type: 'hero_hit', amount: 12 });
      }
      if (e.stateTimer <= 0) {
        e.aiState = 'recover';
        e.stateTimer = 0.55;
        e.attackCooldown = 1.9;
      }
    } else if (e.aiState === 'recover') {
      e.stateTimer -= dt;
      e.vx *= Math.exp(-8 * dt);
      if (e.stateTimer <= 0) e.aiState = 'patrol';
    } else {
      if (dist < 7.2) {
        e.aiState = 'chase';
        e.facing = dx >= 0 ? 1 : -1;
        if (dist > 3.1) {
          e.vx = e.facing * 3.8;
        } else if (e.attackCooldown <= 0) {
          e.aiState = 'windup';
          e.stateTimer = 0.55;
        } else {
          e.vx *= Math.exp(-8 * dt);
        }
      } else {
        e.aiState = 'patrol';
        if (e.x > e.patrolCenterX + e.patrolHalfWidth) e.facing = -1;
        if (e.x < e.patrolCenterX - e.patrolHalfWidth) e.facing = 1;
        e.vx = e.facing * 2.1;
      }
    }

    e.vy -= 28.0 * dt;
    e.x = Math.max(state.minX + 1.5, Math.min(state.maxX - 1.5, e.x + e.vx * dt));
    e.y += e.vy * dt;
    if (e.y < 0) {
      e.y = 0;
      e.vy = 0;
    }
  }

  // Projectiles
  const aliveProj = [];
  for (const pr of state.projectiles) {
    pr.life += dt;
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    for (const e of state.enemies) {
      if (!e.alive || pr.hitIds.includes(e.id)) continue;
      if (Math.abs(e.x - pr.x) < pr.radius + e.width * 0.35 && Math.abs(e.y + 1.0 - pr.y) < pr.radius + 1.0) {
        pr.hitIds.push(e.id);
        damageV3Enemy(state, e, pr.damage, true, pr.facing * 8.0, 0.04, 0.25);
      }
    }
    if (pr.life < pr.maxLife) aliveProj.push(pr);
  }
  state.projectiles = aliveProj;

  // Slashes, Sparks, Damages
  state.slashes = state.slashes
    .map((s) => ({ ...s, age: s.age + dt }))
    .filter((s) => s.age < s.duration);
  state.sparks = state.sparks
    .map((p) => ({
      ...p,
      life: p.life + dt,
      x: p.x + p.vx * dt,
      y: p.y + p.vy * dt,
      vy: p.vy - 9.0 * dt
    }))
    .filter((p) => p.life < p.maxLife);
  state.damages = state.damages
    .map((d) => ({ ...d, age: d.age + dt, y: d.y + 1.8 * dt }))
    .filter((d) => d.age < d.duration);
}

export function drainV3Events(state: V3SliceState) {
  const out = state.events;
  state.events = [];
  return out;
}
