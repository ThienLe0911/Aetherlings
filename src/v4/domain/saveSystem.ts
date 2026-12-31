/**
 * Pure TypeScript Campaign Save/Load & Progression Domain for Aetherlings Part 1.
 * Zero DOM / Three.js imports so it stays 100% unit-testable.
 */

import type {
  V7AbilityId,
  V7HeroBonuses,
  V7RegionId,
  V7RelicId,
  V7SaveData,
  V7UpgradeStat,
  V7Upgrades,
  V8QuestId
} from './explorationTypes';

export const V7_SAVE_KEY = 'aetherlings_v7_save_v2';
export const V7_SAVE_SCHEMA = 2 as const;
export const V7_TOTAL_SHARDS = 12;
export const V7_TOTAL_LORE = 15;
export const V7_TOTAL_BOSSES = 3;
export const V7_TOTAL_ABILITIES = 5;
export const V7_MAX_EQUIPPED_RELICS = 2;
export const V7_UPGRADE_COSTS = [30, 60, 100, 150] as const;

export interface V7RegionMeta {
  id: V7RegionId;
  order: number;
  name: string;
  subtitle: string;
  defaultUnlocked: boolean;
}

export const V7_REGION_META: readonly V7RegionMeta[] = [
  {
    id: 'ancient_canopy',
    order: 1,
    name: 'Thung Lũng Cổ Thụ',
    subtitle: 'Rừng cổ ánh trăng • 3 Ấn • 3 Mảnh Hồn',
    defaultUnlocked: true
  },
  {
    id: 'fungal_caverns',
    order: 2,
    name: 'Hang Nấm Phát Quang',
    subtitle: 'Hầm sâu phát quang • Boss: Hộ Vệ Rễ Gai • Lướt Bóng',
    defaultUnlocked: false
  },
  {
    id: 'misty_marsh',
    order: 3,
    name: 'Đầm Lầy Sương Độc',
    subtitle: 'Sương độc & bệ sụp • Boss: Ảnh Sói Nguyên Thủy • Dậm Địa',
    defaultUnlocked: false
  },
  {
    id: 'skyroot_spire',
    order: 4,
    name: 'Tháp Rễ Chọc Trời',
    subtitle: 'Leo dọc tầng mây sao • Điện Sao Trời: Quang Cầu Bùng Nổ',
    defaultUnlocked: false
  },
  {
    id: 'elderwood_sanctum',
    order: 5,
    name: 'Thánh Địa Cội Nguồn',
    subtitle: 'Hầm cổ tự • Boss Cuối 3 Pha: Thực Thể Bóng Đêm • Cổng Biển Sương',
    defaultUnlocked: false
  }
] as const;

export const V7_ABILITY_META: Record<V7AbilityId, { label: string; desc: string }> = {
  double_jump: { label: 'Nhảy Kép', desc: 'Bật nhảy thêm một lần trên không' },
  wall_jump: { label: 'Bám Cây', desc: 'Trượt & bật ngược khỏi thân cây rêu' },
  shadow_dash: { label: 'Lướt Bóng Xuyên Gai', desc: 'Lướt bất tử, xuyên & gây sát thương bóng tối' },
  spirit_slam: { label: 'Dậm Địa Phá Đá', desc: 'Nhấn ↓ + J trên không đập sóng xung kích 4.8m' },
  star_flare: { label: 'Quang Cầu Bùng Nổ', desc: 'Nhấn [R] (35 Linh Lực) nổ ánh sao 6m' }
};

export const V7_RELIC_META: Record<V7RelicId, { label: string; desc: string }> = {
  relic_vampire_petal: { label: 'Cánh Hoa Hút Hồn', desc: 'Hồi +10 HP mỗi khi hạ gục kẻ địch' },
  relic_shadow_burst: { label: 'Ấn Ảnh Nổ', desc: 'Lướt Bóng gây thêm +14 sát thương xuyên' },
  relic_long_blade: { label: 'Lưỡi Nguyệt Dài', desc: 'Tăng +24% tầm đánh cận chiến' },
  relic_iron_bark: { label: 'Vỏ Cổ Thụ', desc: 'Giảm 25% sát thương nhận vào khi HP < 40%' }
};

export const V7_UPGRADE_META: Record<
  V7UpgradeStat,
  { label: string; desc: string; maxLevel: number }
