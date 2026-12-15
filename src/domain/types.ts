export type Locale = 'vi' | 'en';

export type TimingMode = 'standard' | 'relaxed' | 'chill';

export type Direction = 'up' | 'down' | 'left' | 'right';

export const CollisionType = {
  WALKABLE: 0,
  SOLID: 1,
  WATER: 2,
  LEDGE_SOUTH: 3,
  LEDGE_EAST: 4,
  STREAM_GAP: 5,
  TALL_GRASS: 6
} as const;

export type CollisionCode = (typeof CollisionType)[keyof typeof CollisionType];

export const TileId = {
  GRASS_PLAIN: 0,
  GRASS_TUFT: 1,
  STONE_PATH: 2,
  WOOD_BRIDGE: 3,
  WATER_STREAM: 4,
  LEDGE_SOUTH: 5,
  LEDGE_EAST: 6,
  STREAM_GAP: 7,
  PLAZA_TILE: 8,
  GARDEN_SOIL: 9,
  NONE: 0,
  FLOWER_SWAY: 10,
  TREE_BASE: 11,
  WOOD_FENCE: 12,
  HOUSE_WALL: 13,
  HOUSE_DOOR: 14,
  LAB_WALL: 15,
  LAB_DOOR: 16,
  BOULDER: 17,
  LANTERN_POST: 18,
  WOOD_BENCH: 19,
  TREE_CANOPY: 20,
  HOUSE_ROOF: 21,
  LAB_ROOF: 22,
  ARCH_TOP: 23
} as const;

export interface GameSettings {
  locale: Locale;
  bgmVolume: number;
  sfxVolume: number;
  timingMode: TimingMode;
}

export interface ItemEffect {
  type:
    | 'capture'
    | 'heal_hp'
    | 'heal_hp_percent'
    | 'revive'
    | 'restore_stamina'
    | 'cure_status'
    | 'element_boost'
    | 'exp_boost'
    | 'quest_key';
  amount?: number;
  catchMultiplier?: number;
  element?: string;
  multiplier?: number;
}

export interface ItemConfig {
  id: string;
  category: 'capture' | 'medicine' | 'held' | 'key_item';
  nameKey: string;
  descKey: string;
  iconFrame: string;
  buyPrice: number;
  sellPrice: number;
  usableInBattle: boolean;
  usableInOverworld: boolean;
  effect: ItemEffect;
}

export interface ItemsConfigFile {
  version: number;
  items: ItemConfig[];
}

export interface MapPortal {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  targetMapId: string;
  targetX: number;
  targetY: number;
  targetFacing: Direction;
  transition: 'iris' | 'slide_fade';
  requiredFlag?: string;
  blockedDialogueKey?: string;
}

export interface NpcSideQuestConfig {
  questId: string;
  setsFlag: string;
  silentToast?: boolean;
  requiresFlag?: string;
  requiresItemId?: string;
  consumeItem?: boolean;
  requiresDexCount?: number;
  rewardsItemId?: string;
  rewardQty?: number;
  rewardCoins?: number;
  notReadyDialogueKeys: string[];
  completedDialogueKeys: string[];
}

export interface MapNpcConfig {
  id: string;
  nameKey: string;
  spriteId: string;
  x: number;
  y: number;
  facing: Direction;
  dialogueKeys: string[];
  defeatedDialogueKeys?: string[];
  shopId?: string;
  starterCeremony?: boolean;
  trainerTeam?: Array<{ speciesId: string; level: number }>;
  rewardCoins?: number;
  setsFlagOnWin?: string;
  givesItemIdOnWin?: string;
  requiresFlagOnChallenge?: string;
  blockedChallengeDialogueKeys?: string[];
  triggersPart1Finale?: boolean;
  sideQuestConfig?: NpcSideQuestConfig;
}

export type DecorPropKind = 'campfire' | 'brazier' | 'barrel' | 'crate' | 'stump' | 'boulder';

export interface MapDecorProp {
  id: string;
  kind: DecorPropKind;
  x: number;
  y: number;
  emitsLight?: boolean;
  variant?: number;
}

export type CritterSpecies = 'meadow_slime' | 'bloom_bud';

export interface MapAmbientCritterConfig {
  id: string;
  species: CritterSpecies;
  variant: number;
  homeX: number;
  homeY: number;
  wanderRadius: number;
}

