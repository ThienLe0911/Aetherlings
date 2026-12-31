import type {
  V4AttackPhase,
  V4ExplorationState,
  V4FormId,
  V4HeroAction,
  V4Input,
  V4WolfEnemy,
  V4ZoneId,
  V7RegionId,
  V7SaveData
} from './explorationTypes';
import {
  V4_HOLLOW_FLOOR_Y,
  V7_ZONE_NAMES,
  buildRegionBlueprint,
  getRegionChasmBounds,
  getRegionTerrainSlope,
  getRegionTerrainY,
  getRegionZone
} from './regionCatalog';
import { computeHeroBonuses, getComboRank } from './saveSystem';

export { V4_HOLLOW_FLOOR_Y };
export const V4_MIN_X = -44;
export const V4_MAX_X = 46;
export const V4_COYOTE_TIME = 0.1;
export const V4_JUMP_BUFFER_TIME = 0.1;

/**
 * Undulating deep-forest / cavern terrain height across the 90m valley.
 * Defaults to `ancient_canopy` so all existing callers stay 100% compatible.
 */
export function getV4TerrainY(x: number, regionId: V7RegionId = 'ancient_canopy'): number {
  return getRegionTerrainY(regionId, x);
}

export function getV4TerrainSlope(x: number, regionId: V7RegionId = 'ancient_canopy'): number {
  return getRegionTerrainSlope(regionId, x);
}

export const V4_ZONE_NAMES: Record<V4ZoneId, string> = V7_ZONE_NAMES;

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

export function createV4ExplorationState(
  initialForm: V4FormId = 'moonlit',
  regionId: V7RegionId = 'ancient_canopy'
): V4ExplorationState {
  const bp = buildRegionBlueprint(regionId);
  return {
    minX: bp.minX,
    maxX: bp.maxX,
    time: 0,
    playTimeSec: 0,
    regionId: bp.regionId,
    essence: 0,
    bonuses: { bonusMaxHp: 0, bonusAtk: 0, wispCdMult: 1, dashCdMult: 1 },
    activeShrineId: bp.sanctuaries[0]?.id ?? 'sanctuary_brook',
    sanctuaries: bp.sanctuaries,
    soulShards: bp.soulShards,
    portals: bp.portals,
    hazards: bp.hazards,
    relics: bp.relics,
    equippedRelics: [],
    essenceOrbs: [],
    starAltarX: bp.starAltarX,
    starAltarClaimed: false,
    unlockedAbilities: ['double_jump', 'wall_jump'],
    defeatedBosses: [],
    activeBossId: null,
    shadowDashHitIds: [],
    portalCooldown: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    zone: bp.defaultZone,
    platforms: bp.platforms,
    climbWalls: bp.climbWalls,
    bouncePads: bp.bouncePads,
    updrafts: bp.updrafts,
    brambleWall: bp.brambleWall,
    seals: bp.seals,
    loreStones: bp.loreStones,
    pedestalX: bp.pedestalX,
    gateX: bp.gateX,
    gateState: 'sealed',
    gateOpenProgress: 0,
    heartX: bp.heartX,
    heartY: bp.heartY,
    mysteryRevealed: false,
    part1Completed: false,
    atkUpgradeLevel: 0,
    bossFinisherTimer: 0,
    bashLanterns: bp.bashLanterns,
    secretWalls: bp.secretWalls,
    chests: bp.chests,
    combatArenas: bp.combatArenas,
    groundTelegraphs: [],
    eclipseBeams: [],
    npcs: bp.npcs,
    totalKills: 0,
    bossStaggers: 0,
    completedQuests: [],
    whisperTitle: bp.introTitle,
    whisperText: bp.introText,
    whisperTimer: 5.5,
    hero: {
      x: bp.spawnX,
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
      soul: 0,
      maxSoul: 100,
      deathRespawnTimer: 0,
      slamActive: false,
      toxicSlowTimer: 0,
      toxicTickTimer: 0,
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
      groundSlope: 0,
      comboCount: 0,
      comboTimer: 0,
      pogoTimer: 0,
      perfectDashWindow: 0,
      perfectCounterFlash: 0,
      bashActive: false,
      bashTargetX: 0,
      bashTargetY: 0,
      bashTargetKind: null,
      bashTargetId: null,
      bashDirX: 0.72,
      bashDirY: 0.7,
      bashTimer: 0
    },
    wolves: bp.wolves,
    projectiles: [],
    particles: [],
    damages: [],
    events: [],
    nextId: 1,
    rngState: regionId === 'fungal_caverns' ? 0x4b77a9e1 : 0x99d1c34f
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

function triggerPerfectCounter(state: V4ExplorationState): void {
  const h = state.hero;
  const cfg = V4_FORMS[h.form];
  h.perfectDashWindow = 0;
  h.perfectCounterFlash = 0.5;
  state.hitStopTimer = Math.max(state.hitStopTimer, 0.14);
  state.shakeTimer = Math.max(state.shakeTimer, 0.28);
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.34);
  h.soul = Math.min(h.maxSoul, h.soul + 25);
  h.comboCount += 3;
  h.comboTimer = 3.8;
  h.iframeTimer = Math.max(h.iframeTimer, 0.45);
  spawnParticles(state, h.x, h.y + 1.1, '#7ef9ff', 28, 10.2);
  showWhisper(state, 'PHẢN ĐÒN HOÀN HẢO!', '+25 Linh Lực • +3 Combo • Sóng xung kích phản công!', 2.0);
  state.events.push({ type: 'perfect_counter', x: h.x, y: h.y + 1.1 });
  const burstDmg = Math.round((cfg.atk + state.bonuses.bonusAtk) * 1.6);
  for (const w of state.wolves) {
    if (!w.alive) continue;
    if (Math.hypot(w.x - h.x, w.y + 0.8 * w.scale - (h.y + 1.0)) <= 3.8) {
      damageWolf(state, w, burstDmg, true, (w.x >= h.x ? 1 : -1) * 8.5, 0.04, 0.25, 32, true);
    }
  }
}

export function triggerV4Dash(state: V4ExplorationState, moveX?: number): boolean {
  const h = state.hero;
  if (h.dashCooldown > 0 || h.dashTimer > 0) return false;
  const cfg = V4_FORMS[h.form];
  const hasShadow = state.unlockedAbilities.includes('shadow_dash');
  if (moveX && Math.abs(moveX) > 0.1) h.facing = moveX > 0 ? 1 : -1;
  h.dashTimer = hasShadow ? 0.28 : 0.26;
  h.dashCooldown = cfg.dashCooldown * state.bonuses.dashCdMult;
  h.iframeTimer = Math.max(h.iframeTimer, hasShadow ? 0.42 : 0.28);
  h.perfectDashWindow = 0.16;
  h.action = 'dash';
  h.attackPhase = 'none';
  h.vx = h.facing * cfg.dashSpeed * (hasShadow ? 1.24 : 1.0);
  h.vy = 0;
  state.shadowDashHitIds = [];
  spawnParticles(state, h.x, h.y + 1.0, hasShadow ? '#c084fc' : cfg.glow, hasShadow ? 14 : 9, hasShadow ? 7.4 : 6.0);
  state.events.push({ type: 'dash', form: h.form });

  // Instant Perfect Counter if enemy projectile or windup/lunge threat is within 3.2m!
  const projThreat = state.projectiles.some(
    (p) => p.fromEnemy && Math.hypot(p.x - h.x, p.y - (h.y + 1.0)) <= 3.2
  );
  const foeThreat = state.wolves.some(
    (w) =>
      w.alive &&
      (w.aiState === 'windup' || w.aiState === 'lunge') &&
      Math.hypot(w.x - h.x, w.y + 0.8 * w.scale - (h.y + 1.0)) <= 3.2
  );
  if (projThreat || foeThreat) {
    triggerPerfectCounter(state);
  }
  return true;
}

export function triggerV4Bash(state: V4ExplorationState, moveX = 0, moveY = 0): boolean {
  const h = state.hero;
  if (h.deathRespawnTimer > 0) return false;
  if (h.bashActive) {
    return releaseV4Bash(state, moveX, moveY);
  }
  const hx = h.x;
  const hy = h.y + 1.1;
  let bestDist = 4.6;
  let targetKind: 'lantern' | 'projectile' | null = null;
  let targetId: string | null = null;
  let tx = 0;
  let ty = 0;

  // Prefer enemy projectiles first inside 4.6m for snappy deflections!
  for (const p of state.projectiles) {
    if (!p.fromEnemy) continue;
    const d = Math.hypot(p.x - hx, p.y - hy);
    if (d <= bestDist) {
      bestDist = d;
      targetKind = 'projectile';
      targetId = p.id;
      tx = p.x;
      ty = p.y;
    }
  }
  if (!targetKind) {
    for (const l of state.bashLanterns) {
      const d = Math.hypot(l.x - hx, l.y - hy);
      if (d <= bestDist) {
        bestDist = d;
        targetKind = 'lantern';
        targetId = l.id;
        tx = l.x;
        ty = l.y;
      }
    }
  }
  if (!targetKind || !targetId) return false;

  const rawDx = Math.abs(moveX) > 0.08 || Math.abs(moveY) > 0.08 ? moveX : h.facing * 0.72;
  const rawDy = Math.abs(moveX) > 0.08 || Math.abs(moveY) > 0.08 ? moveY : 0.7;
  const len = Math.hypot(rawDx, rawDy) || 1;
  h.bashActive = true;
  h.bashTargetKind = targetKind;
  h.bashTargetId = targetId;
  h.bashTargetX = tx;
  h.bashTargetY = ty;
  h.bashDirX = rawDx / len;
  h.bashDirY = rawDy / len;
  h.bashTimer = 0.55;
  h.action = 'bash_aim';
  h.attackPhase = 'none';
  h.slamActive = false;
  state.events.push({ type: 'bash_aim', targetX: tx, targetY: ty });
  return true;
}

export function releaseV4Bash(state: V4ExplorationState, moveX?: number, moveY?: number): boolean {
  const h = state.hero;
  if (!h.bashActive) return false;
  let dirX = h.bashDirX;
  let dirY = h.bashDirY;
  if (
    typeof moveX === 'number' &&
    typeof moveY === 'number' &&
    (Math.abs(moveX) > 0.08 || Math.abs(moveY) > 0.08)
  ) {
    const len = Math.hypot(moveX, moveY) || 1;
    dirX = moveX / len;
    dirY = moveY / len;
  }
  const deflected = h.bashTargetKind === 'projectile';
  const targetId = h.bashTargetId;
  const tx = h.bashTargetX;
  const ty = h.bashTargetY;

  h.bashActive = false;
  h.bashTargetKind = null;
  h.bashTargetId = null;
  h.vx = dirX * 16.2;
  h.vy = Math.max(9.5, dirY * 18.4);
  if (Math.abs(dirX) > 0.1) h.facing = dirX > 0 ? 1 : -1;
  h.grounded = false;
  h.jumpsRemaining = 2;
  h.dashCooldown = 0;
  h.iframeTimer = Math.max(h.iframeTimer, 0.28);
  h.action = 'bash_launch';
  h.actionTimer = 0;
  h.comboCount += 1;
  h.comboTimer = 3.8;

  if (deflected && targetId) {
    const pr = state.projectiles.find((p) => p.id === targetId);
    if (pr) {
      pr.fromEnemy = false;
      pr.homing = false;
      pr.kind = 'bashed_orb';
      pr.vx = -dirX * 18.8;
      pr.vy = -dirY * 18.8;
      pr.facing = pr.vx >= 0 ? 1 : -1;
      pr.damage = Math.max(48, Math.round(pr.damage * 2.4));
      pr.radius = Math.max(0.65, pr.radius * 1.3);
      pr.life = 0;
      pr.maxLife = 2.0;
      pr.hitIds = [];
      pr.color = '#7ef9ff';
    }
  } else if (targetId) {
    const lantern = state.bashLanterns.find((l) => l.id === targetId);
    if (lantern) lantern.pulseTimer = 0.45;
  }

  spawnParticles(state, tx, ty, '#7ef9ff', 18, 8.8);
  state.shakeTimer = Math.max(state.shakeTimer, 0.14);
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.2);
  state.events.push({ type: 'bash_launch', deflected, x: tx, y: ty });
  return true;
}