> = {
  hp: { label: 'Sinh Lực', desc: '+18 HP tối đa mỗi cấp', maxLevel: 4 },
  atk: { label: 'Công Kích', desc: '+5 sát thương mỗi cấp', maxLevel: 4 },
  wisp: { label: 'Linh Hỏa', desc: '-12% hồi chiêu Wisp mỗi cấp', maxLevel: 4 },
  dash: { label: 'Lướt Nhanh', desc: '-10% hồi chiêu Lướt mỗi cấp', maxLevel: 4 }
};

export interface V8QuestMeta {
  id: V8QuestId;
  title: string;
  desc: string;
  target: number;
  rewardEssence: number;
}

export const V8_QUEST_META: readonly V8QuestMeta[] = [
  {
    id: 'quest_shards_3',
    title: 'Ánh Sáng Thất Lạc',
    desc: 'Thu thập đủ 3 Mảnh Linh Hồn rải rác trong rừng cổ',
    target: 3,
    rewardEssence: 75
  },
  {
    id: 'quest_slayer_8',
    title: 'Thanh Tẩy Rừng Đêm',
    desc: 'Đánh bại 8 quái vật bóng đêm bằng kiếm pháp hoặc phản đòn',
    target: 8,
    rewardEssence: 90
  },
  {
    id: 'quest_stagger_boss',
    title: 'Búa Thần Hộ Vệ',
    desc: 'Phá vỡ giáp (làm choáng) 1 Boss cổ đại ít nhất 1 lần',
    target: 1,
    rewardEssence: 120
  }
] as const;

const VALID_QUESTS = new Set<string>(V8_QUEST_META.map((q) => q.id));

export function getComboRank(comboCount: number): {
  rank: '' | 'D' | 'C' | 'B' | 'A' | 'S';
  essenceBonusMult: number;
} {
  const c = Math.max(0, Math.floor(comboCount));
  if (c >= 20) return { rank: 'S', essenceBonusMult: 1.5 };
  if (c >= 14) return { rank: 'A', essenceBonusMult: 1.35 };
  if (c >= 9) return { rank: 'B', essenceBonusMult: 1.25 };
  if (c >= 5) return { rank: 'C', essenceBonusMult: 1.15 };
  if (c >= 2) return { rank: 'D', essenceBonusMult: 1.05 };
  return { rank: '', essenceBonusMult: 1.0 };
}

export function getQuestProgress(
  save: Pick<V7SaveData, 'collectedShards' | 'totalKills' | 'bossStaggers' | 'completedQuests'>,
  questId: V8QuestId
): { current: number; target: number; ready: boolean; claimed: boolean } {
  const meta = V8_QUEST_META.find((q) => q.id === questId)!;
  const claimed = (save.completedQuests ?? []).includes(questId);
  let raw = 0;
  if (questId === 'quest_shards_3') raw = save.collectedShards.length;
  else if (questId === 'quest_slayer_8') raw = save.totalKills ?? 0;
  else if (questId === 'quest_stagger_boss') raw = save.bossStaggers ?? 0;
  const current = Math.min(meta.target, Math.max(0, raw));
  return { current, target: meta.target, ready: !claimed && current >= meta.target, claimed };
}

export function claimQuestReward(
  save: V7SaveData,
  questId: V8QuestId,
  now = Date.now()
): { ok: boolean; save: V7SaveData; reward: number } {
  const meta = V8_QUEST_META.find((q) => q.id === questId);
  if (!meta) return { ok: false, save, reward: 0 };
  const prog = getQuestProgress(save, questId);
  if (!prog.ready || prog.claimed) return { ok: false, save, reward: 0 };
  const completedQuests = [...(save.completedQuests ?? []), questId];
  return {
    ok: true,
    reward: meta.rewardEssence,
    save: {
      ...save,
      essence: save.essence + meta.rewardEssence,
      completedQuests,
      updatedAt: now
    }
  };
}

const VALID_REGIONS = new Set<string>(V7_REGION_META.map((r) => r.id));
const VALID_ABILITIES = new Set<string>([
  'double_jump',
  'wall_jump',
  'shadow_dash',
  'spirit_slam',
  'star_flare'
]);
const VALID_RELICS = new Set<string>([
  'relic_vampire_petal',
  'relic_shadow_burst',
  'relic_long_blade',
  'relic_iron_bark'
]);

function cleanStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && item.trim().length > 0 && item.length < 120) {
      out.add(item);
    }
  }
  return [...out];
}

function clampInt(raw: unknown, min: number, max: number, fallback = min): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(raw)));
}

