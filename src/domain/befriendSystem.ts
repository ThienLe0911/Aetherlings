import { createCreatureInstance, RosterManager } from './creatureProgression';
import type {
  CaretakerStateV1,
  CreatureSpeciesConfig,
  ElementType,
  ItemConfig,
  MoveConfig,
  RoamingBehavior
} from './types';

export const BEFRIEND_FOOD_ITEM_IDS = [
  'honey_berry',
  'stamina_tea',
  'dew_potion',
  'sun_nectar',
  'star_biscuit'
] as const;

const ELEMENT_FAVORITE_FOOD: Record<ElementType, string> = {
  fire: 'sun_nectar',
  water: 'dew_potion',
  grass: 'honey_berry',
  electric: 'stamina_tea',
  earth: 'star_biscuit',
  aether: 'star_biscuit'
};

export function createInitialCaretakerState(): CaretakerStateV1 {
  return {
    creatureBonds: {},
    observedSpecies: [],
    gardenPlots: Array.from({ length: 8 }, (_, idx) => ({
      plotIndex: idx,
      seedId: null,
      cropId: null,
      growthPct: 0,
      watered: false
    })),
    harvestBasket: {},
    returnWaystone: null,
    discoveredMemories: [],
    activeMealBuff: null,
    worldTimeMinutes: 480,
    weatherState: 'clear'
  };
}

export function getFavoriteFoodForElement(element: ElementType): string {
  return ELEMENT_FAVORITE_FOOD[element] ?? 'honey_berry';
}

export function getHabitBehaviorKey(behavior: RoamingBehavior): string {
  if (behavior === 'resting') return 'befriend.habit_resting';
  if (behavior === 'foraging') return 'befriend.habit_foraging';
  return 'befriend.habit_wandering';
}

export interface ObserveResult {
  newlyObserved: boolean;
  habitKey: string;
  favoriteFoodId: string;
}

export function observeSpecies(
  speciesId: string,
  behavior: RoamingBehavior,
  state: CaretakerStateV1,
  primaryElement: ElementType = 'grass'
): ObserveResult {
  const newlyObserved = !state.observedSpecies.includes(speciesId);
  if (newlyObserved) {
    state.observedSpecies.push(speciesId);
  }
  return {
    newlyObserved,
    habitKey: getHabitBehaviorKey(behavior),
    favoriteFoodId: getFavoriteFoodForElement(primaryElement)
  };
}

export interface FeedCreatureOptions {
  speciesId: string;
  level: number;
  primaryElement: ElementType;
  itemId: string;
  inventory: Record<string, number>;
  state: CaretakerStateV1;
  roster: RosterManager;
  speciesCatalog: readonly CreatureSpeciesConfig[];
  movesCatalog: readonly MoveConfig[];
  itemsCatalog: readonly ItemConfig[];
  bondMultiplier?: number;
}

export interface FeedCreatureResult {
  ok: boolean;
  errorKey?: string;
  isFavorite: boolean;
  bondDelta: number;
  bondAfter: number;
  befriended: boolean;
  sentToBox: boolean;
}

export function feedCreature(opts: FeedCreatureOptions): FeedCreatureResult {
  const isAllowedFood = (BEFRIEND_FOOD_ITEM_IDS as readonly string[]).includes(opts.itemId);
  const owned = opts.inventory[opts.itemId] ?? 0;
  if (!isAllowedFood || owned <= 0) {
    return {
      ok: false,
      errorKey: 'befriend.no_food',
      isFavorite: false,
      bondDelta: 0,
      bondAfter: opts.state.creatureBonds[opts.speciesId] ?? 0,
      befriended: false,
      sentToBox: false
    };
  }

  const spec = opts.speciesCatalog.find((s) => s.id === opts.speciesId);
  if (!spec) {
    return {
      ok: false,
      errorKey: 'befriend.no_food',
      isFavorite: false,
      bondDelta: 0,
      bondAfter: opts.state.creatureBonds[opts.speciesId] ?? 0,
      befriended: false,
      sentToBox: false
    };
  }

  // Consume 1 item cleanly
  if (owned <= 1) {
    delete opts.inventory[opts.itemId];
  } else {
    opts.inventory[opts.itemId] = owned - 1;
  }

  const favFood = getFavoriteFoodForElement(opts.primaryElement);
  const isFavorite = opts.itemId === favFood;
  const baseDelta = isFavorite ? 50 : 25;
  const mult = Math.max(1, opts.bondMultiplier ?? 1);
  const bondDelta = Math.round(baseDelta * mult);

  const curBond = opts.state.creatureBonds[opts.speciesId] ?? 0;
  const nextBond = Math.min(100, curBond + bondDelta);
  opts.state.creatureBonds[opts.speciesId] = nextBond;

  let befriended = false;
  let sentToBox = false;
  if (nextBond >= 100) {
    befriended = true;
    const creature = createCreatureInstance(spec, opts.movesCatalog, opts.level);
    const dest = opts.roster.addCapturedCreature(creature);
    sentToBox = dest === 'box';
    opts.roster.markCaught(opts.speciesId);
    // Reset extra species bond partially so additional encounters can still be befriended later if desired
    opts.state.creatureBonds[opts.speciesId] = 25;
  } else {
    opts.roster.markSeen(opts.speciesId);
  }

  return {
    ok: true,
    isFavorite,
    bondDelta,
    bondAfter: nextBond,
    befriended,
    sentToBox
  };
}
