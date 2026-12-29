import type {
  V4AttackPhase,
  V4ExplorationState,
  V4FormId,
  V4HeroAction,
  V4Input,
  V4WolfEnemy,
  V4ZoneId,
  V7SaveData
} from './explorationTypes';
import { computeHeroBonuses } from './saveSystem';

export const V4_MIN_X = -44;
export const V4_MAX_X = 46;
export const V4_COYOTE_TIME = 0.1;
export const V4_JUMP_BUFFER_TIME = 0.1;
export const V4_HOLLOW_FLOOR_Y = -4.2;

/**
 * Undulating deep-forest terrain height across the 90m valley.
 * Keeps key combat/gate/lore anchors strictly at y = 0 while sculpting rolling hills
 * and carving two dark Sunken Root Hollows (Tier 0, y = -4.2m) beneath drop-grate bridges.
 */
export function getV4TerrainY(x: number): number {
  // Tier 0 sunken hollows beneath mossy drop-grate root bridges
  if (x > -23.6 && x < -18.0) return V4_HOLLOW_FLOOR_Y;
  if (x > 8.4 && x < 14.2) return V4_HOLLOW_FLOOR_Y;

  // Flat anchor zones for legacy tests, lore stones, bramble wall, gate & spawn
  if (x <= -38.0) return 0;
  if (x >= -29.0 && x <= -23.6) return 0;
  if (x >= -18.0 && x <= -5.0) return 0;
  if (x >= 2.8 && x <= 8.4) return 0;
  if (x >= 14.2 && x <= 18.0) return 0;
  if (x >= 25.0 && x <= 33.8) return 0;

  // Gentle organic mossy knolls elsewhere
  if (x > -38.0 && x < -29.0) {
    return Math.sin(((x + 38.0) / 9.0) * Math.PI) * 0.55;
  }
  if (x > -5.0 && x < 2.8) {
    return Math.sin(((x + 5.0) / 7.8) * Math.PI) * 0.72;
  }
  if (x > 18.0 && x < 25.0) {
    return Math.sin(((x - 18.0) / 7.0) * Math.PI) * 0.65;
  }
  if (x > 33.8 && x < 44.0) {
    return Math.sin(((x - 33.8) / 10.2) * Math.PI) * 0.8;
  }
  return 0;
}

export function getV4TerrainSlope(x: number): number {
  const dx = 0.25;
  const y0 = getV4TerrainY(x - dx);
  const y1 = getV4TerrainY(x + dx);
  if (Math.abs(y1 - y0) > 1.2) return 0; // Ignore cliff edges of sunken hollows
  return Math.max(-0.32, Math.min(0.32, Math.atan2(y1 - y0, dx * 2)));
}

export const V4_ZONE_NAMES: Record<V4ZoneId, string> = {
  moonlit_brook: 'Bờ Suối Ánh Trăng',
  briar_hollow: 'Hẻm Gai Tối',
  sealed_gate: 'Cổng Cổ Ngữ',
  memory_sanctuary: 'Thánh Địa Ký Ức'
};

export interface V4FormConfig {
  id: V4FormId;
  order: 1 | 2;
  name: string;
  moveSpeed: number;
  jumpVel: number;
  doubleJumpVel: number;
  dashSpeed: number;
  dashCooldown: number;
  atk: number;
  brambleDmg: number;
  color: string;
  glow: string;
}

export const V4_FORMS: Record<V4FormId, V4FormConfig> = {
  moonlit: {
    id: 'moonlit',
    order: 1,
    name: 'Nguyệt Linh',
    moveSpeed: 5.3,
    jumpVel: 17.8,
    doubleJumpVel: 16.0,
    dashSpeed: 13.0,
    dashCooldown: 0.64,
    atk: 26,
    brambleDmg: 1,
    color: '#e8fbff',
    glow: '#67e8f9'
  },
  knight: {
    id: 'knight',
    order: 2,
    name: 'Hộ Vệ Rừng',
    moveSpeed: 4.5,
    jumpVel: 17.2,
    doubleJumpVel: 15.2,
    dashSpeed: 11.2,
    dashCooldown: 0.86,
    atk: 36,
    brambleDmg: 2, // Shatters Bramble Wall in 1 strike!
    color: '#c9f8e1',
    glow: '#34d399'
  }
};

interface AttackSpec {
  anticipation: number;
  swing: number;
  followThrough: number;
  rangeX: number;
  rangeY: number;
  dmgMult: number;
  lungeVx: number;
  hitStop: number;
  shake: number;
}

export const V4_ATTACK_SPECS: Record<'attack1' | 'attack2' | 'attack3' | 'skill1', AttackSpec> = {
  attack1: {
    anticipation: 0.1,
    swing: 0.19,
    followThrough: 0.22,
    rangeX: 3.1,
    rangeY: 2.3,
    dmgMult: 1.0,
    lungeVx: 3.2,
    hitStop: 0.032,
    shake: 0.14
  },
  attack2: {
    anticipation: 0.09,
    swing: 0.18,
    followThrough: 0.2,
    rangeX: 3.4,
    rangeY: 2.6,
    dmgMult: 1.28,
    lungeVx: 3.8,
    hitStop: 0.038,
    shake: 0.2
  },
  attack3: {
    anticipation: 0.12,
    swing: 0.22,
    followThrough: 0.26,
    rangeX: 4.0,
    rangeY: 2.9,
    dmgMult: 1.75,
    lungeVx: 5.0,
    hitStop: 0.055,
    shake: 0.3
  },
  skill1: {
    anticipation: 0.11,
    swing: 0.25,
    followThrough: 0.3,
    rangeX: 4.6,
    rangeY: 3.4,
    dmgMult: 2.15,
    lungeVx: 7.2,
    hitStop: 0.065,
    shake: 0.35
  }
};

function isAttack(a: V4HeroAction): a is 'attack1' | 'attack2' | 'attack3' | 'skill1' {
  return a === 'attack1' || a === 'attack2' || a === 'attack3' || a === 'skill1';
}

function nextId(state: V4ExplorationState, prefix: string): string {
  state.nextId += 1;
  return `${prefix}_${state.nextId}`;
}

function rand(state: V4ExplorationState): number {
  state.rngState = (state.rngState * 1664525 + 1013904223) >>> 0;
  return state.rngState / 0xffffffff;
}

function spawnParticles(
  state: V4ExplorationState,
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 7.5
): void {
  for (let i = 0; i < count; i += 1) {
    const a = rand(state) * Math.PI * 2;
    const s = speed * (0.4 + rand(state) * 0.9);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s + 1.8,
      life: 0,
      maxLife: 0.35 + rand(state) * 0.35,
      size: 0.09 + rand(state) * 0.14,
      color
    });
  }
}

