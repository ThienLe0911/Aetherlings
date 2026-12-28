export type V3FormId = 'moonlit' | 'fox' | 'knight';

export type AttackPhase = 'none' | 'anticipation' | 'swing' | 'follow_through';

export type HeroActionState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'double_jump'
  | 'fall'
  | 'land'
  | 'dash'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'skill1';

export interface PlatformLedge {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface V3HeroState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  jumpsRemaining: number;
  form: V3FormId;
  hp: number;
  maxHp: number;
  action: HeroActionState;
  actionTimer: number;
  landTimer: number;
  attackPhase: AttackPhase;
  attackProgress: number;
  attackDuration: number;
  attackHitIds: string[];
  comboStep: 0 | 1 | 2 | 3;
  comboWindowTimer: number;
  queuedAttack: boolean;
  dashTimer: number;
  dashCooldown: number;
  iframeTimer: number;
  skill1Cooldown: number;
  formSwitchCooldown: number;
  formFlashTimer: number;
  hitFlashTimer: number;
  animTime: number;
  doubleJumpSpin: number;
}

export interface V3EnemyState {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  patrolCenterX: number;
  patrolHalfWidth: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  aiState: 'patrol' | 'chase' | 'windup' | 'lunge' | 'recover' | 'stagger';
  stateTimer: number;
  hitFlashTimer: number;
  attackCooldown: number;
  animTime: number;
  width: number;
  height: number;
}

export interface V3Projectile {
  id: string;
  kind: 'crescent' | 'wisp';
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  pierce: boolean;
  hitIds: string[];
  color: string;
}

export interface V3SlashArc {
  id: string;
  kind: 'attack1' | 'attack2' | 'attack3' | 'spin360' | 'crescent_burst' | 'cross_x';
  x: number;
  y: number;
  facing: 1 | -1;
  radius: number;
  age: number;
  duration: number;
  color: string;
  accentColor: string;
}

export interface V3SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface V3DamageNumber {
  id: string;
  x: number;
  y: number;
  amount: number;
  crit: boolean;
  age: number;
  duration: number;
}

export interface V3SliceInput {
  moveX: number; // -1..1
  jumpPressed?: boolean;
  attackPressed?: boolean;
  skill1Pressed?: boolean;
  dashPressed?: boolean;
}

export type V3SliceEvent =
  | { type: 'jump'; isDouble: boolean }
  | { type: 'land' }
  | { type: 'dash'; form: V3FormId }
  | { type: 'form_switch'; form: V3FormId }
  | { type: 'attack_swing'; action: 'attack1' | 'attack2' | 'attack3' | 'skill1'; form: V3FormId }
  | { type: 'hit'; enemyId: string; amount: number; crit: boolean; x: number; y: number }
  | { type: 'enemy_ko'; enemyId: string; x: number; y: number }
  | { type: 'enemy_respawn'; enemyId: string; x: number; y: number }
  | { type: 'hero_hit'; amount: number };

export interface V3SliceState {
  minX: number;
  maxX: number;
  groundY: number;
  time: number;
  hitStopTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  comboCount: number;
  comboDecayTimer: number;
  platforms: PlatformLedge[];
  hero: V3HeroState;
  enemies: V3EnemyState[];
  projectiles: V3Projectile[];
  slashes: V3SlashArc[];
  sparks: V3SparkParticle[];
  damages: V3DamageNumber[];
  events: V3SliceEvent[];
  nextId: number;
  rngState: number;
}
