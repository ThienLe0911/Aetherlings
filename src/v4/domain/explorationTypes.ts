export type V4FormId = 'moonlit' | 'knight';

export type V7RegionId =
  | 'ancient_canopy'
  | 'fungal_caverns'
  | 'misty_marsh'
  | 'skyroot_spire'
  | 'elderwood_sanctum';

export type V7AbilityId = 'double_jump' | 'wall_jump' | 'shadow_dash' | 'spirit_slam' | 'star_flare';

export type V7RelicId =
  | 'relic_vampire_petal'
  | 'relic_shadow_burst'
  | 'relic_long_blade'
  | 'relic_iron_bark';

export type V7UpgradeStat = 'hp' | 'atk' | 'wisp' | 'dash';

export interface V7Upgrades {
  hp: number;
  atk: number;
  wisp: number;
  dash: number;
}

export interface V7HeroBonuses {
  bonusMaxHp: number;
  bonusAtk: number;
  wispCdMult: number;
  dashCdMult: number;
}

export type V8QuestId = 'quest_shards_3' | 'quest_slayer_8' | 'quest_stagger_boss';

export interface V7SaveData {
  schemaVersion: 2;
  regionId: V7RegionId;
  activeShrineId: string;
  heroForm: V4FormId;
  essence: number;
  playTimeSec: number;
  unlockedRegions: V7RegionId[];
  discoveredShrines: string[];
  collectedShards: string[];
  collectedSeals: string[];
  discoveredLore: string[];
  brokenWalls: string[];
  defeatedBosses: string[];
  unlockedAbilities: V7AbilityId[];
  collectedRelics: V7RelicId[];
  equippedRelics: V7RelicId[];
  upgrades: V7Upgrades;
  gateOpened: boolean;
  mysteryRevealed: boolean;
  part1Completed?: boolean;
  openedChests?: string[];
  brokenSecretWalls?: string[];
  clearedArenas?: string[];
  completedQuests?: V8QuestId[];
  totalKills?: number;
  bossStaggers?: number;
  updatedAt: number;
}

export interface V4SanctuaryShrine {
  id: string;
  name: string;
  x: number;
  y: number;
  regionId: V7RegionId;
  discovered: boolean;
}

export interface V4SoulShard {
  id: string;
  label: string;
  x: number;
  y: number;
  regionId: V7RegionId;
  collected: boolean;
}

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
  | 'skill1'
  | 'spirit_slam'
  | 'star_flare'
  | 'focus_heal'
  | 'pogo'
  | 'bash_aim'
  | 'bash_launch';

export type V4ZoneId =
  | 'moonlit_brook'
  | 'briar_hollow'
  | 'sealed_gate'
  | 'memory_sanctuary'
  | 'cavern_entry'
  | 'spore_chasm'
  | 'crystal_vault'
  | 'warden_arena'
  | 'marsh_edge'
  | 'toxic_fen'
  | 'wraith_bog'
  | 'primal_lair'
  | 'spire_base'
  | 'cloud_steps'
  | 'wind_ascent'
  | 'star_summit'
  | 'sanctum_gate'
  | 'obsidian_hall'
  | 'eclipse_bridge'
  | 'heart_throne';

export type V4EnemyKind =
  | 'briar_wolf'
  | 'spore_stalker'
  | 'cavern_bat'
  | 'mist_wraith'
  | 'shield_beetle'
  | 'boss_root_warden'
  | 'boss_primal_wolf'
  | 'boss_elder_shade';

export interface V4HazardZone {
  id: string;
  kind: 'toxic_pool' | 'thorn_bed';
  xMin: number;
  xMax: number;
  y: number;
}

export interface V4RelicPickup {
  id: V7RelicId;
  label: string;
  desc: string;
  x: number;
  y: number;
  regionId: V7RegionId;
  collected: boolean;
}

export interface V4EssenceOrb {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  color: string;
}

export interface V4RegionPortal {
  id: string;
  x: number;
  y: number;
  targetRegion: V7RegionId;
  targetX: number;
  label: string;
  requiresGateOpen?: boolean;
  requiresBossDefeated?: string;
  implemented?: boolean;
}

export interface V4Platform {
  id: string;
  x: number;
  y: number;
  width: number;
  style: 'root' | 'moss_stone' | 'canopy';
  /** If true, sits flush over a sunken hollow shaft and lets player press Down to drop underneath. */
  dropGrate?: boolean;
  /** Crumbling ancient slab: shakes on step, disappears briefly, then reforms. */
  crumble?: boolean;
  crumbleState?: 'solid' | 'shaking' | 'gone';
  crumbleTimer?: number;
  /** Optional moving platform kinematics. */
  moveAxis?: 'x' | 'y';
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
  originX?: number;
  originY?: number;
  prevX?: number;
  prevY?: number;
}

export interface V4BashLantern {
  id: string;
  x: number;
  y: number;
  color?: string;
  pulseTimer: number;
}

