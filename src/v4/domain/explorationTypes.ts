export type V4FormId = 'moonlit' | 'fox' | 'knight';

export type V4AttackPhase = 'none' | 'anticipation' | 'swing' | 'follow_through';

export type V4HeroAction =
  | 'idle'
  | 'prowl'
  | 'run'
  | 'crouch'
  | 'jump'
  | 'double_jump'
  | 'fall'
  | 'wall_slide'
  | 'land'
  | 'dash'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'skill1';

export type V4ZoneId = 'moonlit_brook' | 'briar_hollow' | 'sealed_gate' | 'memory_sanctuary';

export interface V4Platform {
  id: string;
  x: number;
  y: number;
  width: number;
  style: 'root' | 'moss_stone' | 'canopy';
  /** If true, sits flush over a sunken hollow shaft and lets player press Down to drop underneath. */
  dropGrate?: boolean;
}

export interface V4ClimbWall {
  id: string;
  x: number;
  yMin: number;
  yMax: number;
  width: number;
}

export interface V4BouncePad {
  id: string;
  x: number;
  y: number;
  radius: number;
  bounceVel: number;
  squishTimer: number;
}

export interface V4Updraft {
  id: string;
  x: number;
  yMin: number;
  yMax: number;
  width: number;
  liftAccel: number;
}

export interface V4BrambleWall {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  broken: boolean;
  hitFlashTimer: number;
}

export interface V4SpiritSeal {
  id: string;
  x: number;
  y: number;
  collected: boolean;
  zone: V4ZoneId;
  label: string;
}

export interface V4LoreStone {
  id: string;
  x: number;
  y: number;
  title: string;
  whisper: string;
  discovered: boolean;
}

export interface V4HeroState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpsRemaining: number;
  form: V4FormId;
  hp: number;
  maxHp: number;
  action: V4HeroAction;
  actionTimer: number;
  landTimer: number;
  attackPhase: V4AttackPhase;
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
  wispCooldown: number;
  runCycle: number;
  animTime: number;
  doubleJumpSpin: number;
  wallSlideDir: -1 | 0 | 1;
  dropThroughTimer: number;
  /** Smoothly blends 0 (feline lateral-sequence walk) -> 1 (supple rotary gallop). */
  gaitBlend: number;
  /** Surface normal slope (radians) so 4-legged body hugs undulating forest terrain. */
  groundSlope: number;
}

export interface V4WolfEnemy {
  id: string;
  isAlpha: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  patrolMinX: number;
  patrolMaxX: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  dissolveTimer: number;
  aiState: 'patrol' | 'chase' | 'windup' | 'lunge' | 'recover' | 'stagger';
  stateTimer: number;
  hitFlashTimer: number;
  attackCooldown: number;
  walkCycle: number;
  animTime: number;
  scale: number;
}

export interface V4Projectile {
  id: string;
  kind: 'wisp' | 'crescent';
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

export interface V4Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface V4DamagePop {
  id: string;
  x: number;
  y: number;
  amount: number;
  crit: boolean;
  age: number;
  duration: number;
}

export interface V4Input {
  moveX: number;
  jumpPressed?: boolean;
  downPressed?: boolean;
  attackPressed?: boolean;
  skill1Pressed?: boolean;
  dashPressed?: boolean;
}

export type V4Event =
  | { type: 'jump'; isDouble: boolean }
  | { type: 'wall_jump'; x: number; y: number }
  | { type: 'bounce'; x: number; y: number }
  | { type: 'land' }
  | { type: 'dash'; form: V4FormId }
  | { type: 'form_switch'; form: V4FormId }
  | { type: 'attack_swing'; action: 'attack1' | 'attack2' | 'attack3' | 'skill1'; form: V4FormId }
  | { type: 'hit'; amount: number; crit: boolean; x: number; y: number }
  | { type: 'bramble_hit'; x: number; y: number }
  | { type: 'bramble_break'; x: number; y: number }
  | { type: 'wolf_ko'; x: number; y: number; isAlpha: boolean }
  | { type: 'seal_collect'; count: number; total: number; label: string }
  | { type: 'lore_whisper'; title: string; whisper: string }
  | { type: 'gate_awakening' }
  | { type: 'gate_opened' }
  | { type: 'mystery_revealed' }
  | { type: 'hero_hit'; amount: number };

export interface V4ExplorationState {
  minX: number;
  maxX: number;
  time: number;
  hitStopTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  zone: V4ZoneId;
  platforms: V4Platform[];
  climbWalls: V4ClimbWall[];
  bouncePads: V4BouncePad[];
  updrafts: V4Updraft[];
  brambleWall: V4BrambleWall;
  seals: V4SpiritSeal[];
  loreStones: V4LoreStone[];
  pedestalX: number;
  gateX: number;
  gateState: 'sealed' | 'opening' | 'open';
  gateOpenProgress: number; // 0..1
  heartX: number;
  heartY: number;
  mysteryRevealed: boolean;
  whisperTitle: string | null;
  whisperText: string | null;
  whisperTimer: number;
  hero: V4HeroState;
  wolves: V4WolfEnemy[];
  projectiles: V4Projectile[];
  particles: V4Particle[];
  damages: V4DamagePop[];
  events: V4Event[];
  nextId: number;
  rngState: number;
}