function showWhisper(state: V4ExplorationState, title: string, whisper: string, dur = 4.6): void {
  state.whisperTitle = title;
  state.whisperText = whisper;
  state.whisperTimer = dur;
  state.events.push({ type: 'lore_whisper', title, whisper });
}

export function createV4ExplorationState(initialForm: V4FormId = 'moonlit'): V4ExplorationState {
  return {
    minX: V4_MIN_X,
    maxX: V4_MAX_X,
    time: 0,
    playTimeSec: 0,
    regionId: 'ancient_canopy',
    essence: 0,
    bonuses: { bonusMaxHp: 0, bonusAtk: 0, wispCdMult: 1, dashCdMult: 1 },
    activeShrineId: 'sanctuary_brook',
    sanctuaries: [
      { id: 'sanctuary_brook', name: 'Đền Bờ Suối', x: -39.8, y: 0, regionId: 'ancient_canopy', discovered: true },
      { id: 'sanctuary_heart', name: 'Đền Thánh Địa', x: 39.5, y: 0, regionId: 'ancient_canopy', discovered: false }
    ],
    soulShards: [
      { id: 'shard_c1_hollow', label: 'Mảnh Rễ Sâu', x: -22.2, y: -2.9, regionId: 'ancient_canopy', collected: false },
      { id: 'shard_c1_canopy', label: 'Mảnh Đỉnh Tán', x: -34.0, y: 13.8, regionId: 'ancient_canopy', collected: false },
      { id: 'shard_c1_east', label: 'Mảnh Đông Lâm', x: 22.8, y: 11.2, regionId: 'ancient_canopy', collected: false }
    ],
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    zone: 'moonlit_brook',
    platforms: [
      // Tier 1: Keep platforms[0] intact for AC-1 unit test!
      { id: 'p_start_l', x: -34.5, y: 2.2, width: 5.5, style: 'root' },
      // Tier 0: Sunken Root Hollow drop-grates (y=0) & dark cavern ledges (y=-2.0)
      { id: 'p_grate_w', x: -20.8, y: 0.0, width: 6.2, style: 'root', dropGrate: true },
      { id: 'p_cav_w1', x: -21.0, y: -2.0, width: 3.4, style: 'moss_stone' },
      { id: 'p_grate_e', x: 11.3, y: 0.0, width: 6.4, style: 'root', dropGrate: true },
      { id: 'p_cav_e1', x: 11.2, y: -2.0, width: 3.6, style: 'moss_stone' },
      // Tier 1–2: Moonlit Brook -> Mid Canopy
      { id: 'p_west_mid', x: -26.5, y: 4.3, width: 5.2, style: 'canopy' },
      { id: 'p_west_high', x: -33.2, y: 6.6, width: 5.8, style: 'canopy' },
      { id: 'p_west_alcove', x: -40.0, y: 8.6, width: 5.8, style: 'moss_stone' },
      { id: 'p_brook_1', x: -18.5, y: 2.3, width: 5.4, style: 'root' },
      { id: 'p_brook_2', x: -10.5, y: 4.6, width: 5.4, style: 'canopy' },
      { id: 'p_brook_3', x: -11.0, y: 7.6, width: 5.0, style: 'canopy' },
      // Tier 2: Central Briar Hollow -> over or through Bramble Wall (x = 4.5)
      { id: 'p_hollow_entry', x: -2.5, y: 2.5, width: 5.2, style: 'root' },
      { id: 'p_hollow_mid', x: -2.2, y: 5.8, width: 5.0, style: 'canopy' },
      { id: 'p_hollow_top', x: 4.6, y: 5.8, width: 5.6, style: 'canopy' },
      { id: 'p_hollow_hi', x: 4.8, y: 9.2, width: 5.2, style: 'canopy' },
      { id: 'p_secret_low', x: 10.6, y: 2.4, width: 5.6, style: 'moss_stone' },
      // Tier 2: East Ridge -> Alpha Wolf Arena
      { id: 'p_east_1', x: 17.5, y: 4.6, width: 5.4, style: 'root' },
      { id: 'p_east_2', x: 23.2, y: 6.8, width: 5.4, style: 'canopy' },
      { id: 'p_east_3', x: 22.8, y: 9.8, width: 5.0, style: 'canopy' },
      // Tier 3: High Moonlit Canopy Crown (sweeping view over deep forest!)
      { id: 'p_crown_w', x: -38.2, y: 13.0, width: 6.0, style: 'canopy' },
      { id: 'p_crown_w2', x: -29.8, y: 13.8, width: 5.6, style: 'canopy' },
      { id: 'p_crown_mid', x: -4.0, y: 12.6, width: 5.8, style: 'canopy' },
      { id: 'p_crown_e', x: 22.8, y: 11.6, width: 5.4, style: 'canopy' },
      // Gate Courtyard & Hidden Memory Sanctuary
      { id: 'p_gate_l', x: 28.0, y: 2.2, width: 4.6, style: 'moss_stone' },
      { id: 'p_sanc_1', x: 37.5, y: 2.6, width: 5.4, style: 'moss_stone' },
      { id: 'p_sanc_heart', x: 41.8, y: 4.8, width: 5.4, style: 'canopy' }
    ],
    climbWalls: [
      { id: 'cw_w1', x: -31.0, yMin: 1.6, yMax: 13.2, width: 1.4 },
      { id: 'cw_w2', x: -14.2, yMin: 0.6, yMax: 10.6, width: 1.4 },
      { id: 'cw_mid', x: 1.4, yMin: 0.6, yMax: 12.2, width: 1.4 },
      { id: 'cw_e1', x: 16.5, yMin: 0.6, yMax: 10.8, width: 1.4 },
      { id: 'cw_sanc', x: 34.8, yMin: 0.6, yMax: 8.4, width: 1.4 }
    ],
    bouncePads: [
      { id: 'bp_cav_w', x: -20.8, y: V4_HOLLOW_FLOOR_Y, radius: 1.2, bounceVel: 22.2, squishTimer: 0 },
      { id: 'bp_cav_e', x: 11.3, y: V4_HOLLOW_FLOOR_Y, radius: 1.2, bounceVel: 22.2, squishTimer: 0 },
      { id: 'bp_west_1', x: -38.5, y: 8.6, radius: 1.15, bounceVel: 20.8, squishTimer: 0 },
      { id: 'bp_mid_1', x: -10.5, y: 4.6, radius: 1.15, bounceVel: 19.6, squishTimer: 0 },
      { id: 'bp_mid_2', x: 4.6, y: 5.8, radius: 1.15, bounceVel: 19.8, squishTimer: 0 },
      { id: 'bp_east_1', x: 23.2, y: 6.8, radius: 1.15, bounceVel: 19.8, squishTimer: 0 }
    ],
    updrafts: [
      { id: 'ud_w', x: -20.0, yMin: -4.0, yMax: 14.2, width: 3.2, liftAccel: 62.0 },
      { id: 'ud_e', x: 19.5, yMin: 0.0, yMax: 13.5, width: 3.2, liftAccel: 62.0 }
    ],
    brambleWall: {
      id: 'bramble_main',
      x: 4.5,
      y: 0,
      width: 1.5,
      height: 5.2,
      hp: 2,
      maxHp: 2,
      broken: false,
      hitFlashTimer: 0
    },
    seals: [
      {
        id: 'seal_1',
        x: -38.2,
        y: 14.5,
        collected: false,
        zone: 'moonlit_brook',
        label: 'Ấn Ánh Trăng'
      },
      {
        id: 'seal_2',
        x: 11.3,
        y: -2.7,
        collected: false,
        zone: 'briar_hollow',
        label: 'Ấn Gai Rừng'
      },
      {
        id: 'seal_3',
        x: 22.8,
        y: 13.0,
        collected: false,
        zone: 'sealed_gate',
        label: 'Ấn Cổ Ngữ'
      }
    ],
    loreStones: [
      {
        id: 'lore_1',
        x: -24.5,
        y: 0,
        title: 'Bia Rừng Thứ I',
        whisper: 'Khi vầng trăng khuất sau tán rễ cổ, ba Ấn Linh Hồn đã tản mát để giữ lại tia sáng cuối cùng.',
        discovered: false
      },
      {
        id: 'lore_2',
        x: 7.8,
        y: 0,
        title: 'Bia Rừng Thứ II',
        whisper: 'Tường gai không sinh ra để giam cầm — nó che giấu Ký Ức trước cơn thịnh nộ của bóng đêm.',
        discovered: false
      },
      {
        id: 'lore_3',
        x: 26.2,
        y: 0,
        title: 'Bia Rừng Thứ III',
        whisper: 'Hãy đặt ba Ấn lên Bệ Cổ Ngữ. Cổng Thánh Địa sẽ trả lời người mang trái tim thuần khiết.',
        discovered: false
      }
    ],
    pedestalX: 28.4,
    gateX: 32.0,
    gateState: 'sealed',
    gateOpenProgress: 0,
    heartX: 41.8,
    heartY: 6.2,
    mysteryRevealed: false,
    whisperTitle: 'Thung Lũng Cổ Thụ',
    whisperText: 'Khám phá rừng cổ, phá tường gai bí mật và tìm 3 Ấn Linh Hồn để mở Cổng Thánh Địa.',
    whisperTimer: 5.5,
    hero: {
      x: -28.0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: true,
      coyoteTimer: V4_COYOTE_TIME,
      jumpBufferTimer: 0,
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
      wispCooldown: 1.0,
      runCycle: 0,
      animTime: 0,
      doubleJumpSpin: 0,
      wallSlideDir: 0,
      dropThroughTimer: 0,
      gaitBlend: 0,
      groundSlope: 0
    },
    wolves: [
      {
        id: 'wolf_1',
        isAlpha: false,
        x: -11.5,
        y: 0,
        vx: 0,
        vy: 0,
        facing: -1,
        patrolMinX: -17.5,
        patrolMaxX: -5.5,
        hp: 120,
        maxHp: 120,
        alive: true,
        dissolveTimer: 0,
        aiState: 'patrol',
        stateTimer: 0,
        hitFlashTimer: 0,
        attackCooldown: 1.2,
        walkCycle: 0,
        animTime: 0,
        scale: 1.0
      },
      {
        id: 'wolf_2',
        isAlpha: false,
        x: 13.5,
        y: 0,
        vx: 0,
        vy: 0,
        facing: -1,
        patrolMinX: 7.2,
        patrolMaxX: 18.5,
        hp: 145,
        maxHp: 145,
        alive: true,
        dissolveTimer: 0,
        aiState: 'patrol',
        stateTimer: 0,
        hitFlashTimer: 0,
        attackCooldown: 1.5,
        walkCycle: 1.4,
        animTime: 0.7,
        scale: 1.05
      },
      {
        id: 'wolf_alpha',
        isAlpha: true,
        x: 22.8,
        y: 0,
        vx: 0,
        vy: 0,
        facing: -1,
        patrolMinX: 17.0,
        patrolMaxX: 26.8,
        hp: 240,
        maxHp: 240,
        alive: true,
        dissolveTimer: 0,
        aiState: 'patrol',
        stateTimer: 0,
        hitFlashTimer: 0,
        attackCooldown: 1.3,
        walkCycle: 2.3,
        animTime: 1.5,
        scale: 1.32
      }
    ],
    projectiles: [],
    particles: [],
    damages: [],
    events: [],
    nextId: 1,
    rngState: 0x99d1c34f
  };
}