function openChest(state: V4ExplorationState, chest: V4ExplorationState['chests'][number]): void {
  if (chest.opened) return;
  if (chest.requiresArenaId) {
    const arena = state.combatArenas.find((a) => a.id === chest.requiresArenaId);
    if (arena && arena.state !== 'cleared') return;
  }
  chest.opened = true;
  chest.openAnim = 0.01;
  state.essence += chest.essenceReward;
  const orbCount = 10;
  for (let i = 0; i < orbCount; i += 1) {
    const a = (i / orbCount) * Math.PI + rand(state) * 0.3;
    state.essenceOrbs.push({
      id: nextId(state, 'orb'),
      x: chest.x,
      y: chest.y + 0.8,
      vx: Math.cos(a) * (3.5 + rand(state) * 2.2),
      vy: 4.5 + rand(state) * 3.8,
      age: 0,
      color: '#fde047'
    });
  }
  spawnParticles(state, chest.x, chest.y + 0.9, '#fde047', 26, 9.5);
  showWhisper(state, chest.label, `Mở khóa +${chest.essenceReward} Tinh Hoa cổ đại!`, 3.6);
  state.events.push({ type: 'chest_open', id: chest.id, reward: chest.essenceReward, x: chest.x, y: chest.y });
}

function damageSecretWall(
  state: V4ExplorationState,
  sw: V4ExplorationState['secretWalls'][number],
  dmg: number
): void {
  if (sw.broken) return;
  sw.hp = Math.max(0, sw.hp - dmg);
  sw.hitFlashTimer = 0.18;
  state.shakeTimer = Math.max(state.shakeTimer, 0.2);
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.26);
  spawnParticles(state, sw.x, sw.y + 1.6, '#fde68a', 12, 7.6);
  if (sw.hp <= 0) {
    sw.broken = true;
    spawnParticles(state, sw.x, sw.y + 2.0, '#fef08a', 26, 10.2);
    showWhisper(state, 'Bức Tường Bí Mật Đã Vỡ!', 'Một căn hầm giấu rương báu cổ vừa lộ diện!', 3.8);
    state.events.push({ type: 'secret_wall_break', id: sw.id, x: sw.x, y: sw.y + 1.8 });
  }
}

export function triggerV4Pogo(state: V4ExplorationState): boolean {
  const h = state.hero;
  if (h.deathRespawnTimer > 0 || h.grounded) return false;
  h.action = 'pogo';
  h.pogoTimer = 0.24;
  h.attackPhase = 'none';
  const cfg = V4_FORMS[h.form];
  let bounced = false;

  for (const w of state.wolves) {
    if (!w.alive) continue;
    if (Math.abs(w.x - h.x) <= 2.35 && h.y - w.y >= -0.6 && h.y - w.y <= 2.55) {
      damageWolf(state, w, Math.round((cfg.atk + state.bonuses.bonusAtk) * 1.15), true, (w.x >= h.x ? 1 : -1) * 4.0, 0.032, 0.18, 18, true);
      bounced = true;
    }
  }
  for (const l of state.bashLanterns) {
    if (Math.abs(l.x - h.x) <= 2.35 && h.y - l.y >= -0.6 && h.y - l.y <= 2.55) {
      l.pulseTimer = 0.35;
      bounced = true;
    }
  }
  for (const hz of state.hazards) {
    if (hz.kind === 'thorn_bed' && h.x >= hz.xMin - 0.5 && h.x <= hz.xMax + 0.5 && h.y - hz.y >= -0.6 && h.y - hz.y <= 2.55) {
      bounced = true;
    }
  }
    // Also open hit chests when Pogo hits them!
    for (const ch of state.chests) {
      if (!ch.opened && Math.abs(ch.x - h.x) <= 2.35 && h.y - ch.y >= -0.6 && h.y - ch.y <= 2.55) {
        openChest(state, ch);
        bounced = true;
      }
    }

  if (bounced) {
    h.vy = 16.4;
    h.grounded = false;
    h.jumpsRemaining = 2;
    h.dashCooldown = 0;
    h.comboCount += 1;
    h.comboTimer = 3.8;
    spawnParticles(state, h.x, h.y - 0.15, '#7ef9ff', 12, 6.4);
    state.events.push({ type: 'pogo_bounce', x: h.x, y: h.y });
  }
  return bounced;
}

export function triggerV4FocusHeal(state: V4ExplorationState): boolean {
  const h = state.hero;
  if (h.deathRespawnTimer > 0 || h.soul < 30 || h.hp >= h.maxHp) return false;
  h.soul = Math.max(0, h.soul - 30);
  const amount = Math.round(h.maxHp * 0.35);
  h.hp = Math.min(h.maxHp, h.hp + amount);
  spawnParticles(state, h.x, h.y + 1.1, '#6ee7b7', 18, 6.2);
  state.events.push({ type: 'focus_heal', amount });
  return true;
}

export function triggerV4StarFlare(state: V4ExplorationState): boolean {
  const h = state.hero;
  if (h.deathRespawnTimer > 0 || !state.unlockedAbilities.includes('star_flare') || h.soul < 35) {
    return false;
  }
  const cfg = V4_FORMS[h.form];
  h.soul = Math.max(0, h.soul - 35);
  h.action = 'star_flare';
  h.actionTimer = 0;
  h.iframeTimer = Math.max(h.iframeTimer, 0.35);
  state.shakeTimer = Math.max(state.shakeTimer, 0.38);
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.42);
  spawnParticles(state, h.x, h.y + 1.3, '#fde047', 36, 12.0);
  state.projectiles.push({
    id: nextId(state, 'sf'),
    kind: 'star_flare',
    x: h.x,
    y: h.y + 1.2,
    vx: 0,
    vy: 0,
    facing: h.facing,
    radius: 6.0,
    damage: Math.round((cfg.atk + state.bonuses.bonusAtk) * 2.8),
    life: 0,
    maxLife: 0.32,
    pierce: true,
    hitIds: [],
    color: '#fde047'
  });
  state.events.push({ type: 'star_flare_cast', x: h.x, y: h.y + 1.2 });
  return true;
}

function damageHero(state: V4ExplorationState, amount: number, fromX: number): void {
  const h = state.hero;
  if (h.perfectDashWindow > 0 && h.deathRespawnTimer <= 0) {
    triggerPerfectCounter(state);
    return;
  }
  if (h.iframeTimer > 0 || h.hitFlashTimer > 0 || h.deathRespawnTimer > 0) return;
  const reduced =
    state.equippedRelics.includes('relic_iron_bark') && h.hp / h.maxHp < 0.4
      ? Math.max(1, Math.round(amount * 0.75))
      : amount;
  h.hp = Math.max(0, h.hp - reduced);
  h.comboCount = 0;
  h.comboTimer = 0;
  h.hitFlashTimer = 0.22;
  h.iframeTimer = 0.65;
  h.vx = (h.x >= fromX ? 1 : -1) * 6.0;
  state.shakeTimer = Math.max(state.shakeTimer, 0.16);
  state.shakeIntensity = Math.max(state.shakeIntensity, 0.22);
  state.events.push({ type: 'hero_hit', amount: reduced });

  if (h.hp <= 0) {
    h.deathRespawnTimer = 1.05;
    h.vx = 0;
    h.vy = 0;
    h.slamActive = false;
    spawnParticles(state, h.x, h.y + 1.0, '#9ef7ff', 28, 8.8);
    showWhisper(state, 'Ánh Trăng Đưa Lối Về', 'Hồi sinh tại Đền Trăng gần nhất — hãy thử lại với chiến thuật mới!', 3.6);
    state.events.push({ type: 'hero_defeated' });
  }
}

function isBossKind(kind?: string): boolean {
  return kind === 'boss_root_warden' || kind === 'boss_primal_wolf' || kind === 'boss_elder_shade';
}

