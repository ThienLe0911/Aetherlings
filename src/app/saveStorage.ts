import {
  parseAndValidateSaveJson,
  serializeSaveDataV1,
  validateSaveDataV1,
  type SaveDataV1,
  type SaveSlotId
} from '../domain/saveSystem';

export interface SaveStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemorySaveStorage implements SaveStorageAdapter {
  private readonly store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }
}

export function createBrowserSaveStorage(): SaveStorageAdapter {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return {
      getItem: (k) => window.localStorage.getItem(k),
      setItem: (k, v) => window.localStorage.setItem(k, v),
      removeItem: (k) => window.localStorage.removeItem(k)
    };
  }
  return new MemorySaveStorage();
}

export interface SaveSlotSummary {
  slotId: SaveSlotId;
  exists: boolean;
  savedAtIso: string | null;
  mapId: string | null;
  coins: number;
  partyCount: number;
  leadLevel: number | null;
}

const STORAGE_PREFIX = 'aetherlings.v1.save.';
export const ALL_SAVE_SLOTS: readonly SaveSlotId[] = ['auto', 'slot_1', 'slot_2', 'slot_3'];

export class SaveStorageService {
  constructor(private readonly adapter: SaveStorageAdapter = createBrowserSaveStorage()) {}

  private keyFor(slotId: SaveSlotId): string {
    return `${STORAGE_PREFIX}${slotId}`;
  }

  saveToSlot(slotId: SaveSlotId, snapshot: SaveDataV1): boolean {
    const check = validateSaveDataV1(snapshot);
    if (!check.valid) return false;
    try {
      this.adapter.setItem(this.keyFor(slotId), serializeSaveDataV1(check.data));
      return true;
    } catch {
      return false;
    }
  }

  loadFromSlot(slotId: SaveSlotId): SaveDataV1 | null {
    const raw = this.adapter.getItem(this.keyFor(slotId));
    if (!raw) return null;
    const parsed = parseAndValidateSaveJson(raw);
    return parsed.valid ? parsed.data : null;
  }

  deleteSlot(slotId: SaveSlotId): void {
    this.adapter.removeItem(this.keyFor(slotId));
  }

  listSlots(): SaveSlotSummary[] {
    return ALL_SAVE_SLOTS.map((slotId) => {
      const data = this.loadFromSlot(slotId);
      if (!data) {
        return {
          slotId,
          exists: false,
          savedAtIso: null,
          mapId: null,
          coins: 0,
          partyCount: 0,
          leadLevel: null
        };
      }
      return {
        slotId,
        exists: true,
        savedAtIso: data.savedAtIso,
        mapId: data.player.mapId,
        coins: data.player.coins,
        partyCount: data.party.length,
        leadLevel: data.party[0]?.level ?? null
      };
    });
  }

  hasAnySave(): boolean {
    return ALL_SAVE_SLOTS.some((id) => this.loadFromSlot(id) !== null);
  }

  getLatestAvailableSlot(): SaveSlotId | null {
    let best: { id: SaveSlotId; ts: number } | null = null;
    for (const id of ALL_SAVE_SLOTS) {
      const data = this.loadFromSlot(id);
      if (!data) continue;
      const ts = Date.parse(data.savedAtIso) || 0;
      if (!best || ts >= best.ts) {
        best = { id, ts };
      }
    }
    return best?.id ?? null;
  }

  exportSlotJson(slotId: SaveSlotId): string | null {
    const data = this.loadFromSlot(slotId);
    return data ? serializeSaveDataV1(data) : null;
  }
}