export function getCollectedSealCount(state: V4ExplorationState): number {
  let c = 0;
  for (const s of state.seals) if (s.collected) c += 1;
  return c;
}

export function switchV4Form(state: V4ExplorationState, form: V4FormId): boolean {
  if (state.hero.form === form || state.hero.formSwitchCooldown > 0) return false;
  state.hero.form = form;
  state.hero.formSwitchCooldown = 0.25;
  state.hero.formFlashTimer = 0.28;
  spawnParticles(state, state.hero.x, state.hero.y + 1.25, V4_FORMS[form].glow, 12, 6.2);
  state.events.push({ type: 'form_switch', form });
  return true;
}

export function startV4Attack(state: V4ExplorationState, kind: 'combo' | 'skill1'): boolean {
  const h = state.hero;
  if (kind === 'skill1') {
    if (h.skill1Cooldown > 0) return false;
    const sp = V4_ATTACK_SPECS.skill1;
    h.action = 'skill1';
    h.actionTimer = 0;
    h.attackPhase = 'anticipation';
    h.attackProgress = 0;
    h.attackDuration = sp.anticipation + sp.swing + sp.followThrough;
    h.attackHitIds = [];
    h.skill1Cooldown = 1.35;
    h.iframeTimer = Math.max(h.iframeTimer, 0.28);
    h.queuedAttack = false;
    if (h.form === 'moonlit') {
      h.vy = Math.max(h.vy, 5.6);
      h.grounded = false;
    }
    return true;
  }

  if (isAttack(h.action)) {
    if (h.attackProgress > 0.32 && h.action !== 'skill1') {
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
  const sp = V4_ATTACK_SPECS[act];

  h.comboStep = nextStep;
  h.action = act;
  h.actionTimer = 0;
  h.attackPhase = 'anticipation';
  h.attackProgress = 0;
  h.attackDuration = sp.anticipation + sp.swing + sp.followThrough;
  h.attackHitIds = [];
  h.comboWindowTimer = 0.92;
  h.queuedAttack = false;
  return true;
}

export function triggerV4Dash(state: V4ExplorationState, moveX?: number): boolean {
  const h = state.hero;
  if (h.dashCooldown > 0 || h.dashTimer > 0) return false;
  const cfg = V4_FORMS[h.form];
  if (moveX && Math.abs(moveX) > 0.1) h.facing = moveX > 0 ? 1 : -1;
  h.dashTimer = 0.26;
  h.dashCooldown = cfg.dashCooldown * state.bonuses.dashCdMult;
  h.iframeTimer = Math.max(h.iframeTimer, 0.28);
  h.action = 'dash';
  h.attackPhase = 'none';
  h.vx = h.facing * cfg.dashSpeed;
  h.vy = 0;
  spawnParticles(state, h.x, h.y + 1.0, cfg.glow, 9, 6.0);
  state.events.push({ type: 'dash', form: h.form });
  return true;
}

function damageWolf(
  state: V4ExplorationState,
  w: V4WolfEnemy,
  dmg: number,
  crit: boolean,
  knockX: number,
  hitStop: number,
  shake: number
): void {
  if (!w.alive) return;
  w.hp = Math.max(0, w.hp - dmg);
  w.hitFlashTimer = 0.14;
  w.vx = knockX * (w.isAlpha ? 0.55 : 1.0);
  w.vy = Math.max(w.vy, crit ? 4.2 : 2.2);
  w.aiState = 'stagger';
  w.stateTimer = crit ? 0.42 : 0.26;
  state.hitStopTimer = Math.max(state.hitStopTimer, hitStop);
  state.shakeTimer = Math.max(state.shakeTimer, 0.16);
  state.shakeIntensity = Math.max(state.shakeIntensity, shake);

  state.damages.push({
    id: nextId(state, 'd'),
    x: w.x + (rand(state) - 0.5) * 0.5,
    y: w.y + 2.2 * w.scale,
    amount: Math.round(dmg),
    crit,
    age: 0,
    duration: 0.72
  });
  spawnParticles(state, w.x, w.y + 1.0 * w.scale, crit ? '#fde047' : V4_FORMS[state.hero.form].glow, crit ? 13 : 7, 8.2);
  state.events.push({ type: 'hit', amount: Math.round(dmg), crit, x: w.x, y: w.y });

  if (w.hp <= 0) {
    w.alive = false;
    w.dissolveTimer = 1.0;
    const reward = w.isAlpha ? 35 : 15;
    state.essence += reward;
    spawnParticles(state, w.x, w.y + 1.0, '#c084fc', 24, 9.5);
    state.events.push({ type: 'essence_gain', amount: reward, total: state.essence, x: w.x, y: w.y + 1.2 });
    state.events.push({ type: 'wolf_ko', x: w.x, y: w.y, isAlpha: w.isAlpha });
  }
}

function checkSwingHits(state: V4ExplorationState, act: 'attack1' | 'attack2' | 'attack3' | 'skill1'): void {
  const h = state.hero;
  const cfg = V4_FORMS[h.form];
  const sp = V4_ATTACK_SPECS[act];
  const isOmni = act === 'skill1' && h.form === 'moonlit';

  // Shatterable Bramble Wall check
  const bw = state.brambleWall;
  if (!bw.broken && !h.attackHitIds.includes(bw.id)) {
    const dx = bw.x - h.x;
    const dy = (bw.y + bw.height * 0.5) - (h.y + 1.2);
    if ((isOmni || dx * h.facing >= -0.8) && Math.abs(dx) <= sp.rangeX + bw.width * 0.6 && Math.abs(dy) <= bw.height * 0.65) {
      h.attackHitIds.push(bw.id);
      bw.hp = Math.max(0, bw.hp - cfg.brambleDmg);
      bw.hitFlashTimer = 0.18;
      state.shakeTimer = Math.max(state.shakeTimer, 0.22);
      state.shakeIntensity = Math.max(state.shakeIntensity, 0.28);
      spawnParticles(state, bw.x, h.y + 1.5, '#6ee7b7', 12, 8.0);
      state.events.push({ type: 'bramble_hit', x: bw.x, y: h.y + 1.5 });
      if (bw.hp <= 0) {
        bw.broken = true;
        spawnParticles(state, bw.x, 2.2, '#34d399', 26, 10.5);
        showWhisper(state, 'Lối Bí Mật Đã Mở', 'Mảng gai tan thành cánh hoa sáng — Ấn Gai Rừng đang phát quang ngay phía sau!');
        state.events.push({ type: 'bramble_break', x: bw.x, y: 2.2 });
      }
    }
  }

  // Wolves check
  for (const w of state.wolves) {
    if (!w.alive || h.attackHitIds.includes(w.id)) continue;
    const dx = w.x - h.x;
    const dy = (w.y + 1.0 * w.scale) - (h.y + 1.2);
    const inFront = isOmni || dx * h.facing >= -1.0;
    if (inFront && Math.abs(dx) <= sp.rangeX + 0.65 * w.scale && Math.abs(dy) <= sp.rangeY) {
      h.attackHitIds.push(w.id);
      const crit = act === 'attack3' || act === 'skill1';
      damageWolf(
        state,
        w,
        Math.round((cfg.atk + state.bonuses.bonusAtk) * sp.dmgMult),
        crit,
        (dx >= 0 ? 1 : -1) * (crit ? 9.2 : 5.0),
        sp.hitStop,
        sp.shake
      );
    }
  }
}

export function stepV4Exploration(state: V4ExplorationState, input: V4Input, rawDt: number): void {
  const dt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0, rawDt)) : 0;
  state.time += dt;
  state.playTimeSec += dt;
  state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.shakeTimer <= 0) state.shakeIntensity = 0;

  if (state.whisperTimer > 0) {
    state.whisperTimer = Math.max(0, state.whisperTimer - dt);
    if (state.whisperTimer <= 0) {
      state.whisperTitle = null;
      state.whisperText = null;
    }
  }

  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - dt);
    return;
  }

  const h = state.hero;
  const cfg = V4_FORMS[h.form];
  h.animTime += dt;
  h.landTimer = Math.max(0, h.landTimer - dt);
  h.comboWindowTimer = Math.max(0, h.comboWindowTimer - dt);
  if (h.comboWindowTimer <= 0 && !isAttack(h.action)) h.comboStep = 0;
  h.dashCooldown = Math.max(0, h.dashCooldown - dt);
  h.iframeTimer = Math.max(0, h.iframeTimer - dt);
  h.skill1Cooldown = Math.max(0, h.skill1Cooldown - dt);
  h.formSwitchCooldown = Math.max(0, h.formSwitchCooldown - dt);
  h.formFlashTimer = Math.max(0, h.formFlashTimer - dt);
  h.hitFlashTimer = Math.max(0, h.hitFlashTimer - dt);
  h.jumpBufferTimer = input.jumpPressed ? V4_JUMP_BUFFER_TIME : Math.max(0, h.jumpBufferTimer - dt);
  h.dropThroughTimer = Math.max(0, h.dropThroughTimer - dt);

  for (const bp of state.bouncePads) {
    bp.squishTimer = Math.max(0, bp.squishTimer - dt);
  }
  state.brambleWall.hitFlashTimer = Math.max(0, state.brambleWall.hitFlashTimer - dt);

  // Drop through one-way platforms & mossy root grates into Tier 0 Sunken Root Hollows
  if (input.downPressed && h.grounded && h.dashTimer <= 0) {
    const standingOnPlatform = state.platforms.some(
      (p) => Math.abs(h.x - p.x) <= p.width * 0.48 && Math.abs(h.y - p.y) < 0.2
    );
    if (standingOnPlatform) {
      h.dropThroughTimer = 0.24;
      h.grounded = false;
      h.y -= 0.16;
      h.vy = Math.min(h.vy, -2.8);
      h.action = 'fall';
    }
  }

  if (input.dashPressed) triggerV4Dash(state, input.moveX);
  if (input.skill1Pressed) startV4Attack(state, 'skill1');
  if (input.attackPressed) startV4Attack(state, 'combo');

  const moveDir = Math.max(-1, Math.min(1, input.moveX));

  if (h.dashTimer > 0) {
    h.dashTimer = Math.max(0, h.dashTimer - dt);
    h.action = 'dash';
    if (h.dashTimer <= 0) {
      h.vx *= 0.45;
      h.action = h.grounded ? 'idle' : 'fall';
    }
  } else if (isAttack(h.action)) {
    const act = h.action;
    const sp = V4_ATTACK_SPECS[act];
    const prevPhase: V4AttackPhase = h.attackPhase;
    h.actionTimer += dt;
    h.attackProgress = Math.min(1, h.actionTimer / Math.max(0.01, h.attackDuration));

    if (h.actionTimer < sp.anticipation) {
      h.attackPhase = 'anticipation';
    } else if (h.actionTimer < sp.anticipation + sp.swing) {
      h.attackPhase = 'swing';
      if (prevPhase === 'anticipation') {
        h.vx = h.facing * sp.lungeVx;
        state.events.push({ type: 'attack_swing', action: act, form: h.form });
      }
      checkSwingHits(state, act);
    } else {
      h.attackPhase = 'follow_through';
    }

    h.vx *= Math.exp(-8.5 * dt);
    if (h.actionTimer >= h.attackDuration) {
      h.attackPhase = 'none';
      h.attackProgress = 0;
      const chain = h.queuedAttack && act !== 'skill1';
      h.queuedAttack = false;
      h.action = h.grounded ? 'idle' : 'fall';
      if (chain) startV4Attack(state, 'combo');
    }
  } else {
    const targetVx = moveDir * cfg.moveSpeed;
    const accel = h.grounded ? 22.0 : 15.0;
    h.vx += (targetVx - h.vx) * Math.min(1, accel * dt);
    if (Math.abs(moveDir) > 0.1) h.facing = moveDir > 0 ? 1 : -1;
  }

  // Coyote time + Jump buffer + Double Jump (natural air-kick, ZERO sprite spin!)
  if (h.grounded) h.coyoteTimer = V4_COYOTE_TIME;
  else h.coyoteTimer = Math.max(0, h.coyoteTimer - dt);

  if (h.jumpBufferTimer > 0 && h.dashTimer <= 0) {
    if (h.wallSlideDir !== 0 && !h.grounded) {
      const kickDir = -h.wallSlideDir as 1 | -1;
      h.vx = kickDir * 8.2;
      h.vy = cfg.jumpVel * 0.99;
      h.facing = kickDir;
      h.wallSlideDir = 0;
      h.jumpBufferTimer = 0;
      h.jumpsRemaining = 1;
      h.attackPhase = 'none';
      h.action = 'jump';
      h.actionTimer = 0;
      spawnParticles(state, h.x - kickDir * 0.4, h.y + 0.6, '#86efac', 8, 4.4);
      state.events.push({ type: 'wall_jump', x: h.x, y: h.y });
    } else if (h.coyoteTimer > 0) {
      h.vy = cfg.jumpVel;
      h.grounded = false;
      h.coyoteTimer = 0;
      h.jumpBufferTimer = 0;
      h.jumpsRemaining = 1;
      h.attackPhase = 'none';
      h.action = 'jump';
      h.actionTimer = 0;
      h.doubleJumpSpin = 0;
      spawnParticles(state, h.x, h.y + 0.15, cfg.glow, 6, 3.6);
      state.events.push({ type: 'jump', isDouble: false });
    } else if (h.jumpsRemaining > 0) {
      h.vy = cfg.doubleJumpVel;
      h.grounded = false;
      h.jumpBufferTimer = 0;
      h.jumpsRemaining = 0;
      h.attackPhase = 'none';
      h.action = 'double_jump';
      h.actionTimer = 0;
      h.doubleJumpSpin = 0;
      spawnParticles(state, h.x, h.y + 0.18, cfg.glow, 12, 4.8);
      state.events.push({ type: 'jump', isDouble: true });
    }
  }

  h.doubleJumpSpin = 0;
  if (h.action === 'double_jump' && !h.grounded) h.actionTimer += dt;

  const prevX = h.x;
  const prevY = h.y;
  // Wind Updraft lift inside tall vertical forest shafts!
  let inUpdraft = false;
  for (const ud of state.updrafts) {
    if (Math.abs(h.x - ud.x) <= ud.width * 0.5 && h.y >= ud.yMin && h.y <= ud.yMax) {
      inUpdraft = true;
      h.vy = Math.min(13.2, h.vy + ud.liftAccel * dt);
      h.grounded = false;
      h.jumpsRemaining = Math.max(h.jumpsRemaining, 1);
      break;
    }
  }

  // Crisp 3-zone Ori/Hollow Knight gravity curve + variable jump height + terminal velocity cap!
  const jumpCut = h.vy > 2.4 && input.jumpHeld === false;
  const grav = inUpdraft
    ? 16.0
    : jumpCut
      ? 104.0
      : h.vy > 2.4
        ? 48.0
        : Math.abs(h.vy) <= 2.4
          ? 32.0
          : 76.0;
  if (h.dashTimer <= 0) h.vy = Math.max(-24.0, h.vy - grav * dt);

  // Climbable mossy trunk Wall-Slide detection (airborne only so ground movement is unobstructed!)
  h.wallSlideDir = 0;
  if (!h.grounded && h.dashTimer <= 0 && h.vy < 3.5) {
    for (const cw of state.climbWalls) {
      if (h.y + 0.9 >= cw.yMin && h.y <= cw.yMax && Math.abs(h.x - cw.x) <= cw.width * 0.5 + 0.65) {
        const pushDir: -1 | 0 | 1 = h.x < cw.x ? 1 : -1;
        if (Math.sign(moveDir) === pushDir || Math.abs(h.x - cw.x) <= cw.width * 0.5 + 0.35) {
          h.wallSlideDir = pushDir;
          h.vy = Math.max(h.vy, -2.6);
          h.facing = (-pushDir) as 1 | -1;
          h.jumpsRemaining = 1;
          break;
        }
      }
    }
  }

  h.x += h.vx * dt;
  h.y += h.vy * dt;

  // World bounds
  h.x = Math.max(state.minX + 1.2, Math.min(state.maxX - 1.2, h.x));

  // Solid Bramble Wall collision (can jump OVER canopy at y >= 5.2 or BREAK wall!)
  const bw = state.brambleWall;
  if (!bw.broken && h.y < bw.height - 0.15) {
    const halfW = bw.width * 0.5 + 0.55;
    if (prevX <= bw.x - halfW && h.x > bw.x - halfW) {
      h.x = bw.x - halfW;
      h.vx = 0;
    } else if (prevX >= bw.x + halfW && h.x < bw.x + halfW) {
      h.x = bw.x + halfW;
      h.vx = 0;
    }
  }

  // Sealed Spirit Gate barrier until gateState === 'open'
  if (state.gateState !== 'open') {
    const gateLeft = state.gateX - 0.9;
    if (prevX <= gateLeft && h.x > gateLeft) {
      h.x = gateLeft;
      h.vx = 0;
    }
  }

  // Ground & tight one-way platforms (exact wooden surface width — no floating off edges!)
  const wasGrounded = h.grounded;
  h.grounded = false;
  if (h.vy <= 0 && h.dropThroughTimer <= 0) {
    for (const p of state.platforms) {
      const halfW = p.width * (p.dropGrate ? 0.5 : 0.46);
      if (h.x >= p.x - halfW && h.x <= p.x + halfW && prevY >= p.y - 0.14 && h.y <= p.y) {
        h.y = p.y;
        h.vy = 0;
        h.grounded = true;
        h.jumpsRemaining = 2;
        h.groundSlope = 0;
        break;
      }
    }
  }
  const terrainY = getV4TerrainY(h.x);
  if (!h.grounded && h.y <= terrainY) {
    h.y = terrainY;
    h.vy = 0;
    h.grounded = true;
    h.jumpsRemaining = 2;
    h.groundSlope = getV4TerrainSlope(h.x);
  }
  // Keep hero gently inside vertical sunken hollow cliff walls when below y = -0.35
  if (h.y < -0.35) {
    if (prevX > -23.6 && prevX < -18.0) {
      if (h.x < -23.2) { h.x = -23.2; h.vx = Math.max(0, h.vx); }
      if (h.x > -18.4) { h.x = -18.4; h.vx = Math.min(0, h.vx); }
    } else if (prevX > 8.4 && prevX < 14.2) {
      if (h.x < 8.8) { h.x = 8.8; h.vx = Math.max(0, h.vx); }
      if (h.x > 13.8) { h.x = 13.8; h.vx = Math.min(0, h.vx); }
    }
  }

  // Glowing Bounce Mushroom pads!
  if (h.vy <= 2.5) {
    for (const bp of state.bouncePads) {
      if (Math.abs(h.x - bp.x) <= bp.radius && Math.abs(h.y - bp.y) <= 0.72) {
        h.vy = bp.bounceVel;
        h.grounded = false;
        h.jumpsRemaining = 2;
        h.wallSlideDir = 0;
        h.action = 'jump';
        h.actionTimer = 0;
        bp.squishTimer = 0.36;
        spawnParticles(state, bp.x, bp.y + 0.5, '#6ee7b7', 14, 7.2);
        state.events.push({ type: 'bounce', x: bp.x, y: bp.y });
        break;
      }
    }
  }

  if (h.grounded && !wasGrounded) {
    h.landTimer = 0.16;
    spawnParticles(state, h.x, h.y + 0.08, '#a7f3d0', 6, 3.0);
    state.events.push({ type: 'land' });
  }

  // Smooth feline gaitBlend: 0 = velvety cat walk (prowl) -> 1 = supple rotary gallop (run)
  const targetGait = h.grounded ? Math.max(0, Math.min(1, (Math.abs(h.vx) - 1.6) / Math.max(1, cfg.moveSpeed - 2.0))) : 1;
  h.gaitBlend += (targetGait - h.gaitBlend) * Math.min(1, dt * 8.5);

  // Continuous quadrupedal gait phase proportional to horizontal speed + mossy footstep dust!
  const prevRunCycle = h.runCycle;
  if (h.grounded && Math.abs(h.vx) > 0.3) {
    const rate = 1.15 + h.gaitBlend * 0.55;
    h.runCycle += Math.abs(h.vx) * dt * rate;
    if (Math.floor(prevRunCycle / Math.PI) !== Math.floor(h.runCycle / Math.PI)) {
      spawnParticles(state, h.x - h.facing * 0.25, h.y + 0.06, '#a7f3d0', 3, 2.2);
    }
  }

  if (h.dashTimer <= 0 && !isAttack(h.action)) {
    if (h.wallSlideDir !== 0 && !h.grounded) {
      h.action = 'wall_slide';
    } else if (!h.grounded) {
      h.action = h.action === 'double_jump' && h.vy > 0.2 ? 'double_jump' : h.vy > 0.4 ? 'jump' : 'fall';
    } else if (h.landTimer > 0 && Math.abs(h.vx) < 1.2) {
      h.action = 'land';
    } else if (input.downPressed && Math.abs(h.vx) < 2.2) {
      h.action = 'crouch';
    } else if (Math.abs(h.vx) > 0.45) {
      h.action = h.gaitBlend > 0.48 ? 'run' : 'prowl';
    } else {
      h.action = 'idle';
    }
  }

  // Zone tracking
  if (h.x < -6) state.zone = 'moonlit_brook';
  else if (h.x < 18.5) state.zone = 'briar_hollow';
  else if (h.x < 33.5) state.zone = 'sealed_gate';
  else state.zone = 'memory_sanctuary';

  // Moonlit Wisp Companion auto-bolt
  if (h.form === 'moonlit') {
    h.wispCooldown -= dt;
    if (h.wispCooldown <= 0) {
      let target: V4WolfEnemy | null = null;
      let best = 10.5;
      for (const w of state.wolves) {
        if (!w.alive) continue;
        const d = Math.hypot(w.x - h.x, w.y - h.y);
        if (d < best) {
          best = d;
          target = w;
        }
      }
      if (target) {
        const dx = target.x - h.x;
        const dy = (target.y + 1.0 * target.scale) - (h.y + 2.3);
        const len = Math.hypot(dx, dy) || 1;
        state.projectiles.push({
          id: nextId(state, 'wp'),
          kind: 'wisp',
          x: h.x - h.facing * 1.1,
          y: h.y + 2.4,
          vx: (dx / len) * 16.5,
          vy: (dy / len) * 16.5,
          facing: dx >= 0 ? 1 : -1,
          radius: 0.45,
          damage: 14 + Math.round(state.bonuses.bonusAtk * 0.6),
          life: 0,
          maxLife: 1.2,
          pierce: false,
          hitIds: [],
          color: '#fde68a'
        });
        h.wispCooldown = 1.65 * state.bonuses.wispCdMult;
      } else {
        h.wispCooldown = 0.25;
      }
    }
  }

  // Sanctuary Shrines (heal & checkpoint!)
  for (const sh of state.sanctuaries) {
    if (Math.abs(h.x - sh.x) < 2.2 && Math.abs(h.y - sh.y) < 2.4) {
      const wasNew = !sh.discovered;
      const neededHeal = h.hp < h.maxHp;
      if (wasNew || neededHeal || state.activeShrineId !== sh.id) {
        sh.discovered = true;
        state.activeShrineId = sh.id;
        h.hp = h.maxHp;
        if (wasNew || neededHeal) {
          spawnParticles(state, sh.x, sh.y + 1.5, '#9ef7ff', 18, 6.4);
          showWhisper(state, sh.name, 'Ánh trăng xoa dịu thương tích — tiến trình đã được lưu tại đây.', 3.8);
          state.events.push({ type: 'sanctuary_rest', id: sh.id, name: sh.name });
        }
      }
    }
  }

  // Soul Shard collection (every 3 shards boosts Max HP +20 & ATK +4!)
  for (const sd of state.soulShards) {
    if (!sd.collected && Math.hypot(h.x - sd.x, h.y + 1.1 - sd.y) < 1.55) {
      sd.collected = true;
      const count = state.soulShards.filter((s) => s.collected).length;
      spawnParticles(state, sd.x, sd.y, '#7dd3fc', 24, 8.2);
      showWhisper(
        state,
        `${sd.label} (${count}/${state.soulShards.length})`,
        count % 3 === 0
          ? 'Đủ 3 Mảnh Linh Hồn! Sinh lực +20 & Công kích +4 vĩnh viễn!'
          : 'Mảnh tinh thể phát sáng ấm áp — gom đủ 3 mảnh để nâng cấp sức mạnh.',
        4.6
      );
      state.events.push({
        type: 'shard_collect',
        id: sd.id,
        count,
        total: state.soulShards.length,
        label: sd.label
      });
    }
  }

  // Spirit Seal collection
  for (const s of state.seals) {
    if (!s.collected && Math.hypot(h.x - s.x, h.y + 1.2 - s.y) < 1.85) {
      s.collected = true;
      const count = getCollectedSealCount(state);
      spawnParticles(state, s.x, s.y, '#fde047', 22, 8.5);
      showWhisper(state, `${s.label} (${count}/${state.seals.length})`, count < 3 ? 'Ánh sáng ấm áp hòa vào tinh linh. Hãy tiếp tục tìm các Ấn còn lại.' : 'Cả 3 Ấn Linh Hồn đã hội tụ! Hãy quay đến Bệ Cổ Ngữ để mở Cổng Thánh Địa.');
      state.events.push({ type: 'seal_collect', count, total: state.seals.length, label: s.label });
    }
  }

  // Ancient Lore Stones
  for (const l of state.loreStones) {
    if (!l.discovered && Math.abs(h.x - l.x) < 2.2 && h.y < 2.4) {
      l.discovered = true;
      spawnParticles(state, l.x, 1.8, '#67e8f9', 14, 5.2);
      showWhisper(state, l.title, l.whisper, 6.0);
    }
  }

  // Runic Pedestal & Sealed Gate Awakening
  if (state.gateState === 'sealed' && Math.abs(h.x - state.pedestalX) < 3.0) {
    if (getCollectedSealCount(state) >= 3) {
      state.gateState = 'opening';
      state.gateOpenProgress = 0;
      showWhisper(state, 'Cổng Cổ Ngữ Thức Tỉnh', 'Ba luồng sáng tinh linh phá tan xiềng xích bóng tối!', 4.2);
      state.events.push({ type: 'gate_awakening' });
    }
  }
  if (state.gateState === 'opening') {
    state.gateOpenProgress = Math.min(1, state.gateOpenProgress + dt / 1.4);
    if (state.gateOpenProgress >= 1) {
      state.gateState = 'open';
      spawnParticles(state, state.gateX, 3.2, '#fde047', 34, 11.0);
      state.events.push({ type: 'gate_opened' });
    }
  }

  // Hidden Sanctuary Memory Heart -> Mystery Revealed!
  if (!state.mysteryRevealed && state.gateState === 'open' && Math.hypot(h.x - state.heartX, h.y + 1.4 - state.heartY) < 2.8) {
    state.mysteryRevealed = true;
    spawnParticles(state, state.heartX, state.heartY, '#fde68a', 42, 12.0);
    showWhisper(
      state,
      'Bí Ẩn Thánh Địa Ký Ức',
      'Trái Tim Rừng Cổ chưa hề chết — nó tự phong ấn để chờ một Tinh Linh mang đủ cả 3 dạng đánh thức bình minh.',
      12.0
    );
    state.events.push({ type: 'mystery_revealed' });
  }

  // Update 4-legged Shadow Wolves
  for (const w of state.wolves) {
    w.animTime += dt;
    w.hitFlashTimer = Math.max(0, w.hitFlashTimer - dt);
    w.attackCooldown = Math.max(0, w.attackCooldown - dt);

    if (!w.alive) {
      w.dissolveTimer = Math.max(0, w.dissolveTimer - dt * 1.4);
      continue;
    }

    const dx = h.x - w.x;
    const dist = Math.abs(dx);

    if (w.aiState === 'stagger') {
      w.stateTimer -= dt;
      w.vx *= Math.exp(-7 * dt);
      if (w.stateTimer <= 0) w.aiState = 'chase';
    } else if (w.aiState === 'windup') {
      w.stateTimer -= dt;
      w.vx *= Math.exp(-9 * dt);
      if (w.stateTimer <= 0) {
        w.aiState = 'lunge';
        w.stateTimer = 0.36;
        w.vx = w.facing * (w.isAlpha ? 8.2 : 7.0);
        w.vy = 4.4;
      }
    } else if (w.aiState === 'lunge') {
      w.stateTimer -= dt;
      if (Math.abs(h.x - w.x) < 1.55 * w.scale && Math.abs(h.y - w.y) < 1.7 && h.iframeTimer <= 0 && h.hitFlashTimer <= 0) {
        h.hp = Math.max(12, h.hp - (w.isAlpha ? 18 : 12));
        h.hitFlashTimer = 0.22;
        h.iframeTimer = 0.65;
        h.vx = (h.x >= w.x ? 1 : -1) * 6.0;
        state.events.push({ type: 'hero_hit', amount: w.isAlpha ? 18 : 12 });
      }
      if (w.stateTimer <= 0) {
        w.aiState = 'recover';
        w.stateTimer = 0.72;
        w.attackCooldown = w.isAlpha ? 1.9 : 2.3;
      }
    } else if (w.aiState === 'recover') {
      w.stateTimer -= dt;
      w.vx *= Math.exp(-8 * dt);
      if (w.stateTimer <= 0) w.aiState = 'patrol';
    } else if (dist < 8.4 && Math.abs(h.y - w.y) < 4.5) {
      w.aiState = 'chase';
      w.facing = dx >= 0 ? 1 : -1;
      if (dist > 3.2 * w.scale) {
        w.vx = w.facing * (w.isAlpha ? 2.5 : 2.1);
      } else if (w.attackCooldown <= 0) {
        w.aiState = 'windup';
        w.stateTimer = 0.78;
      } else {
        w.vx *= Math.exp(-8 * dt);
      }
    } else {
      w.aiState = 'patrol';
      if (w.x > w.patrolMaxX) w.facing = -1;
      if (w.x < w.patrolMinX) w.facing = 1;
      w.vx = w.facing * 1.05;
    }

    w.vy -= 30.0 * dt;
    w.x = Math.max(w.patrolMinX - 1.5, Math.min(w.patrolMaxX + 1.5, w.x + w.vx * dt));
    w.y += w.vy * dt;
    if (w.y < 0) {
      w.y = 0;
      w.vy = 0;
    }
    if (Math.abs(w.vx) > 0.3 && w.y <= 0.05) {
      w.walkCycle += Math.abs(w.vx) * dt * 1.1;
    }
  }

  // Projectiles
  const aliveProj = [];
  for (const pr of state.projectiles) {
    pr.life += dt;
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    let keep = pr.life < pr.maxLife;
    if (keep) {
      for (const w of state.wolves) {
        if (!w.alive || pr.hitIds.includes(w.id)) continue;
        if (Math.abs(w.x - pr.x) < pr.radius + 1.15 * w.scale && Math.abs(w.y + 1.0 * w.scale - pr.y) < pr.radius + 1.1) {
          pr.hitIds.push(w.id);
          damageWolf(state, w, pr.damage, pr.kind === 'crescent', pr.facing * 6.5, 0.03, 0.2);
          if (!pr.pierce) {
            keep = false;
            break;
          }
        }
      }
    }
    if (keep) aliveProj.push(pr);
  }
  state.projectiles = aliveProj;

  // Particles & damages
  state.particles = state.particles
    .map((p) => ({ ...p, life: p.life + dt, x: p.x + p.vx * dt, y: p.y + p.vy * dt, vy: p.vy - 9.0 * dt }))
    .filter((p) => p.life < p.maxLife);
  state.damages = state.damages
    .map((d) => ({ ...d, age: d.age + dt, y: d.y + 1.65 * dt }))
    .filter((d) => d.age < d.duration);
}