function damageWolf(
  state: V4ExplorationState,
  w: V4WolfEnemy,
  dmg: number,
  crit: boolean,
  knockX: number,
  hitStop: number,
  shake: number,
  poiseDmg = 0,
  bypassShield = false
): void {
  if (!w.alive) return;
  void bypassShield;
  const isBoss = isBossKind(w.enemyKind);
  const staggeredBonus = (w.staggeredTimer ?? 0) > 0 ? 1.5 : 1.0;
  const finalDmg = Math.round(dmg * staggeredBonus);

  w.hp = Math.max(0, w.hp - finalDmg);
  w.hitFlashTimer = 0.14;
  state.hero.comboCount += 1;
  state.hero.comboTimer = 3.8;
  w.vx = knockX * (isBoss ? 0.16 : w.isAlpha ? 0.55 : 1.0);
  if (w.enemyKind !== 'cavern_bat' && w.enemyKind !== 'mist_wraith' && w.enemyKind !== 'boss_elder_shade') {
    w.vy = Math.max(w.vy, isBoss ? 1.0 : crit ? 4.2 : 2.2);
  }
  if (!isBoss) {
    w.aiState = 'stagger';
    w.stateTimer = crit ? 0.42 : 0.26;
  } else if ((w.staggeredTimer ?? 0) <= 0 && typeof w.poise === 'number' && typeof w.maxPoise === 'number') {
    const pd = poiseDmg > 0 ? poiseDmg : state.hero.form === 'knight' ? 28 : 11;
    w.poise = Math.max(0, w.poise - pd);
    if (w.poise <= 0) {
      w.staggeredTimer = 2.6;
      w.poise = w.maxPoise;
      w.aiState = 'recover';
      w.vx = 0;
      state.bossStaggers += 1;
      spawnParticles(state, w.x, w.y + 1.8, '#fde047', 26, 9.6);
      showWhisper(state, `${w.bossName ?? 'Boss'} Bị Phá Giáp!`, 'Quỳ choáng 2.6 giây — dồn sát thương 1.5x ngay!', 2.8);
      state.events.push({ type: 'boss_staggered', id: w.id, name: w.bossName ?? 'Boss' });
    }
  }

  // Gain Soul energy on hit for Focus Heal [H] & Star Flare [R]!
  state.hero.soul = Math.min(state.hero.maxSoul, state.hero.soul + (crit ? 18 : 12));

  state.hitStopTimer = Math.max(state.hitStopTimer, hitStop);
  state.shakeTimer = Math.max(state.shakeTimer, 0.16);
  state.shakeIntensity = Math.max(state.shakeIntensity, shake);

  state.damages.push({
    id: nextId(state, 'd'),
    x: w.x + (rand(state) - 0.5) * 0.5,
    y: w.y + 2.2 * w.scale,
    amount: finalDmg,
    crit: crit || staggeredBonus > 1,
    age: 0,
    duration: 0.72
  });
  spawnParticles(state, w.x, w.y + 1.0 * w.scale, crit ? '#fde047' : V4_FORMS[state.hero.form].glow, crit ? 13 : 7, 8.2);
  state.events.push({ type: 'hit', amount: finalDmg, crit, x: w.x, y: w.y });

  // Boss Phase 2 / Phase 3 transitions!
  if (w.enemyKind === 'boss_elder_shade' && w.hp > 0) {
    if (w.bossPhase === 1 && w.hp <= w.maxHp * 0.66) {
      w.bossPhase = 2;
      state.shakeTimer = Math.max(state.shakeTimer, 0.42);
      state.shakeIntensity = Math.max(state.shakeIntensity, 0.45);
      spawnParticles(state, w.x, w.y + 2.0, '#fb7185', 38, 12.0);
      showWhisper(state, 'Thực Thể Bóng Đêm — PHA II', 'Nhật thực rực lửa! Hắn tung 4 tia hắc diện và tăng tốc lao chớp nhoáng!', 4.8);
      state.events.push({ type: 'boss_phase2', id: w.id, name: w.bossName ?? 'Thực Thể Bóng Đêm Cổ Đại' });
    } else if (w.bossPhase === 2 && w.hp <= w.maxHp * 0.33) {
      w.bossPhase = 3;
      state.shakeTimer = Math.max(state.shakeTimer, 0.55);
      state.shakeIntensity = Math.max(state.shakeIntensity, 0.55);
      spawnParticles(state, w.x, w.y + 2.2, '#fef08a', 48, 13.5);
      showWhisper(state, 'Thực Thể Bóng Đêm — PHA III (NHẬT THỰC)', 'Hào quang trắng-vàng bùng cháy! 5 tia nhật thực tỏa quạt — hãy phá giáp kết liễu!', 5.2);
      state.events.push({ type: 'boss_phase3', id: w.id, name: w.bossName ?? 'Thực Thể Bóng Đêm Cổ Đại' });
    }
  } else if (isBoss && w.hp > 0 && w.bossPhase === 1 && w.hp <= w.maxHp * 0.5) {
    w.bossPhase = 2;
    state.shakeTimer = Math.max(state.shakeTimer, 0.42);
    state.shakeIntensity = Math.max(state.shakeIntensity, 0.45);
    spawnParticles(state, w.x, w.y + 1.8, '#fb7185', 34, 11.5);
    showWhisper(
      state,
      `${w.bossName ?? 'Boss'} — PHA II`,
      w.enemyKind === 'boss_primal_wolf'
        ? 'Ảnh Sói Nguyên Thủy bùng phát tốc độ & phóng 4 nanh sương!'
        : 'Hộ Vệ gầm vang cuồng nộ! Bào tử bóng đêm tỏa thành ba hướng — dùng Nhảy Kép hoặc Lướt để né!',
      5.2
    );
    state.events.push({ type: 'boss_phase2', id: w.id, name: w.bossName ?? 'Boss' });
  }

  if (w.hp <= 0) {
    w.alive = false;
    w.dissolveTimer = 1.0;
    state.totalKills += 1;
    const baseReward =
      w.enemyKind === 'boss_elder_shade'
        ? 300
        : w.enemyKind === 'boss_primal_wolf'
          ? 180
          : w.enemyKind === 'boss_root_warden'
            ? 140
            : w.isAlpha
              ? 35
              : 15;
    const reward = Math.round(baseReward * getComboRank(state.hero.comboCount).essenceBonusMult);
    state.essence += reward;
    if (isBoss) {
      state.bossFinisherTimer = 0.95;
      state.events.push({ type: 'boss_finisher', id: w.id, name: w.bossName ?? 'Boss' });
    }

    // Vampire Petal relic heals +10 HP on KO!
    if (state.equippedRelics.includes('relic_vampire_petal')) {
      state.hero.hp = Math.min(state.hero.maxHp, state.hero.hp + 10);
    }

    // Spawn magnetized physical Essence Orbs that burst out and zip to the hero!
    const orbCount = w.enemyKind === 'boss_elder_shade' ? 14 : isBoss ? 10 : w.isAlpha ? 6 : 4;
    for (let i = 0; i < orbCount; i += 1) {
      const a = (i / orbCount) * Math.PI * 2 + rand(state) * 0.4;
      state.essenceOrbs.push({
        id: nextId(state, 'orb'),
        x: w.x,
        y: w.y + 1.0 * w.scale,
        vx: Math.cos(a) * (3.8 + rand(state) * 2.5),
        vy: Math.sin(a) * 3.0 + 3.5,
        age: 0,
        color: isBoss ? '#fde047' : '#d8b4fe'
      });
    }

    spawnParticles(state, w.x, w.y + 1.0, isBoss ? '#fde047' : '#c084fc', isBoss ? 44 : 24, isBoss ? 12.5 : 9.5);
    state.events.push({ type: 'essence_gain', amount: reward, total: state.essence, x: w.x, y: w.y + 1.2 });
    state.events.push({ type: 'wolf_ko', x: w.x, y: w.y, isAlpha: w.isAlpha });

    if (w.enemyKind === 'boss_root_warden') {
      if (!state.defeatedBosses.includes(w.id)) state.defeatedBosses.push(w.id);
      if (state.activeBossId === w.id) state.activeBossId = null;
      const unlockedAbility = !state.unlockedAbilities.includes('shadow_dash') ? 'shadow_dash' : undefined;
      if (unlockedAbility) {
        state.unlockedAbilities.push(unlockedAbility);
        state.events.push({ type: 'ability_unlocked', ability: 'shadow_dash', label: 'Lướt Bóng Xuyên Gai' });
      }
      showWhisper(
        state,
        'Đã Giải Thoát Hộ Vệ Rễ Gai!',
        '+140 Tinh Hoa! Mở khóa Lướt Bóng Xuyên Gai (Shift) và cổng sang Đầm Lầy Sương Độc!',
        8.5
      );
      state.events.push({
        type: 'boss_defeated',
        id: w.id,
        name: w.bossName ?? 'Hộ Vệ Rễ Gai',
        unlockedAbility,
        unlockedRegion: 'misty_marsh'
      });
    } else if (w.enemyKind === 'boss_primal_wolf') {
      if (!state.defeatedBosses.includes(w.id)) state.defeatedBosses.push(w.id);
      if (state.activeBossId === w.id) state.activeBossId = null;
      const unlockedAbility = !state.unlockedAbilities.includes('spirit_slam') ? 'spirit_slam' : undefined;
      if (unlockedAbility) {
        state.unlockedAbilities.push(unlockedAbility);
        state.events.push({ type: 'ability_unlocked', ability: 'spirit_slam', label: 'Dậm Địa Phá Đá' });
      }
      showWhisper(
        state,
        'Đã Đánh Bại Ảnh Sói Nguyên Thủy!',
        '+180 Tinh Hoa! Mở khóa Dậm Địa Phá Đá (↓ + J trên không) và cổng sang Tháp Rễ Chọc Trời!',
        8.5
      );
      state.events.push({
        type: 'boss_defeated',
        id: w.id,
        name: w.bossName ?? 'Ảnh Sói Nguyên Thủy',
        unlockedAbility,
        unlockedRegion: 'skyroot_spire'
      });
    } else if (w.enemyKind === 'boss_elder_shade') {
      if (!state.defeatedBosses.includes(w.id)) state.defeatedBosses.push(w.id);
      if (state.activeBossId === w.id) state.activeBossId = null;
      state.part1Completed = true;
      showWhisper(
        state,
        '✨ Linh Hỏa Reo Vang!',
        'Bóng tối cổ đại đã tan biến! +300 Tinh Hoa — hãy bước qua Cổng Biển Sương phía Đông để hoàn thành Phần 1!',
        10.0
      );
      state.events.push({
        type: 'boss_defeated',
        id: w.id,
        name: w.bossName ?? 'Thực Thể Bóng Đêm Cổ Đại'
      });
    }
  }
}

