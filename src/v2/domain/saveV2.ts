import { UPGRADE_SPECS, createDefaultUpgrades } from './bonfireUpgrades';
import { getNextStageId, getStageConfig, STAGES } from './combatSim';
import type { BonfireUpgrades, HeroFormId, StageId, UpgradeKey } from './types';

export const SAVE_V2_KEY = 'aetherlings_v2_save_v1';
export const SAVE_V2_VERSION = 2;

export type LocaleId = 'vi' | 'en';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SaveDataV2 {
  version: number;
  essences: number;
  totalKills: number;
  clearedStages: StageId[];
  unlockedStages: StageId[];
  lastStageId: StageId;
  preferredForm: HeroFormId;
  upgrades: BonfireUpgrades;
  locale: LocaleId;
  soundEnabled: boolean;
  bloomEnabled: boolean;
  victory: boolean;
  updatedAt: string;
}

const VALID_FORMS = new Set<HeroFormId>(['moonlit', 'fox', 'knight']);
const VALID_STAGE_IDS = new Set<StageId>(STAGES.map((s) => s.id));
const UPGRADE_KEYS: readonly UpgradeKey[] = [
  'atkLevel',
  'hpLevel',
  'potionLevel',
  'cdrLevel',
  'formMasteryLevel'
];

export function createDefaultSaveV2(): SaveDataV2 {
  return {
    version: SAVE_V2_VERSION,
    essences: 0,
    totalKills: 0,
    clearedStages: [],
    unlockedStages: ['1-1'],
    lastStageId: '1-1',
    preferredForm: 'moonlit',
    upgrades: createDefaultUpgrades(),
    locale: 'vi',
    soundEnabled: true,
    bloomEnabled: true,
    victory: false,
    updatedAt: new Date().toISOString()
  };
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= 0;
}

export function validateSaveV2(raw: unknown): raw is SaveDataV2 {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Record<string, unknown>;
  if (s.version !== SAVE_V2_VERSION) return false;
  if (!isNonNegativeInt(s.essences)) return false;
  if (!isNonNegativeInt(s.totalKills)) return false;
  if (!Array.isArray(s.clearedStages) || !s.clearedStages.every((id) => VALID_STAGE_IDS.has(id as StageId))) {
    return false;
  }
  if (
    !Array.isArray(s.unlockedStages) ||
    s.unlockedStages.length === 0 ||
    !s.unlockedStages.every((id) => VALID_STAGE_IDS.has(id as StageId))
  ) {
    return false;
  }
  if (!VALID_STAGE_IDS.has(s.lastStageId as StageId)) return false;
  if (!VALID_FORMS.has(s.preferredForm as HeroFormId)) return false;
  if (s.locale !== 'vi' && s.locale !== 'en') return false;
  if (typeof s.soundEnabled !== 'boolean' || typeof s.bloomEnabled !== 'boolean' || typeof s.victory !== 'boolean') {
    return false;
  }
  if (typeof s.updatedAt !== 'string' || s.updatedAt.trim().length === 0) return false;
  if (!s.upgrades || typeof s.upgrades !== 'object') return false;
  const up = s.upgrades as Record<string, unknown>;
  for (const key of UPGRADE_KEYS) {
    const val = up[key];
    if (!isNonNegativeInt(val) || val > UPGRADE_SPECS[key].maxLevel) return false;
  }
  return true;
}

function sanitizeSaveV2(save: SaveDataV2): SaveDataV2 {
  return {
    version: SAVE_V2_VERSION,
    essences: save.essences,
    totalKills: save.totalKills,
    clearedStages: Array.from(new Set<StageId>(save.clearedStages)),
    unlockedStages: Array.from(new Set<StageId>(['1-1', ...save.unlockedStages])),
    lastStageId: save.lastStageId,
    preferredForm: save.preferredForm,
    upgrades: {
      atkLevel: save.upgrades.atkLevel,
      hpLevel: save.upgrades.hpLevel,
      potionLevel: save.upgrades.potionLevel,
      cdrLevel: save.upgrades.cdrLevel,
      formMasteryLevel: save.upgrades.formMasteryLevel
    },
    locale: save.locale,
    soundEnabled: save.soundEnabled,
    bloomEnabled: save.bloomEnabled,
    victory: save.victory,
    updatedAt: save.updatedAt
  };
}

export function loadSaveV2FromStorage(storage?: StorageLike): { save: SaveDataV2; exists: boolean } {
  if (!storage) return { save: createDefaultSaveV2(), exists: false };
  try {
    const raw = storage.getItem(SAVE_V2_KEY);
    if (!raw) return { save: createDefaultSaveV2(), exists: false };
    const parsed = JSON.parse(raw) as unknown;
    if (!validateSaveV2(parsed)) {
      return { save: createDefaultSaveV2(), exists: false };
    }
    return { save: sanitizeSaveV2(parsed), exists: true };
  } catch {
    return { save: createDefaultSaveV2(), exists: false };
  }
}

export function persistSaveV2ToStorage(save: SaveDataV2, storage?: StorageLike): boolean {
  if (!storage) return false;
  try {
    const payload: SaveDataV2 = {
      ...sanitizeSaveV2(save),
      updatedAt: new Date().toISOString()
    };
    storage.setItem(SAVE_V2_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function exportSaveV2Json(save: SaveDataV2): string {
  return JSON.stringify(sanitizeSaveV2(save), null, 2);
}

export function importSaveV2Json(json: string): { ok: true; save: SaveDataV2 } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(json) as unknown;
    if (!validateSaveV2(parsed)) {
      return { ok: false, error: 'invalid_schema' };
    }
    return { ok: true, save: sanitizeSaveV2(parsed) };
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
}

export function isStageUnlocked(save: SaveDataV2, stageId: StageId): boolean {
  return save.unlockedStages.includes(stageId);
}

export function applyStageClearToSave(
  save: SaveDataV2,
  stageId: StageId,
  essencesEarned: number,
  kills: number
): SaveDataV2 {
  const clearedSet = new Set<StageId>(save.clearedStages);
  clearedSet.add(stageId);

  const unlockedSet = new Set<StageId>(save.unlockedStages);
  unlockedSet.add(stageId);
  const nextId = getNextStageId(stageId);
  if (nextId) unlockedSet.add(nextId);

  const candidateLast = nextId ?? stageId;
  const currentLastOrder = getStageConfig(save.lastStageId).order;
  const candidateOrder = getStageConfig(candidateLast).order;
  const updatedLastStageId = candidateOrder >= currentLastOrder ? candidateLast : save.lastStageId;

  return {
    ...save,
    essences: save.essences + Math.max(0, Math.round(essencesEarned)),
    totalKills: save.totalKills + Math.max(0, Math.round(kills)),
    clearedStages: Array.from(clearedSet),
    unlockedStages: Array.from(unlockedSet),
    lastStageId: updatedLastStageId,
    victory: save.victory || stageId === '4-3',
    updatedAt: new Date().toISOString()
  };
}
