import type {
  CaretakerStateV1,
  CreatureInstance,
  Direction,
  GameSettings
} from './types';

export type SaveSlotId = 'auto' | 'slot_1' | 'slot_2' | 'slot_3';

export interface ExpansionHooksV1 {
  part1Cleared: boolean;
  northernAstralGateInspected: boolean;
  astralRelicShards: string[];
  reservedSanctuaryPlotLevel: number;
}

export interface SavePlayerStateV1 {
  name: string;
  coins: number;
  mapId: string;
  x: number;
  y: number;
  facing: Direction;
  lastHavenRespawn: {
    mapId: string;
    x: number;
    y: number;
  };
  shrineSeals: string[];
}

export interface SaveWorldStateV1 {
  flags: string[];
  openedMapObjects: string[];
  defeatedTrainers: string[];
  activeQuestIds: string[];
  completedQuestIds: string[];
}

export interface SaveDataV1 {
  schemaVersion: 1;
  savedAtIso: string;
  playTimeSeconds: number;
  settings: GameSettings;
  player: SavePlayerStateV1;
  party: CreatureInstance[];
  sanctuaryBox: CreatureInstance[];
  dex: {
    seenIds: string[];
    caughtIds: string[];
  };
  inventory: Record<string, number>;
  worldState: SaveWorldStateV1;
  expansionHooks: ExpansionHooksV1;
  caretakerState?: CaretakerStateV1;
}

export type SaveValidationResult =
  | { valid: true; data: SaveDataV1 }
  | { valid: false; errors: string[] };

const VALID_DIRECTIONS = new Set<Direction>(['up', 'down', 'left', 'right']);

export function createDefaultExpansionHooks(): ExpansionHooksV1 {
  return {
    part1Cleared: false,
    northernAstralGateInspected: false,
    astralRelicShards: [],
    reservedSanctuaryPlotLevel: 0
  };
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const VALID_STATUSES = new Set(['none', 'burn', 'paralysis']);

function isFiniteRange(val: unknown, min: number, max: number): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.every((x) => typeof x === 'string');
}

function isValidCreatureRecord(raw: unknown): raw is CreatureInstance {
  if (!isObjectRecord(raw)) return false;
  if (typeof raw.uid !== 'string' || raw.uid.length === 0) return false;
  if (typeof raw.speciesId !== 'string' || raw.speciesId.length === 0) return false;
  if (!isFiniteRange(raw.level, 1, 30)) {
    return false;
  }
  if (!isFiniteRange(raw.exp, 0, Number.MAX_SAFE_INTEGER)) {
    return false;
  }
  if (
    !isFiniteRange(raw.maxHp, 1, Number.MAX_SAFE_INTEGER) ||
    !isFiniteRange(raw.hp, 0, raw.maxHp) ||
    !isFiniteRange(raw.maxStamina, 1, Number.MAX_SAFE_INTEGER) ||
    !isFiniteRange(raw.stamina, 0, raw.maxStamina)
  ) {
    return false;
  }
  if (!isFiniteRange(raw.atk, 1, 9999) || !isFiniteRange(raw.def, 1, 9999) || !isFiniteRange(raw.spd, 1, 9999)) {
    return false;
  }
  if (!isStringArray(raw.moveIds) || raw.moveIds.length === 0 || raw.moveIds.length > 4) {
    return false;
  }
  if (raw.heldItemId !== null && typeof raw.heldItemId !== 'string') {
    return false;
  }
  if (!VALID_STATUSES.has(raw.status as string)) {
    return false;
  }
  return true;
}

const VALID_WEATHER_STATES = new Set(['clear', 'breeze', 'light_rain', 'firefly_mist']);
const VALID_MEAL_BUFF_TYPES = new Set(['bond_boost', 'guard_boost', 'exp_boost', 'stamina_regen']);

function isValidCaretakerState(raw: unknown): boolean {
  if (!isObjectRecord(raw)) return false;

  if (!isObjectRecord(raw.creatureBonds)) return false;
  for (const val of Object.values(raw.creatureBonds)) {
    if (!isFiniteRange(val, 0, 100)) return false;
  }
  if (!isStringArray(raw.observedSpecies)) return false;
  if (!isStringArray(raw.discoveredMemories)) return false;

  if (!Array.isArray(raw.gardenPlots) || raw.gardenPlots.length > 16) return false;
  for (const p of raw.gardenPlots) {
    if (!isObjectRecord(p)) return false;
    if (!isFiniteRange(p.plotIndex, 0, 15)) return false;
    if (p.seedId !== null && typeof p.seedId !== 'string') return false;
    if (p.cropId !== null && typeof p.cropId !== 'string') return false;
    if (!isFiniteRange(p.growthPct, 0, 100)) return false;
    if (typeof p.watered !== 'boolean') return false;
  }

  if (!isObjectRecord(raw.harvestBasket)) return false;
  for (const qty of Object.values(raw.harvestBasket)) {
    if (!isFiniteRange(qty, 0, Number.MAX_SAFE_INTEGER)) return false;
  }

  if (raw.returnWaystone !== null) {
    const rw = raw.returnWaystone;
    if (
      !isObjectRecord(rw) ||
      typeof rw.mapId !== 'string' ||
      rw.mapId.length === 0 ||
      !isFiniteRange(rw.x, 0, 1000) ||
      !isFiniteRange(rw.y, 0, 1000) ||
      !VALID_DIRECTIONS.has(rw.facing as Direction)
    ) {
      return false;
    }
  }

  if (raw.activeMealBuff !== null) {
    const mb = raw.activeMealBuff;
    if (
      !isObjectRecord(mb) ||
      typeof mb.buffType !== 'string' ||
      !VALID_MEAL_BUFF_TYPES.has(mb.buffType) ||
      !isFiniteRange(mb.remainingStepsOrBattles, 0, 9999)
    ) {
      return false;
    }
  }

  if (!isFiniteRange(raw.worldTimeMinutes, 0, 1440)) return false;
  if (!VALID_WEATHER_STATES.has(raw.weatherState as string)) return false;

  return true;
}