export function createDefaultSave(now = Date.now()): V7SaveData {
  return {
    schemaVersion: V7_SAVE_SCHEMA,
    regionId: 'ancient_canopy',
    activeShrineId: 'sanctuary_brook',
    heroForm: 'moonlit',
    essence: 0,
    playTimeSec: 0,
    unlockedRegions: ['ancient_canopy'],
    discoveredShrines: ['sanctuary_brook'],
    collectedShards: [],
    collectedSeals: [],
    discoveredLore: [],
    brokenWalls: [],
    defeatedBosses: [],
    unlockedAbilities: ['double_jump', 'wall_jump'],
    collectedRelics: [],
    equippedRelics: [],
    upgrades: { hp: 0, atk: 0, wisp: 0, dash: 0 },
    gateOpened: false,
    mysteryRevealed: false,
    part1Completed: false,
    openedChests: [],
    brokenSecretWalls: [],
    clearedArenas: [],
    completedQuests: [],
    totalKills: 0,
    bossStaggers: 0,
    updatedAt: now
  };
}

export function serializeSave(save: V7SaveData): string {
  return JSON.stringify(save);
}

export function deserializeSave(raw: string | null | undefined, now = Date.now()): V7SaveData {
  if (!raw || typeof raw !== 'string') return createDefaultSave(now);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return createDefaultSave(now);
  }
  if (!parsed || typeof parsed !== 'object') return createDefaultSave(now);
  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== V7_SAVE_SCHEMA) return createDefaultSave(now);

  const regionId: V7RegionId =
    typeof obj.regionId === 'string' && VALID_REGIONS.has(obj.regionId)
      ? (obj.regionId as V7RegionId)
      : 'ancient_canopy';

  const heroForm = obj.heroForm === 'knight' ? 'knight' : 'moonlit';
  const rawUp = (obj.upgrades && typeof obj.upgrades === 'object' ? obj.upgrades : {}) as Record<
    string,
    unknown
  >;
  const upgrades: V7Upgrades = {
    hp: clampInt(rawUp.hp, 0, V7_UPGRADE_COSTS.length, 0),
    atk: clampInt(rawUp.atk, 0, V7_UPGRADE_COSTS.length, 0),
    wisp: clampInt(rawUp.wisp, 0, V7_UPGRADE_COSTS.length, 0),
    dash: clampInt(rawUp.dash, 0, V7_UPGRADE_COSTS.length, 0)
  };

  const unlockedRegions = cleanStringList(obj.unlockedRegions).filter((id): id is V7RegionId =>
    VALID_REGIONS.has(id)
  );
  if (!unlockedRegions.includes('ancient_canopy')) unlockedRegions.unshift('ancient_canopy');

  const unlockedAbilities = cleanStringList(obj.unlockedAbilities).filter(
    (id): id is V7AbilityId => VALID_ABILITIES.has(id)
  );
  if (!unlockedAbilities.includes('double_jump')) unlockedAbilities.unshift('double_jump');
  if (!unlockedAbilities.includes('wall_jump')) unlockedAbilities.push('wall_jump');

  const discoveredShrines = cleanStringList(obj.discoveredShrines);
  if (!discoveredShrines.includes('sanctuary_brook')) discoveredShrines.unshift('sanctuary_brook');

  const collectedRelics = cleanStringList(obj.collectedRelics).filter((id): id is V7RelicId =>
    VALID_RELICS.has(id)
  );
  const equippedRelics = cleanStringList(obj.equippedRelics)
    .filter((id): id is V7RelicId => VALID_RELICS.has(id) && collectedRelics.includes(id as V7RelicId))
    .slice(0, V7_MAX_EQUIPPED_RELICS);

  return {
    schemaVersion: V7_SAVE_SCHEMA,
    regionId,
    activeShrineId:
      typeof obj.activeShrineId === 'string' && obj.activeShrineId.length > 0
        ? obj.activeShrineId
        : 'sanctuary_brook',
    heroForm,
    essence: clampInt(obj.essence, 0, 999999, 0),
    playTimeSec:
      typeof obj.playTimeSec === 'number' && Number.isFinite(obj.playTimeSec) && obj.playTimeSec >= 0
        ? Math.min(360000, obj.playTimeSec)
        : 0,
    unlockedRegions,
    discoveredShrines,
    collectedShards: cleanStringList(obj.collectedShards),
    collectedSeals: cleanStringList(obj.collectedSeals),
    discoveredLore: cleanStringList(obj.discoveredLore),
    brokenWalls: cleanStringList(obj.brokenWalls),
    defeatedBosses: cleanStringList(obj.defeatedBosses),
    unlockedAbilities,
    collectedRelics,
    equippedRelics,
    upgrades,
    gateOpened: obj.gateOpened === true,
    mysteryRevealed: obj.mysteryRevealed === true,
    part1Completed: obj.part1Completed === true,
    openedChests: cleanStringList(obj.openedChests),
    brokenSecretWalls: cleanStringList(obj.brokenSecretWalls),
    clearedArenas: cleanStringList(obj.clearedArenas),
    completedQuests: cleanStringList(obj.completedQuests).filter((id): id is V8QuestId =>
      VALID_QUESTS.has(id)
    ),
    totalKills: clampInt(obj.totalKills, 0, 999999, 0),
    bossStaggers: clampInt(obj.bossStaggers, 0, 99999, 0),
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : now
  };
}