function checkSwingHits(state: V4ExplorationState, act: 'attack1' | 'attack2' | 'attack3' | 'skill1'): void {
  const h = state.hero;
  const cfg = V4_FORMS[h.form];
  const sp = V4_ATTACK_SPECS[act];
  const isOmni = act === 'skill1' && h.form === 'moonlit';
  const reachMult = state.equippedRelics.includes('relic_long_blade') ? 1.24 : 1.0;
  const effRangeX = sp.rangeX * reachMult;

  // Shatterable Bramble Wall check
  const bw = state.brambleWall;
  if (!bw.broken && !h.attackHitIds.includes(bw.id)) {
    const dx = bw.x - h.x;
    const dy = (bw.y + bw.height * 0.5) - (h.y + 1.2);
    if ((isOmni || dx * h.facing >= -0.8) && Math.abs(dx) <= effRangeX + bw.width * 0.6 && Math.abs(dy) <= bw.height * 0.65) {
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

  // Secret Cracked Walls check
  for (const sw of state.secretWalls) {
    if (!sw.broken && !h.attackHitIds.includes(sw.id)) {
      const dx = sw.x - h.x;
      const dy = sw.y + sw.height * 0.5 - (h.y + 1.2);
      if ((isOmni || dx * h.facing >= -0.8) && Math.abs(dx) <= effRangeX + sw.width * 0.6 && Math.abs(dy) <= sw.height * 0.65) {
        h.attackHitIds.push(sw.id);
        damageSecretWall(state, sw, cfg.brambleDmg);
      }
    }
  }

  // Physical Treasure Chests check (attack to pop open!)
  for (const ch of state.chests) {
    if (!ch.opened && !h.attackHitIds.includes(ch.id)) {
      const dx = ch.x - h.x;
      const dy = ch.y + 0.6 - (h.y + 1.2);
      if ((isOmni || dx * h.facing >= -0.8) && Math.abs(dx) <= effRangeX + 0.9 && Math.abs(dy) <= 2.4) {
        h.attackHitIds.push(ch.id);
        openChest(state, ch);
      }
    }
  }

  // Enemies check
  for (const w of state.wolves) {
    if (!w.alive || h.attackHitIds.includes(w.id)) continue;
    const dx = w.x - h.x;
    const dy = (w.y + 1.0 * w.scale) - (h.y + 1.2);
    const inFront = isOmni || dx * h.facing >= -1.0;
    if (inFront && Math.abs(dx) <= effRangeX + 0.65 * w.scale && Math.abs(dy) <= sp.rangeY) {
      h.attackHitIds.push(w.id);
      if (w.enemyKind === 'shield_beetle' && act !== 'skill1' && (h.x - w.x) * w.facing > 0.15) {
        h.vx = -h.facing * 4.5;
        spawnParticles(state, w.x + w.facing * 0.7, w.y + 1.1, '#fde68a', 10, 7.0);
        state.shakeTimer = Math.max(state.shakeTimer, 0.1);
        state.shakeIntensity = Math.max(state.shakeIntensity, 0.15);
        state.events.push({ type: 'shield_block', x: w.x, y: w.y + 1.1 });
        continue;
      }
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
  const baseDt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0, rawDt)) : 0;
  let dt = baseDt;

  // V8 Bash slow-mo aim mode!
  if (state.hero.bashActive) {
    const bh = state.hero;
    if (Math.abs(input.moveX) > 0.08 || Math.abs(input.moveY ?? 0) > 0.08) {
      const len = Math.hypot(input.moveX, input.moveY ?? 0) || 1;
      bh.bashDirX = input.moveX / len;
      bh.bashDirY = (input.moveY ?? 0) / len;
    }
    bh.bashTimer -= baseDt;
    if (bh.bashTimer <= 0 || input.bashReleased || input.jumpPressed || input.attackPressed) {
      releaseV4Bash(state, input.moveX, input.moveY);
    } else {
      dt = baseDt * 0.12;
    }
  } else if (input.bashPressed) {
    if (triggerV4Bash(state, input.moveX, input.moveY ?? 0)) {
      dt = baseDt * 0.12;
    }
  }

  // V8 Boss Kill Slow-Mo Finisher time dilation (world slows, hero slam/finisher finishes cleanly!)
  if (state.bossFinisherTimer > 0) {
    state.bossFinisherTimer = Math.max(0, state.bossFinisherTimer - baseDt);
    if (!state.hero.slamActive) dt = Math.min(dt, baseDt * 0.22);
  }

  state.time += dt;
  state.playTimeSec += baseDt;
  state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.shakeTimer <= 0) state.shakeIntensity = 0;

  if (state.whisperTimer > 0) {
    state.whisperTimer = Math.max(0, state.whisperTimer - baseDt);
    if (state.whisperTimer <= 0) {
      state.whisperTitle = null;
      state.whisperText = null;
    }
  }

  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - baseDt);
    return;
  }

  const h = state.hero;
  const cfg = V4_FORMS[h.form];
  h.animTime += dt;
  h.pogoTimer = Math.max(0, h.pogoTimer - dt);
  h.perfectDashWindow = Math.max(0, h.perfectDashWindow - dt);
  h.perfectCounterFlash = Math.max(0, h.perfectCounterFlash - baseDt);
  if (h.comboTimer > 0) {
    h.comboTimer = Math.max(0, h.comboTimer - dt);
    if (h.comboTimer <= 0) h.comboCount = 0;
  }
  for (const l of state.bashLanterns) l.pulseTimer = Math.max(0, l.pulseTimer - dt);
  for (const sw of state.secretWalls) sw.hitFlashTimer = Math.max(0, sw.hitFlashTimer - dt);
  for (const ch of state.chests) {
    if (ch.opened && ch.openAnim < 1) ch.openAnim = Math.min(1, ch.openAnim + dt * 3.0);
  }

  // Update Moving Platforms before hero collision!
  for (const p of state.platforms) {
    if (!p.moveAxis || !p.moveRange || !p.moveSpeed) continue;
    p.prevX = p.x;
    p.prevY = p.y;
    const ox = p.originX ?? p.x;
    const oy = p.originY ?? p.y;
    const off = Math.sin(state.time * p.moveSpeed + (p.movePhase ?? 0)) * p.moveRange;
    if (p.moveAxis === 'x') p.x = ox + off;
    else p.y = oy + off;
    // Carry hero smoothly if standing on top of this moving platform!
    if (
      h.grounded &&
      Math.abs(h.x - (p.prevX ?? p.x)) <= p.width * 0.5 &&
      Math.abs(h.y - (p.prevY ?? p.y)) < 0.28
    ) {
      h.x += p.x - (p.prevX ?? p.x);
      h.y += p.y - (p.prevY ?? p.y);
    }
  }

  // Handle death respawn sequence -> return to active Sanctuary Shrine & reset live Boss!
  if (h.deathRespawnTimer > 0) {
    h.deathRespawnTimer = Math.max(0, h.deathRespawnTimer - dt);
    if (h.deathRespawnTimer <= 0) {
      const sh = state.sanctuaries.find((s) => s.id === state.activeShrineId) ?? state.sanctuaries[0];
      if (sh) {
        h.x = sh.x;
        h.y = sh.y;
      }
      h.vx = 0;
      h.vy = 0;
      h.hp = h.maxHp;
      h.soul = Math.max(h.soul, 30);
      h.iframeTimer = 1.1;
      h.slamActive = false;
      h.action = 'idle';
      state.activeBossId = null;
      for (const w of state.wolves) {
        if (w.alive && isBossKind(w.enemyKind)) {
          w.hp = w.maxHp;
          w.bossPhase = 1;
          w.poise = w.maxPoise;
          w.staggeredTimer = 0;
          w.aiState = 'patrol';
          w.x = (w.patrolMinX + w.patrolMaxX) * 0.5;
        }
      }
      state.projectiles = state.projectiles.filter((p) => !p.fromEnemy);
      spawnParticles(state, h.x, h.y + 1.2, '#7ef9ff', 22, 6.8);
    }
    return;
  }

  h.landTimer = Math.max(0, h.landTimer - dt);
  h.comboWindowTimer = Math.max(0, h.comboWindowTimer - dt);
  if (h.comboWindowTimer <= 0 && !isAttack(h.action)) h.comboStep = 0;
  h.dashCooldown = Math.max(0, h.dashCooldown - dt);
  h.iframeTimer = Math.max(0, h.iframeTimer - dt);
  h.skill1Cooldown = Math.max(0, h.skill1Cooldown - dt);
  h.formSwitchCooldown = Math.max(0, h.formSwitchCooldown - dt);
  h.formFlashTimer = Math.max(0, h.formFlashTimer - dt);
  h.hitFlashTimer = Math.max(0, h.hitFlashTimer - dt);
  h.toxicSlowTimer = Math.max(0, h.toxicSlowTimer - dt);
  h.toxicTickTimer = Math.max(0, h.toxicTickTimer - dt);
  h.jumpBufferTimer = input.jumpPressed ? V4_JUMP_BUFFER_TIME : Math.max(0, h.jumpBufferTimer - dt);
  h.dropThroughTimer = Math.max(0, h.dropThroughTimer - dt);
  state.portalCooldown = Math.max(0, state.portalCooldown - dt);

  for (const bp of state.bouncePads) {
    bp.squishTimer = Math.max(0, bp.squishTimer - dt);
  }
  for (const p of state.platforms) {
    if (!p.crumble) continue;
    if (p.crumbleState === 'shaking') {
      p.crumbleTimer = (p.crumbleTimer ?? 0) + dt;
      if (p.crumbleTimer >= 0.85) {
        p.crumbleState = 'gone';
        p.crumbleTimer = 0;
        spawnParticles(state, p.x, p.y, '#94a3b8', 10, 4.6);
      }
    } else if (p.crumbleState === 'gone') {
      p.crumbleTimer = (p.crumbleTimer ?? 0) + dt;
      if (p.crumbleTimer >= 2.8) {
        p.crumbleState = 'solid';
        p.crumbleTimer = 0;
      }
    }
  }
  state.brambleWall.hitFlashTimer = Math.max(0, state.brambleWall.hitFlashTimer - dt);

  if (input.healPressed) triggerV4FocusHeal(state);
  if (input.flarePressed) triggerV4StarFlare(state);

  // Explicit Spirit Slam via Down+E (`slamPressed`) OR contextual Down+J (`pogo` vs `spirit_slam`)!
  let usedDownAttack = false;
  if (!h.grounded && !h.slamActive && input.slamPressed && state.unlockedAbilities.includes('spirit_slam')) {
    h.slamActive = true;
    h.action = 'spirit_slam';
    h.actionTimer = 0;
    h.attackPhase = 'none';
    h.vx = 0;
    h.vy = -26.0;
    h.iframeTimer = Math.max(h.iframeTimer, 0.35);
    spawnParticles(state, h.x, h.y + 0.8, '#fde047', 12, 5.2);
    usedDownAttack = true;
  } else if (!h.grounded && !h.slamActive && input.downPressed && input.attackPressed) {
    const hasPogoTarget =
      state.wolves.some(
        (w) => w.alive && Math.abs(w.x - h.x) <= 2.35 && h.y - w.y >= -0.6 && h.y - w.y <= 2.55
      ) ||
      state.bashLanterns.some(
        (l) => Math.abs(l.x - h.x) <= 2.35 && h.y - l.y >= -0.6 && h.y - l.y <= 2.55
      ) ||
      state.hazards.some(
        (hz) =>
          hz.kind === 'thorn_bed' &&
          h.x >= hz.xMin - 0.5 &&
          h.x <= hz.xMax + 0.5 &&
          h.y - hz.y >= -0.6 &&
          h.y - hz.y <= 2.55
      ) ||
      state.chests.some(
        (ch) => !ch.opened && Math.abs(ch.x - h.x) <= 2.35 && h.y - ch.y >= -0.6 && h.y - ch.y <= 2.55
      );
    if (hasPogoTarget || !state.unlockedAbilities.includes('spirit_slam')) {
      triggerV4Pogo(state);
      usedDownAttack = true;
    } else {
      h.slamActive = true;
      h.action = 'spirit_slam';
      h.actionTimer = 0;
      h.attackPhase = 'none';
      h.vx = 0;
      h.vy = -26.0;
      h.iframeTimer = Math.max(h.iframeTimer, 0.35);
      spawnParticles(state, h.x, h.y + 0.8, '#fde047', 12, 5.2);
      usedDownAttack = true;
    }
  }

  // Drop through one-way platforms & mossy root grates into Tier 0 Sunken Root Hollows
  if (input.downPressed && h.grounded && h.dashTimer <= 0) {
    const standingOnPlatform = state.platforms.some(
      (p) => p.crumbleState !== 'gone' && Math.abs(h.x - p.x) <= p.width * 0.48 && Math.abs(h.y - p.y) < 0.2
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
  if (input.attackPressed && !h.slamActive && !usedDownAttack) startV4Attack(state, 'combo');

  const moveDir = Math.max(-1, Math.min(1, input.moveX));

  if (h.slamActive) {
    h.vy = -26.0;
    h.vx = 0;
    h.action = 'spirit_slam';
  } else if (h.dashTimer > 0) {
    h.dashTimer = Math.max(0, h.dashTimer - dt);
    h.action = 'dash';
    // Shadow Dash pierces through enemies & deals shadow burst damage!
    if (state.unlockedAbilities.includes('shadow_dash')) {
      const bonus = state.equippedRelics.includes('relic_shadow_burst') ? 14 : 0;
      for (const w of state.wolves) {
        if (!w.alive || state.shadowDashHitIds.includes(w.id)) continue;
        if (Math.abs(h.x - w.x) < 1.35 * w.scale && Math.abs(h.y + 1.0 - (w.y + 1.0 * w.scale)) < 2.2) {
          state.shadowDashHitIds.push(w.id);
          damageWolf(state, w, 22 + state.bonuses.bonusAtk + bonus, true, h.facing * 7.5, 0.025, 0.2, 16);
        }
      }
    }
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
    const slowMult = h.toxicSlowTimer > 0 ? 0.62 : 1.0;
    const targetVx = moveDir * cfg.moveSpeed * slowMult;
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

  // Climbable mossy trunk Wall-Slide detection (descending + actively pushing into trunk only!)
  h.wallSlideDir = 0;
  if (!h.grounded && h.dashTimer <= 0 && h.vy < -0.5) {
    for (const cw of state.climbWalls) {
      if (h.y + 0.9 >= cw.yMin && h.y <= cw.yMax && Math.abs(h.x - cw.x) <= cw.width * 0.5 + 0.65) {
        const pushDir: -1 | 0 | 1 = h.x < cw.x ? 1 : -1;
        if (Math.sign(moveDir) === pushDir) {
          h.wallSlideDir = pushDir;
          h.vy = Math.max(h.vy, -2.6);
          h.facing = pushDir as 1 | -1;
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

  // Cracked Secret Wall collision
  for (const sw of state.secretWalls) {
    if (!sw.broken && h.y < sw.height - 0.15) {
      const halfW = sw.width * 0.5 + 0.55;
      if (prevX <= sw.x - halfW && h.x > sw.x - halfW) {
        h.x = sw.x - halfW;
        h.vx = 0;
      } else if (prevX >= sw.x + halfW && h.x < sw.x + halfW) {
        h.x = sw.x + halfW;
        h.vx = 0;
      }
    }
  }

  // Combat Arena lock-in barrier when active!
  for (const arena of state.combatArenas) {
    if (arena.state === 'active') {
      h.x = Math.max(arena.xMin + 0.8, Math.min(arena.xMax - 0.8, h.x));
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

  // Ground & tight one-way platforms (skip gone crumbling slabs!)
  const wasGrounded = h.grounded;
  h.grounded = false;
  if (h.vy <= 0 && h.dropThroughTimer <= 0) {
    for (const p of state.platforms) {
      if (p.crumble && p.crumbleState === 'gone') continue;
      const halfW = p.width * (p.dropGrate ? 0.5 : 0.46);
      if (h.x >= p.x - halfW && h.x <= p.x + halfW && prevY >= p.y - 0.14 && h.y <= p.y) {
        h.y = p.y;
        h.vy = 0;
        h.grounded = true;
        h.jumpsRemaining = 2;
        h.groundSlope = 0;
        if (p.crumble && p.crumbleState === 'solid') {
          p.crumbleState = 'shaking';
          p.crumbleTimer = 0;
        }
        break;
      }
    }
  }
  const terrainY = getV4TerrainY(h.x, state.regionId);
  if (!h.grounded && h.y <= terrainY) {
    h.y = terrainY;
    h.vy = 0;
    h.grounded = true;
    h.jumpsRemaining = 2;
    h.groundSlope = getV4TerrainSlope(h.x, state.regionId);
  }

  // Spirit Slam impact shockwave on landing!
  if (h.grounded && h.slamActive) {
    h.slamActive = false;
    state.shakeTimer = Math.max(state.shakeTimer, 0.36);
    state.shakeIntensity = Math.max(state.shakeIntensity, 0.42);
    spawnParticles(state, h.x, h.y + 0.3, '#fde047', 28, 10.5);
    const slamDmg = Math.round((cfg.atk + state.bonuses.bonusAtk) * 2.4);
    for (const w of state.wolves) {
      if (w.alive && Math.abs(w.x - h.x) <= 4.8 && Math.abs(w.y - h.y) <= 2.6) {
        damageWolf(state, w, slamDmg, true, (w.x >= h.x ? 1 : -1) * 9.5, 0.05, 0.35, 45);
      }
    }
    const bwSlam = state.brambleWall;
    if (!bwSlam.broken && Math.abs(bwSlam.x - h.x) <= 4.8 && Math.abs(bwSlam.y - h.y) <= 3.0) {
      bwSlam.hp = 0;
      bwSlam.broken = true;
      spawnParticles(state, bwSlam.x, 2.2, '#34d399', 26, 10.5);
      state.events.push({ type: 'bramble_break', x: bwSlam.x, y: 2.2 });
    }
    for (const sw of state.secretWalls) {
      if (!sw.broken && Math.abs(sw.x - h.x) <= 4.8 && Math.abs(sw.y - h.y) <= 3.0) {
        damageSecretWall(state, sw, 99);
      }
    }
    state.events.push({ type: 'spirit_slam_impact', x: h.x, y: h.y });
  }

  // Terrain Hazards: toxic pools (slow + DoT) & thorn beds (damage + bounce up)
  for (const hz of state.hazards) {
    if (h.x >= hz.xMin && h.x <= hz.xMax && h.y <= hz.y + 0.65) {
      if (hz.kind === 'toxic_pool') {
        h.toxicSlowTimer = 0.25;
        if (h.toxicTickTimer <= 0) {
          h.toxicTickTimer = 0.9;
          damageHero(state, 8, (hz.xMin + hz.xMax) * 0.5);
        }
      } else if (hz.kind === 'thorn_bed') {
        damageHero(state, 14, (hz.xMin + hz.xMax) * 0.5);
        h.vy = Math.max(h.vy, 11.5);
        h.grounded = false;
      }
    }
  }
  // Keep hero gently inside vertical sunken hollow / spore chasm cliff walls when below y = -0.35
  if (h.y < -0.35) {
    for (const [cMin, cMax] of getRegionChasmBounds(state.regionId)) {
      if (prevX > cMin && prevX < cMax) {
        if (h.x < cMin + 0.4) {
          h.x = cMin + 0.4;
          h.vx = Math.max(0, h.vx);
        }
        if (h.x > cMax - 0.4) {
          h.x = cMax - 0.4;
          h.vx = Math.min(0, h.vx);
        }
        break;
      }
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

  if (h.dashTimer <= 0 && !isAttack(h.action) && h.pogoTimer <= 0) {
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

  // Zone tracking (multi-region)
  state.zone = getRegionZone(state.regionId, h.x);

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

  // Region Portals (seamless transitions across Part 1 regions!)
  if (state.portalCooldown <= 0) {
    for (const p of state.portals) {
      if (Math.abs(h.x - p.x) < 1.35 && Math.abs(h.y - p.y) < 2.2) {
        if (p.requiresGateOpen && state.gateState !== 'open') {
          showWhisper(state, p.label, 'Cần mở Cổng Cổ Ngữ bằng 3 Ấn Linh Hồn trước khi qua vùng tiếp theo.', 3.2);
          state.portalCooldown = 1.6;
        } else if (p.requiresBossDefeated && !state.defeatedBosses.includes(p.requiresBossDefeated)) {
          showWhisper(state, p.label, 'Hãy giải thoát Hộ Vệ Rễ Gai trước khi tiến sang Đầm Lầy Sương Độc.', 3.4);
          state.portalCooldown = 1.6;
        } else if (p.implemented === false) {
          showWhisper(state, p.label, 'Phong ấn vùng Đầm Lầy Sương Độc sẽ khai mở trong chương tiếp theo (Lát 3).', 4.0);
          state.portalCooldown = 2.0;
        } else if (p.id === 'portal_c5_to_part2') {
          state.portalCooldown = 2.0;
          state.part1Completed = true;
          state.events.push({ type: 'part1_victory' });
        } else {
          state.portalCooldown = 1.5;
          state.events.push({
            type: 'region_portal',
            targetRegion: p.targetRegion,
            targetX: p.targetX,
            label: p.label
          });
        }
        break;
      }
    }
  }

  // Hidden Sanctuary Memory Heart -> Mystery Revealed! (Ancient Canopy only)
  if (
    state.regionId === 'ancient_canopy' &&
    !state.mysteryRevealed &&
    state.gateState === 'open' &&
    Math.hypot(h.x - state.heartX, h.y + 1.4 - state.heartY) < 2.8
  ) {
    state.mysteryRevealed = true;
    spawnParticles(state, state.heartX, state.heartY, '#fde68a', 42, 12.0);
    showWhisper(
      state,
      'Bí Ẩn Thánh Địa Ký Ức',
      'Trái Tim Rừng Cổ chưa hề chết — hãy bước qua Cổng Hang Nấm phía Đông để tìm tiếp bí mật Phần 1!',
      12.0
    );
    state.events.push({ type: 'mystery_revealed' });
  }

  // Treasure Chests (touch to pop open unless locked by arena!)
  for (const ch of state.chests) {
    if (!ch.opened && Math.abs(h.x - ch.x) < 1.35 && Math.abs(h.y - ch.y) < 1.9) {
      openChest(state, ch);
    }
  }

  // Combat Arenas (lock gates -> 2 waves -> golden chest unlocked!)
  for (const arena of state.combatArenas) {
    if (arena.state === 'idle' && h.x > arena.xMin + 1.5 && h.x < arena.xMax - 1.5 && h.y < 3.5) {
      arena.state = 'active';
      arena.wave = 1;
      const w1a = nextId(state, 'arw');
      const w1b = nextId(state, 'arw');
      arena.waveEnemyIds = [w1a, w1b];
      const midX = (arena.xMin + arena.xMax) * 0.5;
      state.wolves.push(
        { id: w1a, isAlpha: false, enemyKind: 'briar_wolf', x: midX - 2.6, y: 0, vx: 0, vy: 0, facing: 1, patrolMinX: arena.xMin + 0.8, patrolMaxX: arena.xMax - 0.8, hp: 95, maxHp: 95, alive: true, dissolveTimer: 0, aiState: 'chase', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.0, walkCycle: 0, animTime: 0, scale: 1.0 },
        { id: w1b, isAlpha: false, enemyKind: 'cavern_bat', baseY: 4.5, x: midX + 2.6, y: 4.5, vx: 0, vy: 0, facing: -1, patrolMinX: arena.xMin + 0.8, patrolMaxX: arena.xMax - 0.8, hp: 75, maxHp: 75, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.4, walkCycle: 1.2, animTime: 0, scale: 1.0 }
      );
      showWhisper(state, 'Đấu Trường Bị Khóa!', 'Đợt 1/2 — hạ toàn bộ quái để mở rương thưởng cổ!', 3.2);
      state.events.push({ type: 'arena_start', id: arena.id });
    } else if (arena.state === 'active') {
      const aliveWave = state.wolves.some((w) => w.alive && arena.waveEnemyIds.includes(w.id));
      if (!aliveWave) {
        if (arena.wave === 1) {
          arena.wave = 2;
          const w2a = nextId(state, 'arw');
          const w2b = nextId(state, 'arw');
          arena.waveEnemyIds = [w2a, w2b];
          const midX = (arena.xMin + arena.xMax) * 0.5;
          state.wolves.push(
            { id: w2a, isAlpha: false, enemyKind: 'shield_beetle', x: midX + 2.4, y: 0, vx: 0, vy: 0, facing: -1, patrolMinX: arena.xMin + 0.8, patrolMaxX: arena.xMax - 0.8, hp: 135, maxHp: 135, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.3, walkCycle: 0.4, animTime: 0, scale: 1.05 },
            { id: w2b, isAlpha: false, enemyKind: 'mist_wraith', baseY: 4.8, shootCooldown: 1.4, x: midX - 2.4, y: 4.8, vx: 0, vy: 0, facing: 1, patrolMinX: arena.xMin + 0.8, patrolMaxX: arena.xMax - 0.8, hp: 90, maxHp: 90, alive: true, dissolveTimer: 0, aiState: 'patrol', stateTimer: 0, hitFlashTimer: 0, attackCooldown: 1.5, walkCycle: 1.6, animTime: 0, scale: 1.0 }
          );
          showWhisper(state, 'Đợt 2/2!', 'Hộ Vệ Giáp Đá xuất hiện — lướt ra sau lưng hoặc Pogo lên đầu!', 3.2);
        } else {
          arena.state = 'cleared';
          spawnParticles(state, (arena.xMin + arena.xMax) * 0.5, 2.0, '#fde047', 34, 10.5);
          showWhisper(state, 'Chiến Thắng Đấu Trường!', 'Cổng năng lượng đã mở — Rương báu cổ sẵn sàng nhận thưởng!', 4.2);
          state.events.push({ type: 'arena_cleared', id: arena.id });
        }
      }
    }
  }

  // Update Boss Ground Root Spike Telegraphs (Boss #1 Mushroom Sovereign!)
  const keptTelegraphs = [];
  for (const tg of state.groundTelegraphs) {
    if (!tg.erupted) {
      tg.timer -= dt;
      if (tg.timer <= 0) {
        tg.erupted = true;
        spawnParticles(state, tg.x, tg.y + 0.8, '#e879f9', 16, 7.6);
        state.shakeTimer = Math.max(state.shakeTimer, 0.16);
        state.shakeIntensity = Math.max(state.shakeIntensity, 0.22);
      }
      keptTelegraphs.push(tg);
    } else {
      tg.eruptDuration -= dt;
      if (!tg.hitHero && Math.abs(h.x - tg.x) <= tg.width * 0.52 && h.y <= tg.y + 3.4) {
        tg.hitHero = true;
        damageHero(state, tg.damage, tg.x);
      }
      if (tg.eruptDuration > 0) keptTelegraphs.push(tg);
    }
  }
  state.groundTelegraphs = keptTelegraphs;

  // Update Sweeping Eclipse Beams (Boss #3 Eclipse Entity!)
  const keptBeams = [];
  for (const bm of state.eclipseBeams) {
    if (!bm.active) {
      bm.timer -= dt;
      if (bm.timer <= 0) {
        bm.active = true;
        state.shakeTimer = Math.max(state.shakeTimer, 0.2);
        state.shakeIntensity = Math.max(state.shakeIntensity, 0.26);
      }
      keptBeams.push(bm);
    } else {
      bm.activeDuration -= dt;
      if (!bm.hitHero && h.x >= bm.xMin && h.x <= bm.xMax && Math.abs(h.y + 1.0 - bm.y) <= 0.95) {
        bm.hitHero = true;
        damageHero(state, bm.damage, (bm.xMin + bm.xMax) * 0.5);
      }
      if (bm.activeDuration > 0) keptBeams.push(bm);
    }
  }
  state.eclipseBeams = keptBeams;

  // Update Enemies: Briar Wolves, Spore Stalkers, Cavern Bats, Shield Beetles & 3 Unique Bosses!
  let nextActiveBoss: string | null = null;
  for (const w of state.wolves) {
    w.animTime += dt;
    w.hitFlashTimer = Math.max(0, w.hitFlashTimer - dt);
    w.attackCooldown = Math.max(0, w.attackCooldown - dt);
    if (typeof w.shootCooldown === 'number') {
      w.shootCooldown = Math.max(0, w.shootCooldown - dt);
    }

    if (!w.alive) {
      w.dissolveTimer = Math.max(0, w.dissolveTimer - dt * 1.4);
      continue;
    }

    const kind = w.enemyKind ?? 'briar_wolf';
    const dx = h.x - w.x;
    const dist = Math.abs(dx);

    if (kind === 'spore_stalker') {
      // Stationary/slow mushroom sentry that shoots glowing spore orbs at mid-range!
      if (w.aiState === 'stagger') {
        w.stateTimer -= dt;
        w.vx *= Math.exp(-8 * dt);
        if (w.stateTimer <= 0) w.aiState = 'patrol';
      } else if (w.aiState === 'windup') {
        w.stateTimer -= dt;
        w.vx *= Math.exp(-10 * dt);
        w.facing = dx >= 0 ? 1 : -1;
        if (w.stateTimer <= 0) {
          const tdx = h.x - w.x;
          const tdy = h.y + 1.0 - (w.y + 1.4);
          const len = Math.hypot(tdx, tdy) || 1;
          state.projectiles.push({
            id: nextId(state, 'esp'),
            kind: 'enemy_spore',
            fromEnemy: true,
            x: w.x + w.facing * 0.65,
            y: w.y + 1.4,
            vx: (tdx / len) * 7.4,
            vy: (tdy / len) * 7.4,
            facing: tdx >= 0 ? 1 : -1,
            radius: 0.42,
            damage: 14,
            life: 0,
            maxLife: 2.2,
            pierce: false,
            hitIds: [],
            color: '#e879f9'
          });
          w.shootCooldown = 2.4;
          w.aiState = 'recover';
          w.stateTimer = 0.65;
        }
      } else if (w.aiState === 'recover') {
        w.stateTimer -= dt;
        w.vx *= Math.exp(-8 * dt);
        if (w.stateTimer <= 0) w.aiState = 'patrol';
      } else if (dist >= 3.0 && dist <= 11.5 && Math.abs(h.y - w.y) < 5.5 && (w.shootCooldown ?? 0) <= 0) {
        w.aiState = 'windup';
        w.stateTimer = 0.65;
        w.facing = dx >= 0 ? 1 : -1;
      } else {
        w.aiState = 'patrol';
        if (w.x > w.patrolMaxX) w.facing = -1;
        if (w.x < w.patrolMinX) w.facing = 1;
        w.vx = w.facing * 0.7;
      }
      w.vy -= 30.0 * dt;
      w.x = Math.max(w.patrolMinX - 0.8, Math.min(w.patrolMaxX + 0.8, w.x + w.vx * dt));
      w.y = Math.max(0, w.y + w.vy * dt);
      if (w.y === 0) w.vy = 0;
      continue;
    }

    if (kind === 'cavern_bat') {
      // Airborne sine-wave flyer that swoops diagonally toward player then climbs back up!
      const homeY = w.baseY ?? 5.6;
      if (w.aiState === 'stagger') {
        w.stateTimer -= dt;
        w.vx *= Math.exp(-5 * dt);
        w.vy *= Math.exp(-5 * dt);
        if (w.stateTimer <= 0) w.aiState = 'patrol';
      } else if (w.aiState === 'windup') {
        w.stateTimer -= dt;
        w.facing = dx >= 0 ? 1 : -1;
        w.vx *= Math.exp(-8 * dt);
        w.vy = 0.8;
        if (w.stateTimer <= 0) {
          const tdx = h.x - w.x;
          const tdy = h.y + 1.0 - w.y;
          const len = Math.hypot(tdx, tdy) || 1;
          w.vx = (tdx / len) * 9.0;
          w.vy = (tdy / len) * 9.0;
          w.aiState = 'lunge';
          w.stateTimer = 0.55;
        }
      } else if (w.aiState === 'lunge') {
        w.stateTimer -= dt;
        if (Math.abs(h.x - w.x) < 1.2 && Math.abs(h.y + 0.9 - w.y) < 1.25) {
          damageHero(state, 12, w.x);
        }
        if (w.stateTimer <= 0 || w.y <= 0.8) {
          w.aiState = 'recover';
          w.stateTimer = 0.85;
          w.attackCooldown = 2.0;
        }
      } else if (w.aiState === 'recover') {
        w.stateTimer -= dt;
        w.vx *= Math.exp(-4 * dt);
        w.vy = (homeY - w.y) * 3.0;
        if (w.stateTimer <= 0) w.aiState = 'patrol';
      } else {
        w.aiState = 'patrol';
        if (w.x > w.patrolMaxX) w.facing = -1;
        if (w.x < w.patrolMinX) w.facing = 1;
        w.vx = w.facing * 2.1;
        const targetY = homeY + Math.sin(w.animTime * 3.2 + w.walkCycle) * 0.85;
        w.vy = (targetY - w.y) * 3.5;
        if (dist < 9.5 && Math.abs(h.y - w.y) < 7.0 && w.attackCooldown <= 0) {
          w.aiState = 'windup';
          w.stateTimer = 0.5;
          w.facing = dx >= 0 ? 1 : -1;
        }
      }
      w.x = Math.max(w.patrolMinX - 1.5, Math.min(w.patrolMaxX + 1.5, w.x + w.vx * dt));
      w.y = Math.max(0.8, Math.min(homeY + 3.2, w.y + w.vy * dt));
      continue;
    }

    if (kind === 'boss_root_warden' || kind === 'boss_primal_wolf' || kind === 'boss_elder_shade') {
      const isElder = kind === 'boss_elder_shade';
      const isPrimal = kind === 'boss_primal_wolf';
      const engaged = state.gateState === 'open' && h.x > state.gateX + 0.5;
      if (engaged) nextActiveBoss = w.id;
      if (!engaged) {
        w.vx *= Math.exp(-8 * dt);
        w.y = 0;
        continue;
      }
      if ((w.staggeredTimer ?? 0) > 0) {
        w.staggeredTimer = Math.max(0, (w.staggeredTimer ?? 0) - dt);
        w.vx *= Math.exp(-10 * dt);
        if (!isElder) w.y = 0;
        continue;
      }
      const p2 = w.bossPhase === 2;
      const p3 = w.bossPhase === 3;
      w.facing = dx >= 0 ? 1 : -1;
      if (isElder) {
        // Hovering celestial Eclipse Entity glides smoothly above ground (still reachable by ground melee!)
        const targetY = (w.baseY ?? 0.75) + Math.sin(w.animTime * 1.9) * 0.45;
        w.y += (targetY - w.y) * Math.min(1, dt * 3.5);
      }
      if (w.aiState === 'windup') {
        w.stateTimer -= dt;
        w.vx *= Math.exp(-9 * dt);
        if (w.stateTimer <= 0) {
          if ((w.shootCooldown ?? 0) <= 0) {
            const shotCount = w.bossShotCount ?? 0;
            w.bossShotCount = shotCount + 1;
            const useSignatureHazard = shotCount % 2 === 1;
            if (!isElder && !isPrimal && useSignatureHazard && state.groundTelegraphs.length < 3) {
              // Boss #1 signature: Telegraphed Ground Root Spikes beneath hero!
              const count = p2 ? 3 : 2;
              for (let i = 0; i < count; i += 1) {
                const offset = (i - (count - 1) * 0.5) * 3.2;
                const tx = Math.max(w.patrolMinX + 0.8, Math.min(w.patrolMaxX - 0.8, h.x + offset));
                state.groundTelegraphs.push({
                  id: nextId(state, 'rtg'),
                  x: tx,
                  y: 0,
                  width: 1.8,
                  timer: 0.75,
                  eruptDuration: 0.55,
                  erupted: false,
                  damage: p2 ? 20 : 16,
                  hitHero: false
                });
              }
            } else if (isElder && useSignatureHazard && state.eclipseBeams.length === 0) {
              // Boss #3 signature: Sweeping Eclipse Beam!
              const beamY = Math.floor(w.animTime) % 2 === 0 ? 1.3 : 4.4;
              state.eclipseBeams.push({
                id: nextId(state, 'ebm'),
                y: beamY,
                xMin: w.patrolMinX,
                xMax: w.patrolMaxX + 1.0,
                timer: 0.78,
                activeDuration: 0.6,
                active: false,
                damage: p3 ? 28 : p2 ? 24 : 20,
                hitHero: false
              });
            } else {
              const angles = isElder
                ? p3
                  ? [-0.46, -0.23, 0, 0.23, 0.46]
                  : p2
                    ? [-0.36, -0.12, 0.12, 0.36]
                    : [-0.2, 0, 0.2]
                : isPrimal
                  ? p2
                    ? [-0.36, -0.12, 0.12, 0.36]
                    : [-0.22, 0, 0.22]
                  : p2
                    ? [-0.28, 0, 0.28]
                    : [-0.14, 0.14];
              // Slow bashable Giant Spore Orbs for Boss #1!
              const spd = isElder ? (p3 ? 11.4 : p2 ? 10.2 : 8.8) : isPrimal ? (p2 ? 11.0 : 9.4) : p2 ? 7.0 : 6.2;
              for (const ang of angles) {
                const vx = w.facing * Math.cos(ang) * spd;
                const vy = Math.sin(ang) * spd + (ang > 0 ? 1.0 : 0);
                state.projectiles.push({
                  id: nextId(state, 'bwv'),
                  kind: 'boss_wave',
                  fromEnemy: true,
                  homing: isElder && p3 && ang === 0,
                  x: w.x + w.facing * 1.4,
                  y: w.y + 1.4,
                  vx,
                  vy,
                  facing: w.facing,
                  radius: !isElder && !isPrimal ? 0.72 : p3 ? 0.62 : p2 ? 0.58 : 0.52,
                  damage: isElder ? (p3 ? 26 : p2 ? 22 : 18) : isPrimal ? (p2 ? 24 : 18) : p2 ? 22 : 16,
                  life: 0,
                  maxLife: 2.8,
                  pierce: false,
                  hitIds: [],
                  color: isElder
                    ? p3
                      ? '#fef08a'
                      : p2
                        ? '#fb7185'
                        : '#f59e0b'
                    : isPrimal
                      ? p2
                        ? '#fde047'
                        : '#34d399'
                      : p2
                        ? '#fb7185'
                        : '#c084fc'
                });
              }
              if (isPrimal) {
                // Boss #2 signature: Shadow Clone Cross-Slash lunging from opposite side!
                const fromRight = h.x < (w.patrolMinX + w.patrolMaxX) * 0.5;
                state.projectiles.push({
                  id: nextId(state, 'shc'),
                  kind: 'shadow_clone',
                  fromEnemy: true,
                  x: fromRight ? w.patrolMaxX : w.patrolMinX,
                  y: 1.0,
                  vx: (fromRight ? -1 : 1) * (p2 ? 12.8 : 10.6),
                  vy: 0,
                  facing: fromRight ? -1 : 1,
                  radius: 0.75,
                  damage: p2 ? 22 : 18,
                  life: 0,
                  maxLife: 1.8,
                  pierce: true,
                  hitIds: [],
                  color: '#34d399'
                });
              }
            }
            w.shootCooldown = isElder ? (p3 ? 1.85 : p2 ? 2.2 : 2.9) : isPrimal ? (p2 ? 2.1 : 3.0) : p2 ? 2.5 : 3.4;
            w.aiState = 'recover';
            w.stateTimer = p3 ? 0.42 : p2 ? 0.5 : 0.72;
          } else {
            w.aiState = 'lunge';
            w.stateTimer = 0.42;
            w.vx = w.facing * (isElder ? (p3 ? 13.5 : p2 ? 11.8 : 9.6) : isPrimal ? (p2 ? 13.0 : 10.5) : p2 ? 8.0 : 6.4);
            if (!isElder) w.vy = isPrimal ? 5.2 : 2.6;
          }
        }
      } else if (w.aiState === 'lunge') {
        w.stateTimer -= dt;
        if (Math.abs(h.x - w.x) < 1.65 * w.scale && Math.abs(h.y - w.y) < 2.2) {
          damageHero(state, isElder ? (p3 ? 26 : p2 ? 22 : 18) : isPrimal ? (p2 ? 24 : 18) : p2 ? 22 : 16, w.x);
        }
        if (w.stateTimer <= 0) {
          w.aiState = 'recover';
          w.stateTimer = p3 ? 0.4 : p2 ? 0.48 : 0.7;
          w.attackCooldown = isElder ? (p3 ? 0.8 : p2 ? 1.0 : 1.3) : isPrimal ? (p2 ? 0.95 : 1.35) : p2 ? 1.1 : 1.55;
        }
      } else if (w.aiState === 'recover') {
        w.stateTimer -= dt;
        w.vx *= Math.exp(-8 * dt);
        if (w.stateTimer <= 0) w.aiState = 'chase';
      } else {
        w.aiState = 'chase';
        w.vx = w.facing * (isElder ? (p3 ? 4.6 : p2 ? 3.8 : 2.8) : isPrimal ? (p2 ? 4.4 : 3.4) : p2 ? 2.4 : 1.6);
        if (w.attackCooldown <= 0 || (w.shootCooldown ?? 0) <= 0) {
          w.aiState = 'windup';
          w.stateTimer = p3 ? 0.42 : isPrimal || isElder ? (p2 ? 0.46 : 0.62) : p2 ? 0.52 : 0.72;
        }
      }
      if (!isElder) {
        w.vy -= 30.0 * dt;
        w.y = Math.max(0, w.y + w.vy * dt);
        if (w.y === 0) w.vy = 0;
      }
      w.x = Math.max(w.patrolMinX, Math.min(w.patrolMaxX, w.x + w.vx * dt));
      if (Math.abs(w.vx) > 0.3 && w.y <= 0.05) {
        w.walkCycle += Math.abs(w.vx) * dt * 0.9;
      }
      continue;
    }

    if (kind === 'mist_wraith') {
      // Hovering marsh/spire mage firing gently homing wraith orbs!
      const homeY = w.baseY ?? 4.8;
      if (w.aiState === 'stagger') {
        w.stateTimer -= dt;
        w.vx *= Math.exp(-6 * dt);
        if (w.stateTimer <= 0) w.aiState = 'patrol';
      } else if (w.aiState === 'windup') {
        w.stateTimer -= dt;
        w.facing = dx >= 0 ? 1 : -1;
        w.vx *= Math.exp(-8 * dt);
        if (w.stateTimer <= 0) {
          const tdx = h.x - w.x;
          const tdy = h.y + 1.0 - w.y;
          const len = Math.hypot(tdx, tdy) || 1;
          state.projectiles.push({
            id: nextId(state, 'wrb'),
            kind: 'wraith_orb',
            fromEnemy: true,
            homing: true,
            x: w.x + w.facing * 0.6,
            y: w.y,
            vx: (tdx / len) * 6.2,
            vy: (tdy / len) * 6.2,
            facing: tdx >= 0 ? 1 : -1,
            radius: 0.44,
            damage: 15,
            life: 0,
            maxLife: 2.6,
            pierce: false,
            hitIds: [],
            color: '#2dd4bf'
          });
          w.shootCooldown = 2.6;
          w.aiState = 'recover';
          w.stateTimer = 0.7;
        }
      } else if (w.aiState === 'recover') {
        w.stateTimer -= dt;
        w.vx *= Math.exp(-6 * dt);
        if (w.stateTimer <= 0) w.aiState = 'patrol';
      } else if (dist >= 3.2 && dist <= 12.0 && (w.shootCooldown ?? 0) <= 0) {
        w.aiState = 'windup';
        w.stateTimer = 0.62;
        w.facing = dx >= 0 ? 1 : -1;
      } else {
        w.aiState = 'patrol';
        if (w.x > w.patrolMaxX) w.facing = -1;
        if (w.x < w.patrolMinX) w.facing = 1;
        w.vx = w.facing * 1.4;
      }
      const targetY = homeY + Math.sin(w.animTime * 2.2 + w.walkCycle) * 0.65;
      w.vy = (targetY - w.y) * 2.8;
      w.x = Math.max(w.patrolMinX - 1.2, Math.min(w.patrolMaxX + 1.2, w.x + w.vx * dt));
      w.y = Math.max(1.5, Math.min(homeY + 2.8, w.y + w.vy * dt));
      continue;
    }

    // Standard Briar Wolf AI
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
      if (Math.abs(h.x - w.x) < 1.55 * w.scale && Math.abs(h.y - w.y) < 1.7) {
        damageHero(state, w.isAlpha ? 18 : 12, w.x);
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
  state.activeBossId = nextActiveBoss;

  // Relic pickups!
  for (const rel of state.relics) {
    if (!rel.collected && Math.hypot(h.x - rel.x, h.y + 1.0 - rel.y) < 1.65) {
      rel.collected = true;
      spawnParticles(state, rel.x, rel.y, '#fde047', 26, 8.6);
      showWhisper(state, `Ngọc Cổ Ngữ: ${rel.label}`, `${rel.desc} — mở [Tab] → Đền Nâng Cấp để lắp!`, 6.2);
      state.events.push({ type: 'relic_collect', id: rel.id, label: rel.label });
    }
  }

  // Star Altar on Skyroot Spire unlocks Star Flare [R] + Region 5 Elderwood Sanctum!
  if (
    state.regionId === 'skyroot_spire' &&
    !state.starAltarClaimed &&
    state.gateState === 'open' &&
    typeof state.starAltarX === 'number' &&
    Math.abs(h.x - state.starAltarX) < 2.6 &&
    h.y < 3.6
  ) {
    state.starAltarClaimed = true;
    if (!state.unlockedAbilities.includes('star_flare')) {
      state.unlockedAbilities.push('star_flare');
      state.events.push({ type: 'ability_unlocked', ability: 'star_flare', label: 'Quang Cầu Bùng Nổ' });
    }
    spawnParticles(state, state.starAltarX, 2.5, '#fde047', 44, 12.2);
    showWhisper(
      state,
      'Điện Sao Trời Thức Tỉnh!',
      'Mở khóa Quang Cầu Bùng Nổ ([R] — 35 Linh Lực) và lối tới Thánh Địa Cội Nguồn!',
      8.5
    );
  }

  // Magnetized Essence Orbs flying smoothly toward hero!
  const keptOrbs = [];
  for (const orb of state.essenceOrbs) {
    orb.age += dt;
    const dx = h.x - orb.x;
    const dy = h.y + 1.1 - orb.y;
    const d = Math.hypot(dx, dy) || 1;
    if (orb.age > 0.22) {
      const pull = 18.0 + orb.age * 16.0;
      orb.vx += (dx / d) * pull * dt * 4.5;
      orb.vy += (dy / d) * pull * dt * 4.5;
      orb.vx *= Math.exp(-3.2 * dt);
      orb.vy *= Math.exp(-3.2 * dt);
    } else {
      orb.vy -= 8.5 * dt;
    }
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    if (d < 0.9 || orb.age > 2.2) {
      state.events.push({ type: 'orb_collect' });
    } else {
      keptOrbs.push(orb);
    }
  }
  state.essenceOrbs = keptOrbs;

  // Projectiles (hero, homing wraith orbs, enemy & star flare!)
  const aliveProj = [];
  for (const pr of state.projectiles) {
    pr.life += dt;
    if (pr.homing && pr.fromEnemy) {
      const dx = h.x - pr.x;
      const dy = h.y + 1.0 - pr.y;
      const d = Math.hypot(dx, dy) || 1;
      pr.vx += (dx / d) * 4.2 * dt;
      pr.vy += (dy / d) * 4.2 * dt;
      const spd = Math.hypot(pr.vx, pr.vy) || 1;
      pr.vx = (pr.vx / spd) * 6.4;
      pr.vy = (pr.vy / spd) * 6.4;
    }
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    let keep = pr.life < pr.maxLife;
    if (keep && pr.fromEnemy) {
      if (pr.life > 0.06 && Math.abs(h.x - pr.x) < pr.radius + 0.55 && Math.abs(h.y + 1.0 - pr.y) < pr.radius + 0.95) {
        damageHero(state, pr.damage, pr.x);
        keep = false;
      }
    } else if (keep) {
      if (pr.kind === 'bashed_orb') {
        const bwHit = state.brambleWall;
        if (!bwHit.broken && Math.abs(bwHit.x - pr.x) < pr.radius + 0.9 && pr.y < bwHit.height + 0.5) {
          bwHit.hp = 0;
          bwHit.broken = true;
          spawnParticles(state, bwHit.x, 2.2, '#34d399', 26, 10.5);
          state.events.push({ type: 'bramble_break', x: bwHit.x, y: 2.2 });
          keep = false;
        }
        for (const sw of state.secretWalls) {
          if (keep && !sw.broken && Math.abs(sw.x - pr.x) < pr.radius + 0.9 && pr.y < sw.height + 0.5) {
            damageSecretWall(state, sw, 99);
            keep = false;
          }
        }
      }
      for (const w of state.wolves) {
        if (!w.alive || pr.hitIds.includes(w.id)) continue;
        if (Math.abs(w.x - pr.x) < pr.radius + 1.15 * w.scale && Math.abs(w.y + 1.0 * w.scale - pr.y) < pr.radius + 1.1) {
          pr.hitIds.push(w.id);
          damageWolf(
            state,
            w,
            pr.damage,
            pr.kind === 'crescent' || pr.kind === 'star_flare' || pr.kind === 'bashed_orb',
            pr.facing * 6.5,
            pr.kind === 'star_flare' || pr.kind === 'bashed_orb' ? 0.05 : 0.03,
            pr.kind === 'star_flare' || pr.kind === 'bashed_orb' ? 0.34 : 0.2,
            pr.kind === 'bashed_orb' ? 55 : pr.kind === 'star_flare' ? 38 : 0,
            pr.kind === 'bashed_orb' || pr.kind === 'star_flare'
          );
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
  state.essence = save.essence;
  state.playTimeSec = save.playTimeSec;
  state.hero.form = save.heroForm === 'knight' ? 'knight' : 'moonlit';
  state.unlockedAbilities = [...save.unlockedAbilities];
  state.defeatedBosses = [...save.defeatedBosses];
  state.equippedRelics = [...(save.equippedRelics ?? [])];

  for (const sh of state.sanctuaries) {
    sh.discovered =
      save.discoveredShrines.includes(sh.id) ||
      sh.id === 'sanctuary_brook' ||
      sh.id === 'sanctuary_cavern_entry' ||
      sh.id === 'sanctuary_marsh_entry' ||
      sh.id === 'sanctuary_spire_base' ||
      sh.id === 'sanctuary_sanctum_gate';
  }
  for (const sd of state.soulShards) {
    sd.collected = save.collectedShards.includes(sd.id);
  }
  for (const rel of state.relics) {
    rel.collected = (save.collectedRelics ?? []).includes(rel.id);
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
  for (const w of state.wolves) {
    if (isBossKind(w.enemyKind) && save.defeatedBosses.includes(w.id)) {
      w.alive = false;
      w.hp = 0;
      w.dissolveTimer = 0;
    }
  }
  if (state.regionId === 'ancient_canopy' && save.gateOpened) {
    state.gateState = 'open';
    state.gateOpenProgress = 1;
  } else if (state.regionId === 'fungal_caverns' && save.defeatedBosses.includes('boss_root_warden')) {
    state.gateState = 'open';
    state.gateOpenProgress = 1;
  } else if (state.regionId === 'misty_marsh' && save.defeatedBosses.includes('boss_primal_wolf')) {
    state.gateState = 'open';
    state.gateOpenProgress = 1;
  } else if (state.regionId === 'skyroot_spire' && save.unlockedAbilities.includes('star_flare')) {
    state.gateState = 'open';
    state.gateOpenProgress = 1;
    state.starAltarClaimed = true;
  } else if (state.regionId === 'elderwood_sanctum' && save.defeatedBosses.includes('boss_elder_shade')) {
    state.gateState = 'open';
    state.gateOpenProgress = 1;
  }
  state.mysteryRevealed = save.mysteryRevealed;
  state.part1Completed = save.part1Completed === true;
  state.atkUpgradeLevel = save.upgrades.atk;
  state.totalKills = save.totalKills ?? 0;
  state.bossStaggers = save.bossStaggers ?? 0;
  state.completedQuests = [...(save.completedQuests ?? [])];
  for (const ch of state.chests) {
    if ((save.openedChests ?? []).includes(ch.id)) {
      ch.opened = true;
      ch.openAnim = 1;
    }
  }
  for (const sw of state.secretWalls) {
    if ((save.brokenSecretWalls ?? []).includes(sw.id)) {
      sw.broken = true;
      sw.hp = 0;
    }
  }
  for (const arena of state.combatArenas) {
    if ((save.clearedArenas ?? []).includes(arena.id)) {
      arena.state = 'cleared';
      arena.wave = 2;
    }
  }

  const bonuses = computeHeroBonuses(save);
  state.bonuses = bonuses;
  const baseMaxHp = 100;
  state.hero.maxHp = baseMaxHp + bonuses.bonusMaxHp;
  state.hero.hp = state.hero.maxHp;

  const activeShrine = state.sanctuaries.find((sh) => sh.id === save.activeShrineId);
  if (activeShrine) {
    state.activeShrineId = activeShrine.id;
    const isEntry =
      activeShrine.id === 'sanctuary_brook' ||
      activeShrine.id === 'sanctuary_cavern_entry' ||
      activeShrine.id === 'sanctuary_marsh_entry' ||
      activeShrine.id === 'sanctuary_spire_base' ||
      activeShrine.id === 'sanctuary_sanctum_gate';
    if (!isEntry) {
      state.hero.x = activeShrine.x;
      state.hero.y = activeShrine.y;
    }
  }
}

export function extractSaveFromState(state: V4ExplorationState, prev: V7SaveData): V7SaveData {
  const discoveredShrines = new Set(prev.discoveredShrines);
  for (const sh of state.sanctuaries) if (sh.discovered) discoveredShrines.add(sh.id);

  const collectedShards = new Set(prev.collectedShards);
  for (const sd of state.soulShards) if (sd.collected) collectedShards.add(sd.id);

  const collectedRelics = new Set(prev.collectedRelics ?? []);
  for (const rel of state.relics) if (rel.collected) collectedRelics.add(rel.id);

  const collectedSeals = new Set(prev.collectedSeals);
  for (const s of state.seals) if (s.collected) collectedSeals.add(s.id);

  const discoveredLore = new Set(prev.discoveredLore);
  for (const l of state.loreStones) if (l.discovered) discoveredLore.add(l.id);

  const brokenWalls = new Set(prev.brokenWalls);
  if (state.brambleWall.broken) brokenWalls.add(state.brambleWall.id);

  const openedChests = new Set(prev.openedChests ?? []);
  for (const ch of state.chests) if (ch.opened) openedChests.add(ch.id);

  const brokenSecretWalls = new Set(prev.brokenSecretWalls ?? []);
  for (const sw of state.secretWalls) if (sw.broken) brokenSecretWalls.add(sw.id);

  const clearedArenas = new Set(prev.clearedArenas ?? []);
  for (const ar of state.combatArenas) if (ar.state === 'cleared') clearedArenas.add(ar.id);

  const completedQuests = new Set(prev.completedQuests ?? []);
  for (const q of state.completedQuests) completedQuests.add(q);

  const unlockedAbilities = new Set(prev.unlockedAbilities);
  for (const ab of state.unlockedAbilities) unlockedAbilities.add(ab);

  const defeatedBosses = new Set(prev.defeatedBosses);
  for (const bid of state.defeatedBosses) defeatedBosses.add(bid);

  const unlockedRegions = new Set(prev.unlockedRegions);
  unlockedRegions.add(state.regionId);
  if (defeatedBosses.has('boss_root_warden')) unlockedRegions.add('misty_marsh');
  if (defeatedBosses.has('boss_primal_wolf')) unlockedRegions.add('skyroot_spire');
  if (unlockedAbilities.has('star_flare')) unlockedRegions.add('elderwood_sanctum');

  return {
    ...prev,
    regionId: state.regionId,
    activeShrineId: state.activeShrineId,
    heroForm: state.hero.form,
    essence: state.essence,
    playTimeSec: Math.round(state.playTimeSec * 10) / 10,
    unlockedRegions: [...unlockedRegions],
    discoveredShrines: [...discoveredShrines],
    collectedShards: [...collectedShards],
    collectedRelics: [...collectedRelics],
    equippedRelics: [...state.equippedRelics].filter((r) => collectedRelics.has(r)),
    collectedSeals: [...collectedSeals],
    discoveredLore: [...discoveredLore],
    brokenWalls: [...brokenWalls],
    openedChests: [...openedChests],
    brokenSecretWalls: [...brokenSecretWalls],
    clearedArenas: [...clearedArenas],
    completedQuests: [...completedQuests],
    totalKills: Math.max(prev.totalKills ?? 0, state.totalKills),
    bossStaggers: Math.max(prev.bossStaggers ?? 0, state.bossStaggers),
    defeatedBosses: [...defeatedBosses],
    unlockedAbilities: [...unlockedAbilities],
    gateOpened:
      prev.gateOpened || (state.regionId === 'ancient_canopy' && state.gateState === 'open'),
    mysteryRevealed: prev.mysteryRevealed || state.mysteryRevealed,
    part1Completed: prev.part1Completed === true || state.part1Completed,
    updatedAt: Date.now()
  };
}

export function createRegionStateFromSave(
  save: V7SaveData,
  targetRegion: V7RegionId,
  spawnX?: number
): V4ExplorationState {
  const nextSave: V7SaveData = {
    ...save,
    regionId: targetRegion,
    unlockedRegions: save.unlockedRegions.includes(targetRegion)
      ? save.unlockedRegions
      : [...save.unlockedRegions, targetRegion]
  };
  const next = createV4ExplorationState(save.heroForm, targetRegion);
  applySaveToState(next, nextSave);
  if (typeof spawnX === 'number') {
    next.hero.x = Math.max(next.minX + 1.5, Math.min(next.maxX - 1.5, spawnX));
    next.hero.y = Math.max(0, getV4TerrainY(next.hero.x, targetRegion));
  }
  next.portalCooldown = 1.6;
  return next;
}