export function drainV4Events(state: V4ExplorationState) {
  const out = state.events;
  state.events = [];
  return out;
}

export function applySaveToState(state: V4ExplorationState, save: V7SaveData): void {
  state.regionId = save.regionId;
  state.essence = save.essence;
  state.playTimeSec = save.playTimeSec;
  state.activeShrineId = save.activeShrineId;
  state.hero.form = save.heroForm === 'knight' ? 'knight' : 'moonlit';

  for (const sh of state.sanctuaries) {
    sh.discovered = save.discoveredShrines.includes(sh.id) || sh.id === 'sanctuary_brook';
  }
  for (const sd of state.soulShards) {
    sd.collected = save.collectedShards.includes(sd.id);
  }
  for (const s of state.seals) {
    s.collected = save.collectedSeals.includes(s.id);
  }
  for (const l of state.loreStones) {
    l.discovered = save.discoveredLore.includes(l.id);
  }
  if (save.brokenWalls.includes(state.brambleWall.id)) {
    state.brambleWall.broken = true;
    state.brambleWall.hp = 0;
  }
  if (save.gateOpened) {
    state.gateState = 'open';
    state.gateOpenProgress = 1;
  }
  state.mysteryRevealed = save.mysteryRevealed;

  const bonuses = computeHeroBonuses(save);
  state.bonuses = bonuses;
  const baseMaxHp = 100;
  state.hero.maxHp = baseMaxHp + bonuses.bonusMaxHp;
  state.hero.hp = state.hero.maxHp;

  const activeShrine = state.sanctuaries.find((sh) => sh.id === save.activeShrineId);
  if (activeShrine && save.activeShrineId !== 'sanctuary_brook') {
    state.hero.x = activeShrine.x;
    state.hero.y = activeShrine.y;
  }
}