export function computeHeroBonuses(save: Pick<V7SaveData, 'upgrades' | 'collectedShards'>): V7HeroBonuses {
  const shardSets = Math.floor(save.collectedShards.length / 3);
  return {
    bonusMaxHp: save.upgrades.hp * 18 + shardSets * 20,
    bonusAtk: save.upgrades.atk * 5 + shardSets * 4,
    wispCdMult: Math.max(0.45, 1 - save.upgrades.wisp * 0.12),
    dashCdMult: Math.max(0.55, 1 - save.upgrades.dash * 0.1)
  };
}

export function getNextUpgradeCost(save: V7SaveData, stat: V7UpgradeStat): number | null {
  const lv = save.upgrades[stat];
  if (lv >= V7_UPGRADE_COSTS.length) return null;
  return V7_UPGRADE_COSTS[lv];
}

export function purchaseUpgrade(
  save: V7SaveData,
  stat: V7UpgradeStat,
  now = Date.now()
): { ok: boolean; save: V7SaveData; cost: number } {
  const cost = getNextUpgradeCost(save, stat);
  if (cost === null || save.essence < cost) {
    return { ok: false, save, cost: cost ?? 0 };
  }
  const next: V7SaveData = {
    ...save,
    essence: save.essence - cost,
    upgrades: {
      ...save.upgrades,
      [stat]: save.upgrades[stat] + 1
    },
    updatedAt: now
  };
  return { ok: true, save: next, cost };
}

export function toggleEquipRelic(
  save: V7SaveData,
  relicId: V7RelicId,
  now = Date.now()
): { ok: boolean; save: V7SaveData; equipped: boolean } {
  if (!save.collectedRelics.includes(relicId)) {
    return { ok: false, save, equipped: false };
  }
  const already = save.equippedRelics.includes(relicId);
  if (already) {
    return {
      ok: true,
      equipped: false,
      save: {
        ...save,
        equippedRelics: save.equippedRelics.filter((r) => r !== relicId),
        updatedAt: now
      }
    };
  }
  if (save.equippedRelics.length >= V7_MAX_EQUIPPED_RELICS) {
    return { ok: false, save, equipped: false };
  }
  return {
    ok: true,
    equipped: true,
    save: {
      ...save,
      equippedRelics: [...save.equippedRelics, relicId],
      updatedAt: now
    }
  };
}

export function computeCompletionPercent(save: V7SaveData): number {
  const totalSlots =
    V7_REGION_META.length + V7_TOTAL_SHARDS + V7_TOTAL_LORE + V7_TOTAL_BOSSES + V7_TOTAL_ABILITIES;
  const done =
    Math.min(V7_REGION_META.length, save.unlockedRegions.length) +
    Math.min(V7_TOTAL_SHARDS, save.collectedShards.length) +
    Math.min(V7_TOTAL_LORE, save.discoveredLore.length) +
    Math.min(V7_TOTAL_BOSSES, save.defeatedBosses.length) +
    Math.min(V7_TOTAL_ABILITIES, save.unlockedAbilities.length);
  return Math.max(0, Math.min(100, Math.round((done / totalSlots) * 100)));
}

export function formatPlayTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function loadSaveFromStorage(): V7SaveData {
  try {
    if (typeof localStorage === 'undefined') return createDefaultSave();
    return deserializeSave(localStorage.getItem(V7_SAVE_KEY));
  } catch {
    return createDefaultSave();
  }
}

export function saveToStorage(save: V7SaveData): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(V7_SAVE_KEY, serializeSave(save));
    return true;
  } catch {
    return false;
  }
}

export function clearSaveStorage(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(V7_SAVE_KEY);
  } catch {
    // ignore storage errors
  }
}
