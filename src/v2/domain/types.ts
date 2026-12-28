export type HeroFormId = 'moonlit' | 'fox' | 'knight';

export type EnemyArchetypeId = 'stalker' | 'spore' | 'golem' | 'weaver';

export type BossId = 'stag_lord' | 'spore_sovereign' | 'runic_colossus' | 'aetherion_reborn';

export type BiomeId = 'moonlit_grove' | 'spore_marsh' | 'runic_ruins' | 'aetherion_sanctum';

export type StageId =
  | '1-1'
  | '1-2'
  | '1-3'
  | '2-1'
  | '2-2'
  | '2-3'
  | '3-1'
  | '3-2'
  | '3-3'
  | '4-1'
  | '4-2'
  | '4-3';

export interface FormDefinition {
  id: HeroFormId;
  order: 1 | 2 | 3;
  nameKey: string;
  roleKey: string;
  skill1Key: string;
  baseMaxHp: number;
  baseAtk: number;
  baseDef: number;
  moveSpeed: number;
  dashSpeed: number;
  dashDuration: number;
  dashCooldown: number;
  dashIframe: number;
  attackCooldown: number;
  attackRange: number;
  attackArcRad: number;
  skill1Cooldown: number;
  shieldBreakMult: number;
  primaryColor: string;
  glowColor: string;
  hasWispCompanion: boolean;
}

export interface BonfireUpgrades {
  atkLevel: number;
  hpLevel: number;
  potionLevel: number;
  cdrLevel: number;
  formMasteryLevel: number;
}

export type UpgradeKey = keyof BonfireUpgrades;

export interface PillarObstacle {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface StageWaveConfig {
  spawns: Array<{
    archetype: EnemyArchetypeId;
    count: number;
  }>;
  bossId?: BossId;
}

export interface StageConfig {
  id: StageId;
  chapter: 1 | 2 | 3 | 4;
  order: number;
  biome: BiomeId;
  nameKey: string;
  chapterNameKey: string;
  arenaRadius: number;
  recommendedPower: number;
  essenceReward: number;
  isBossStage: boolean;
  bossId?: BossId;
  storyBannerKey?: string;
  pillars: PillarObstacle[];
  waves: StageWaveConfig[];
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingX: number;
  facingZ: number;
  radius: number;
  form: HeroFormId;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  moveSpeed: number;
  potions: number;
  maxPotions: number;
  comboStep: 0 | 1 | 2 | 3;
  comboWindowTimer: number;
  attackCooldown: number;
  attackAnimTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  iframeTimer: number;
  skill1Cooldown: number;
  skill1AnimTimer: number;
  skill2Cooldown: number;
  skill2AnimTimer: number;
  formSwitchCooldown: number;
  formSwitchFlashTimer: number;
  wispCooldown: number;
  hitFlashTimer: number;
  invulnHurtTimer: number;
  animTime: number;
  isMoving: boolean;
}

export type EnemyAiState = 'chase' | 'windup' | 'recover' | 'stagger';

export interface EnemyEntity {
  id: string;
  archetype: EnemyArchetypeId;
  isBoss: boolean;
  bossId?: BossId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingX: number;
  facingZ: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  atk: number;
  moveSpeed: number;
  attackRange: number;
  attackCooldown: number;
  windupDuration: number;
  aiState: EnemyAiState;
  stateTimer: number;
  phase: 1 | 2;
  phaseTransitioned: boolean;
  attackPattern: number;
  hitFlashTimer: number;
  telegraphX: number;
  telegraphZ: number;
  telegraphRadius: number;
  telegraphKind: 'none' | 'circle' | 'line' | 'ring';
  essenceDrop: number;
}

export type ProjectileKind = 'wisp' | 'crescent' | 'spore' | 'dark_bolt' | 'boss_orb';

export interface ProjectileEntity {
  id: string;
  kind: ProjectileKind;
  owner: 'player' | 'enemy';
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  shieldDamage: number;
  life: number;
  maxLife: number;
  pierce: boolean;
  hitIds: string[];
  color: string;
}

export interface PickupOrb {
  id: string;
  kind: 'essence' | 'heal';
  x: number;
  z: number;
  value: number;
  age: number;
}

export interface SlashEffect {
  id: string;
  kind: 'combo1' | 'combo2' | 'combo3' | 'acrobatic' | 'crescent' | 'cross' | 'runic_burst' | 'boss_nova';
  x: number;
  z: number;
  angle: number;
  radius: number;
  age: number;
  duration: number;
  color: string;
}

export interface FloatingDamage {
  id: string;
  x: number;
  z: number;
  amount: number;
  kind: 'damage' | 'crit' | 'shield' | 'heal' | 'hurt';
  age: number;
  duration: number;
}

export interface CombatInput {
  moveX: number;
  moveZ: number;
  aimX?: number;
  aimZ?: number;
}

export type CombatEvent =
  | { type: 'slash'; form: HeroFormId; comboStep: 1 | 2 | 3 }
  | { type: 'skill1'; form: HeroFormId }
  | { type: 'skill2' }
  | { type: 'dash'; form: HeroFormId }
  | { type: 'form_switch'; form: HeroFormId }
  | { type: 'wisp_fire' }
  | { type: 'enemy_hit'; enemyId: string; amount: number; crit: boolean; shieldHit: boolean; x: number; z: number }
  | { type: 'shield_break'; enemyId: string; x: number; z: number }
  | { type: 'enemy_die'; enemyId: string; isBoss: boolean; x: number; z: number }
  | { type: 'boss_phase2'; bossId: BossId; x: number; z: number }
  | { type: 'player_hit'; amount: number }
  | { type: 'player_heal'; amount: number }
  | { type: 'pickup'; kind: 'essence' | 'heal'; value: number }
  | { type: 'wave_clear'; waveIndex: number }
  | { type: 'stage_clear'; stageId: StageId; essenceBonus: number }
  | { type: 'player_defeat'; stageId: StageId };

export type CombatPhase = 'playing' | 'portal_open' | 'stage_clear' | 'defeat';

export interface CombatState {
  stage: StageConfig;
  biome: BiomeId;
  arenaRadius: number;
  time: number;
  hitStopTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  upgrades: BonfireUpgrades;
  player: PlayerState;
  pillars: PillarObstacle[];
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  pickups: PickupOrb[];
  slashes: SlashEffect[];
  floatingDamages: FloatingDamage[];
  waveIndex: number;
  totalWaves: number;
  waveSpawned: boolean;
  portalActive: boolean;
  portalX: number;
  portalZ: number;
  portalRadius: number;
  essencesEarned: number;
  kills: number;
  phase: CombatPhase;
  events: CombatEvent[];
  nextId: number;
  rngState: number;
  wispAngle: number;
}