export function extractSaveFromState(state: V4ExplorationState, prev: V7SaveData): V7SaveData {
  const discoveredShrines = new Set(prev.discoveredShrines);
  for (const sh of state.sanctuaries) if (sh.discovered) discoveredShrines.add(sh.id);

  const collectedShards = new Set(prev.collectedShards);
  for (const sd of state.soulShards) if (sd.collected) collectedShards.add(sd.id);

  const collectedSeals = new Set(prev.collectedSeals);
  for (const s of state.seals) if (s.collected) collectedSeals.add(s.id);

  const discoveredLore = new Set(prev.discoveredLore);
  for (const l of state.loreStones) if (l.discovered) discoveredLore.add(l.id);

  const brokenWalls = new Set(prev.brokenWalls);
  if (state.brambleWall.broken) brokenWalls.add(state.brambleWall.id);

  return {
    ...prev,
    regionId: state.regionId,
    activeShrineId: state.activeShrineId,
    heroForm: state.hero.form,
    essence: state.essence,
    playTimeSec: Math.round(state.playTimeSec * 10) / 10,
    discoveredShrines: [...discoveredShrines],
    collectedShards: [...collectedShards],
    collectedSeals: [...collectedSeals],
    discoveredLore: [...discoveredLore],
    brokenWalls: [...brokenWalls],
    gateOpened: prev.gateOpened || state.gateState === 'open',
    mysteryRevealed: prev.mysteryRevealed || state.mysteryRevealed,
    updatedAt: Date.now()
  };
}