export type ElementType = 'fire' | 'water' | 'grass' | 'electric' | 'earth' | 'aether';

export interface MapEncounterEntry {
  speciesId: string;
  minLevel: number;
  maxLevel: number;
  weight: number;
}

export interface MapConfig {
  id: string;
  nameKey: string;
  subtitleKey: string;
  biome: 'village' | 'meadow' | 'forest' | 'harbor' | 'cavern' | 'summit';
  isSafeHaven: boolean;
  bgmId: string;
  ambientLighting: 'warm_daylight' | 'golden_dusk' | 'bioluminescent' | 'crystal_glow';
  weatherParticle: 'drifting_petals' | 'fireflies' | 'sea_breeze' | 'none';
  width: number;
  height: number;
  tileSize: number;
  spawn: {
    x: number;
    y: number;
    facing: Direction;
  };
  layers: {
    ground: number[];
    decor: number[];
    collision: number[];
    overhead: number[];
  };
  portals: MapPortal[];
  npcs: MapNpcConfig[];
  decorProps?: MapDecorProp[];
  ambientCritters?: MapAmbientCritterConfig[];
  encounterTable?: MapEncounterEntry[] | null;
}

export interface MapObjectReward {
  itemId: string;
  quantity: number;
  coins: number;
}

export interface MapUnlockTile {
  x: number;
  y: number;
  newGroundTile: number;
  newCollision: number;
}

export type FieldObstacleKind =
  | 'thorn_bush'
  | 'ancient_brazier'
  | 'tide_barrier'
  | 'dry_sprout'
  | 'vine_gap'
  | 'volt_relay'
  | 'buried_mound'
  | 'mist_veil';

export type RoamingBehavior = 'wandering' | 'resting' | 'foraging';
export type RoamingTemperament = 'gentle' | 'corrupted';

export interface RoamingCreatureRuntime {
  uid: string;
  speciesId: string;
  level: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  facing: Direction;
  behavior: RoamingBehavior;
  temperament: RoamingTemperament;
  moveTimer: number;
  pauseTimer: number;
  vx: number;
  vy: number;
  bobPhase: number;
}

export interface MapInteractiveObject {
  uid: string;
  mapId: string;
  type:
    | 'mystery_block'
    | 'signpost'
    | 'rest_bench'
    | 'rest_campfire'
    | 'floor_switch'
    | 'puzzle_gate'
    | 'crystal_altar'
    | 'astral_monument'
    | 'field_obstacle'
    | 'starter_altar'
    | 'garden_board'
    | 'cooking_fire'
    | 'waystone'
    | 'memory_echo';
  x: number;
  y: number;
  elevationZ?: number;
  requireJumpHit?: boolean;
  persistent: boolean;
  dialogueKeys?: string[];
  memoryId?: string;
  reward?: MapObjectReward;
  setsWorldFlag?: string;
  unlockWhenAllFlags?: string[];
  unlockTiles?: MapUnlockTile[];
  obstacleKind?: FieldObstacleKind;
  requiredElement?: ElementType;
  summonWild?: {
    speciesId: string;
    level: number;
    setsFlag?: string;
  };
  setsExpansionHook?: 'northernAstralGateInspected';
  addsRelicShard?: string;
}

export interface QuestStepConfig {
  id: string;
  objectiveKey: string;
  doneWhenFlag: string;
}

export interface QuestConfig {
  id: string;
  type: 'main' | 'side';
  titleKey: string;
  steps: QuestStepConfig[];
}

export interface QuestsConfigFile {
  version: number;
  quests: QuestConfig[];
}

export interface MapItemsConfigFile {
  version: number;
  mapObjects: MapInteractiveObject[];
}

export interface GameDataBundle {
  items: ItemsConfigFile;
  map: MapConfig;
  mapItems: MapItemsConfigFile;
}

export interface DataValidationReport {
  valid: boolean;
  errors: string[];
}

export type CharacterAnimState = 'idle' | 'walk' | 'dash' | 'jump';

export interface CharacterGridConfig {
  mode: 'grid_4dir';
  sheet: string;
  row: number;
  frameWidth: number;
  frameHeight: number;
  anchorX: number;
  anchorY: number;
  idleCols: number[];
  walkCols: Record<Direction, number[]>;
  blinkCol: number;
  jumpCol: number;
}

export interface CharacterStripAnim {
  imagePath: string;
  frameCount: number;
  fps: number;
}