export function validateSaveDataV1(raw: unknown): SaveValidationResult {
  const errors: string[] = [];
  if (!isObjectRecord(raw)) {
    return { valid: false, errors: ['Save payload must be a JSON object.'] };
  }

  if (raw.schemaVersion !== 1) {
    errors.push('Unsupported or missing schemaVersion (expected 1).');
  }
  if (typeof raw.savedAtIso !== 'string' || raw.savedAtIso.length === 0) {
    errors.push('Missing savedAtIso.');
  }
  if (!isFiniteRange(raw.playTimeSeconds, 0, Number.MAX_SAFE_INTEGER)) {
    errors.push('Invalid playTimeSeconds.');
  }

  if (!isObjectRecord(raw.settings)) {
    errors.push('Missing settings object.');
  } else {
    if (raw.settings.locale !== 'vi' && raw.settings.locale !== 'en') {
      errors.push('Invalid settings.locale.');
    }
    if (
      raw.settings.timingMode !== 'standard' &&
      raw.settings.timingMode !== 'relaxed' &&
      raw.settings.timingMode !== 'chill'
    ) {
      errors.push('Invalid settings.timingMode.');
    }
    if (!isFiniteRange(raw.settings.bgmVolume, 0, 1) || !isFiniteRange(raw.settings.sfxVolume, 0, 1)) {
      errors.push('Invalid settings volume range [0..1].');
    }
  }

  if (!isObjectRecord(raw.player)) {
    errors.push('Missing player object.');
  } else {
    if (typeof raw.player.name !== 'string') {
      errors.push('Invalid player.name.');
    }
    if (!isFiniteRange(raw.player.coins, 0, Number.MAX_SAFE_INTEGER)) {
      errors.push('Invalid player.coins (must be >= 0).');
    }
    if (typeof raw.player.mapId !== 'string' || raw.player.mapId.length === 0) {
      errors.push('Invalid player.mapId.');
    }
    if (!isFiniteRange(raw.player.x, 0, 1000) || !isFiniteRange(raw.player.y, 0, 1000)) {
      errors.push('Invalid player coordinates.');
    }
    if (!VALID_DIRECTIONS.has(raw.player.facing as Direction)) {
      errors.push('Invalid player.facing.');
    }
    const resp = raw.player.lastHavenRespawn;
    if (
      !isObjectRecord(resp) ||
      typeof resp.mapId !== 'string' ||
      resp.mapId.length === 0 ||
      !isFiniteRange(resp.x, 0, 1000) ||
      !isFiniteRange(resp.y, 0, 1000)
    ) {
      errors.push('Invalid player.lastHavenRespawn.');
    }
    if (!isStringArray(raw.player.shrineSeals)) {
      errors.push('Invalid player.shrineSeals.');
    }
  }

  if (!Array.isArray(raw.party) || raw.party.length === 0 || raw.party.length > 4) {
    errors.push('Invalid party array (expected 1..4 creatures).');
  } else if (!raw.party.every((c) => isValidCreatureRecord(c))) {
    errors.push('Invalid creature entry in party.');
  }

  if (!Array.isArray(raw.sanctuaryBox) || !raw.sanctuaryBox.every((c) => isValidCreatureRecord(c))) {
    errors.push('Invalid sanctuaryBox array.');
  }

  if (!isObjectRecord(raw.dex) || !isStringArray(raw.dex.seenIds) || !isStringArray(raw.dex.caughtIds)) {
    errors.push('Invalid dex object.');
  }

  if (!isObjectRecord(raw.inventory)) {
    errors.push('Invalid inventory object.');
  } else {
    for (const [k, v] of Object.entries(raw.inventory)) {
      if (!isFiniteRange(v, 0, Number.MAX_SAFE_INTEGER)) {
        errors.push(`Invalid quantity for inventory item '${k}'.`);
      }
    }
  }

  if (
    !isObjectRecord(raw.worldState) ||
    !isStringArray(raw.worldState.flags) ||
    !isStringArray(raw.worldState.openedMapObjects) ||
    !isStringArray(raw.worldState.defeatedTrainers) ||
    !isStringArray(raw.worldState.activeQuestIds) ||
    !isStringArray(raw.worldState.completedQuestIds)
  ) {
    errors.push('Invalid worldState object.');
  }

  if (
    !isObjectRecord(raw.expansionHooks) ||
    typeof raw.expansionHooks.part1Cleared !== 'boolean' ||
    typeof raw.expansionHooks.northernAstralGateInspected !== 'boolean' ||
    !isStringArray(raw.expansionHooks.astralRelicShards) ||
    !isFiniteRange(raw.expansionHooks.reservedSanctuaryPlotLevel, 0, 99)
  ) {
    errors.push('Invalid expansionHooks object.');
  }

  if (raw.caretakerState !== undefined && !isValidCaretakerState(raw.caretakerState)) {
    errors.push('Invalid caretakerState object.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, data: structuredClone(raw) as unknown as SaveDataV1 };
}

export function serializeSaveDataV1(data: SaveDataV1): string {
  return JSON.stringify(data, null, 2);
}

export function parseAndValidateSaveJson(jsonText: string): SaveValidationResult {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    return validateSaveDataV1(parsed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return { valid: false, errors: [`Malformed JSON: ${msg}`] };
  }
}
