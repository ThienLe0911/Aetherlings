import memoriesData from '../data/memories.config.json';
import type { CaretakerStateV1 } from './types';

export interface MemoryEntryConfig {
  id: string;
  order: number;
  mapId: string;
  titleKey: string;
  bodyKey: string;
  regionKey: string;
}

interface MemoriesConfigFile {
  memories: MemoryEntryConfig[];
}

const DATA = memoriesData as MemoriesConfigFile;

export function listIslandMemories(): readonly MemoryEntryConfig[] {
  return DATA.memories;
}

export function findIslandMemory(memoryId: string): MemoryEntryConfig | null {
  return DATA.memories.find((m) => m.id === memoryId) ?? null;
}

export function discoverMemory(
  state: CaretakerStateV1,
  memoryId: string
): { ok: boolean; newlyDiscovered: boolean } {
  const entry = findIslandMemory(memoryId);
  if (!entry) {
    return { ok: false, newlyDiscovered: false };
  }
  if (state.discoveredMemories.includes(memoryId)) {
    return { ok: true, newlyDiscovered: false };
  }
  state.discoveredMemories.push(memoryId);
  return { ok: true, newlyDiscovered: true };
}

export function getMemoryProgress(state: CaretakerStateV1): { discovered: number; total: number } {
  const total = DATA.memories.length;
  let discovered = 0;
  for (const m of DATA.memories) {
    if (state.discoveredMemories.includes(m.id)) {
      discovered++;
    }
  }
  return { discovered, total };
}