export interface V4SecretWall {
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

export interface V4Chest {
  id: string;
  x: number;
  y: number;
  essenceReward: number;
  opened: boolean;
  openAnim: number;
  label: string;
  requiresArenaId?: string;
}

export interface V4CombatArena {
  id: string;
  xMin: number;
  xMax: number;
  state: 'idle' | 'active' | 'cleared';
  wave: 0 | 1 | 2;
  waveEnemyIds: string[];
  rewardChestId: string;
}

export interface V4GroundHazardTelegraph {
  id: string;
  x: number;
  y: number;
  width: number;
  timer: number;
  eruptDuration: number;
  erupted: boolean;
  damage: number;
  hitHero: boolean;
}

export interface V4EclipseBeam {
  id: string;
  y: number;
  xMin: number;
  xMax: number;
  timer: number;
  activeDuration: number;
  active: boolean;
  damage: number;
  hitHero: boolean;
}

export interface V4Npc {
  id: string;
  name: string;
  title: string;
  x: number;
  y: number;
  regionId: V7RegionId;
  greeting: string;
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
  soul: number;
  maxSoul: number;
  deathRespawnTimer: number;
  slamActive: boolean;
  toxicSlowTimer: number;
  toxicTickTimer: number;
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
  comboCount: number;
  comboTimer: number;
  pogoTimer: number;
  perfectDashWindow: number;
  perfectCounterFlash: number;
  bashActive: boolean;
  bashTargetX: number;
  bashTargetY: number;
  bashTargetKind: 'lantern' | 'projectile' | null;
  bashTargetId: string | null;
  bashDirX: number;
  bashDirY: number;
  bashTimer: number;
}

export interface V4WolfEnemy {
  id: string;
  isAlpha: boolean;
  enemyKind?: V4EnemyKind;
  bossName?: string;
  bossPhase?: 1 | 2 | 3;
  bossShotCount?: number;
  baseY?: number;
  shootCooldown?: number;
  poise?: number;
  maxPoise?: number;
  staggeredTimer?: number;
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
  kind:
    | 'wisp'
    | 'crescent'
    | 'enemy_spore'
    | 'boss_wave'
    | 'wraith_orb'
    | 'star_flare'
    | 'bashed_orb'
    | 'shadow_clone';
  fromEnemy?: boolean;
  homing?: boolean;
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
  moveY?: number;
  jumpPressed?: boolean;
  jumpHeld?: boolean;
  downPressed?: boolean;
  attackPressed?: boolean;
  skill1Pressed?: boolean;
  dashPressed?: boolean;
  healPressed?: boolean;
  flarePressed?: boolean;
  bashPressed?: boolean;
  bashReleased?: boolean;
  slamPressed?: boolean;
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
  | { type: 'sanctuary_rest'; id: string; name: string }
  | { type: 'shard_collect'; id: string; count: number; total: number; label: string }
  | { type: 'essence_gain'; amount: number; total: number; x: number; y: number }
  | { type: 'hero_hit'; amount: number }
  | { type: 'region_portal'; targetRegion: V7RegionId; targetX: number; label: string }
  | { type: 'boss_phase2'; id: string; name: string }
  | {
      type: 'boss_defeated';
      id: string;
      name: string;
      unlockedAbility?: V7AbilityId;
      unlockedRegion?: V7RegionId;
    }
  | { type: 'ability_unlocked'; ability: V7AbilityId; label: string }
  | { type: 'hero_defeated' }
  | { type: 'focus_heal'; amount: number }
  | { type: 'boss_staggered'; id: string; name: string }
  | { type: 'spirit_slam_impact'; x: number; y: number }
  | { type: 'star_flare_cast'; x: number; y: number }
  | { type: 'relic_collect'; id: V7RelicId; label: string }
  | { type: 'orb_collect' }
  | { type: 'boss_phase3'; id: string; name: string }
  | { type: 'part1_victory' }
  | { type: 'bash_aim'; targetX: number; targetY: number }
  | { type: 'bash_launch'; deflected: boolean; x: number; y: number }
  | { type: 'pogo_bounce'; x: number; y: number }
  | { type: 'perfect_counter'; x: number; y: number }
  | { type: 'shield_block'; x: number; y: number }
  | { type: 'secret_wall_break'; id: string; x: number; y: number }
  | { type: 'chest_open'; id: string; reward: number; x: number; y: number }
  | { type: 'arena_start'; id: string }
  | { type: 'arena_cleared'; id: string }
  | { type: 'boss_finisher'; id: string; name: string }
  | { type: 'quest_completed'; id: V8QuestId; reward: number };

export interface V4ExplorationState {
  minX: number;
  maxX: number;
  time: number;
  playTimeSec: number;
  regionId: V7RegionId;
  essence: number;
  bonuses: V7HeroBonuses;
  activeShrineId: string;
  sanctuaries: V4SanctuaryShrine[];
  soulShards: V4SoulShard[];
  portals: V4RegionPortal[];
  hazards: V4HazardZone[];
  relics: V4RelicPickup[];
  equippedRelics: V7RelicId[];
  essenceOrbs: V4EssenceOrb[];
  starAltarX?: number;
  starAltarClaimed?: boolean;
  unlockedAbilities: V7AbilityId[];
  defeatedBosses: string[];
  activeBossId: string | null;
  shadowDashHitIds: string[];
  portalCooldown: number;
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
  part1Completed: boolean;
  atkUpgradeLevel: number;
  bossFinisherTimer: number;
  bashLanterns: V4BashLantern[];
  secretWalls: V4SecretWall[];
  chests: V4Chest[];
  combatArenas: V4CombatArena[];
  groundTelegraphs: V4GroundHazardTelegraph[];
  eclipseBeams: V4EclipseBeam[];
  npcs: V4Npc[];
  totalKills: number;
  bossStaggers: number;
  completedQuests: V8QuestId[];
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