export interface CharacterStripConfig {
  mode: 'strip_horizontal_2dir';
  frameWidth: number;
  frameHeight: number;
  anchorX: number;
  anchorY: number;
  defaultFacingRight?: boolean;
  anims: {
    idle: CharacterStripAnim;
    walk: CharacterStripAnim;
    jump?: CharacterStripAnim;
    attack?: CharacterStripAnim;
  };
}

export type CharacterSpriteConfig = CharacterGridConfig | CharacterStripConfig;

export interface CharactersConfigFile {
  version: number;
  characters: Record<string, CharacterSpriteConfig>;
  externalPresets?: Record<string, CharacterSpriteConfig>;
}

export interface MoveActionCommand {
  pattern: 'shrink_ring';
  approachDurationMs: number;
  goodWindowMs: number;
  perfectWindowMs: number;
  perfectBonusMultiplier: number;
  goodBonusMultiplier: number;
}

export interface MoveSecondaryEffect {
  type: 'burn' | 'paralysis' | 'heal_self' | 'none';
  chance: number;
}

export interface MoveConfig {
  id: string;
  nameKey: string;
  descKey: string;
  element: ElementType;
  category: 'physical' | 'special' | 'status';
  power: number;
  accuracy: number;
  staminaCost: number;
  vfxId: string;
  actionCommand: MoveActionCommand;
  secondaryEffect?: MoveSecondaryEffect;
}

export interface MovesConfigFile {
  version: number;
  moves: MoveConfig[];
}

export interface CreatureLearnsetEntry {
  level: number;
  moveId: string;
}

export interface CreatureEvolutionSpec {
  targetId: string;
  minLevel: number;
  requiredItemId: string | null;
}

export interface CreatureBaseStats {
  hp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface CreatureSpeciesConfig {
  id: string;
  dexNumber: number;
  nameKey: string;
  loreKey: string;
  elements: ElementType[];
  spriteId: string;
  rarity: 'starter' | 'common' | 'uncommon' | 'rare' | 'legendary' | 'evolution';
  catchRate: number;
  baseExpYield: number;
  baseStats: CreatureBaseStats;
  learnset: CreatureLearnsetEntry[];
  evolution: CreatureEvolutionSpec | null;
  futureExpansion: {
    stage3EvolutionCondition: string | null;
    awakeningTraitSlotReserved: boolean;
  };
}

export interface CreaturesConfigFile {
  version: number;
  creatures: CreatureSpeciesConfig[];
}

export interface CreatureInstance {
  uid: string;
  speciesId: string;
  nickname?: string;
  level: number;
  exp: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  atk: number;
  def: number;
  spd: number;
  moveIds: string[];
  heldItemId: string | null;
  status: 'none' | 'burn' | 'paralysis';
}

export interface GardenPlotState {
  plotIndex: number;
  seedId: string | null;
  cropId: string | null;
  growthPct: number;
  watered: boolean;
}

export interface ReturnWaystoneState {
  mapId: string;
  x: number;
  y: number;
  facing: Direction;
}

export interface MealBuffState {
  buffType: 'bond_boost' | 'guard_boost' | 'exp_boost' | 'stamina_regen';
  remainingStepsOrBattles: number;
}

export type WorldWeatherState = 'clear' | 'breeze' | 'light_rain' | 'firefly_mist';

export interface CaretakerStateV1 {
  creatureBonds: Record<string, number>;
  observedSpecies: string[];
  gardenPlots: GardenPlotState[];
  harvestBasket: Record<string, number>;
  returnWaystone: ReturnWaystoneState | null;
  discoveredMemories: string[];
  activeMealBuff: MealBuffState | null;
  worldTimeMinutes: number;
  weatherState: WorldWeatherState;
}

export interface CropConfig {
  seedId: string;
  cropId: string;
  stepsToGrow: number;
  baseYield: number;
}

export interface RecipeIngredient {
  itemId: string;
  quantity: number;
}

export interface RecipeConfig {
  id: string;
  nameKey: string;
  descKey: string;
  ingredients: RecipeIngredient[];
  healHpParty: number;
  healStaParty: number;
  cureStatus: boolean;
  buffType: MealBuffState['buffType'] | null;
  buffDuration: number;
}

export interface CropsAndRecipesConfigFile {
  crops: CropConfig[];
  recipes: RecipeConfig[];
}
