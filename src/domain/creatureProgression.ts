import type {
  CreatureInstance,
  CreatureSpeciesConfig,
  ItemConfig,
  MoveConfig
} from './types';

export const MAX_PARTY_SIZE = 4;
export const MAX_CREATURE_LEVEL = 30;
export const MAX_MOVES_PER_CREATURE = 4;

let nextUidCounter = 1;

export function calcMaxHp(baseHp: number, level: number): number {
  return Math.floor((2 * baseHp * level) / 45) + level + 14;
}

export function calcStat(baseStat: number, level: number): number {
  return Math.floor((2 * baseStat * level) / 50) + 7;
}

export function calcMaxStamina(level: number): number {
  return 24 + level;
}

export function expForLevel(level: number): number {
  if (level <= 1) return 0;
  return 18 * (level - 1) * (level - 1);
}

export function createCreatureInstance(
  spec: CreatureSpeciesConfig,
  allMoves: readonly MoveConfig[],
  level: number,
  uid?: string
): CreatureInstance {
  const clampedLevel = Math.max(1, Math.min(MAX_CREATURE_LEVEL, Math.floor(level)));
  const maxHp = calcMaxHp(spec.baseStats.hp, clampedLevel);
  const maxStamina = calcMaxStamina(clampedLevel);
  const validMoveIds = new Set(allMoves.map((m) => m.id));
  const unlocked = spec.learnset
    .filter((entry) => entry.level <= clampedLevel && validMoveIds.has(entry.moveId))
    .sort((a, b) => a.level - b.level)
    .map((entry) => entry.moveId);

  const uniqueMoves: string[] = [];
  for (const mId of unlocked) {
    if (!uniqueMoves.includes(mId)) {
      uniqueMoves.push(mId);
    }
  }

  return {
    uid: uid ?? `crit_${spec.id}_${nextUidCounter++}`,
    speciesId: spec.id,
    level: clampedLevel,
    exp: expForLevel(clampedLevel),
    hp: maxHp,
    maxHp,
    stamina: maxStamina,
    maxStamina,
    atk: calcStat(spec.baseStats.atk, clampedLevel),
    def: calcStat(spec.baseStats.def, clampedLevel),
    spd: calcStat(spec.baseStats.spd, clampedLevel),
    moveIds: uniqueMoves.slice(-MAX_MOVES_PER_CREATURE),
    heldItemId: null,
    status: 'none'
  };
}

export interface ExpProgressionResult {
  expAwarded: number;
  leveledUpTo: number;
  learnedMoveIds: string[];
  evolvedFrom: string | null;
  evolvedTo: string | null;
}

function learnMovesUpToLevel(
  creature: CreatureInstance,
  spec: CreatureSpeciesConfig,
  validMoveIds: Set<string>,
  learnedMoveIds: string[]
): void {
  const unlocked = spec.learnset
    .filter((e) => e.level <= creature.level && validMoveIds.has(e.moveId))
    .sort((a, b) => a.level - b.level);

  for (const entry of unlocked) {
    if (!creature.moveIds.includes(entry.moveId)) {
      if (creature.moveIds.length < MAX_MOVES_PER_CREATURE) {
        creature.moveIds.push(entry.moveId);
      } else {
        creature.moveIds.shift();
        creature.moveIds.push(entry.moveId);
      }
      learnedMoveIds.push(entry.moveId);
    }
  }
}

function recalculateStatsForSpec(creature: CreatureInstance, spec: CreatureSpeciesConfig): void {
  const prevMaxHp = creature.maxHp;
  const prevMaxStamina = creature.maxStamina;
  const newMaxHp = calcMaxHp(spec.baseStats.hp, creature.level);
  const newMaxStamina = calcMaxStamina(creature.level);

  creature.maxHp = newMaxHp;
  creature.maxStamina = newMaxStamina;
  if (creature.hp > 0) {
    creature.hp = Math.min(newMaxHp, creature.hp + Math.max(0, newMaxHp - prevMaxHp));
  }
  creature.stamina = Math.min(newMaxStamina, creature.stamina + Math.max(0, newMaxStamina - prevMaxStamina));
  creature.atk = calcStat(spec.baseStats.atk, creature.level);
  creature.def = calcStat(spec.baseStats.def, creature.level);
  creature.spd = calcStat(spec.baseStats.spd, creature.level);
}

export function awardExpAndProcessEvolution(
  creature: CreatureInstance,
  rawExp: number,
  speciesCatalog: readonly CreatureSpeciesConfig[],
  movesCatalog: readonly MoveConfig[],
  itemsCatalog: readonly ItemConfig[]
): ExpProgressionResult {
  let expMult = 1.0;
  if (creature.heldItemId) {
    const heldSpec = itemsCatalog.find((i) => i.id === creature.heldItemId);
    if (heldSpec?.effect.type === 'exp_boost' && heldSpec.effect.multiplier) {
      expMult = heldSpec.effect.multiplier;
    }
  }

  const expAwarded = Math.max(0, Math.round(rawExp * expMult));
  const baselineExp = expForLevel(creature.level);
  if (creature.exp < baselineExp) {
    creature.exp = baselineExp;
  }
  creature.exp += expAwarded;

  const validMoveIds = new Set(movesCatalog.map((m) => m.id));
  const learnedMoveIds: string[] = [];
  let evolvedFrom: string | null = null;
  let evolvedTo: string | null = null;

  const initialSpec = speciesCatalog.find((s) => s.id === creature.speciesId);
  if (!initialSpec) {
    return {
      expAwarded,
      leveledUpTo: creature.level,
      learnedMoveIds,
      evolvedFrom,
      evolvedTo
    };
  }

  let currentSpec: CreatureSpeciesConfig = initialSpec;
  while (
    creature.level < MAX_CREATURE_LEVEL &&
    creature.exp >= expForLevel(creature.level + 1)
  ) {
    creature.level += 1;
    recalculateStatsForSpec(creature, currentSpec);
    learnMovesUpToLevel(creature, currentSpec, validMoveIds, learnedMoveIds);

    const evo = currentSpec.evolution;
    if (evo && !evo.requiredItemId && creature.level >= evo.minLevel) {
      const targetSpec = speciesCatalog.find((s) => s.id === evo.targetId);
      if (targetSpec) {
        if (!evolvedFrom) {
          evolvedFrom = currentSpec.id;
        }
        evolvedTo = targetSpec.id;
        creature.speciesId = targetSpec.id;
        currentSpec = targetSpec;
        recalculateStatsForSpec(creature, currentSpec);
        learnMovesUpToLevel(creature, currentSpec, validMoveIds, learnedMoveIds);
      }
    }
  }

  return {
    expAwarded,
    leveledUpTo: creature.level,
    learnedMoveIds,
    evolvedFrom,
    evolvedTo
  };
}

export interface DexEntryState {
  seen: boolean;
  caught: boolean;
}

export class RosterManager {
  readonly party: CreatureInstance[] = [];
  readonly box: CreatureInstance[] = [];
  private readonly dex = new Map<string, DexEntryState>();

  constructor(
    readonly speciesCatalog: readonly CreatureSpeciesConfig[],
    readonly movesCatalog: readonly MoveConfig[],
    starterSpeciesId = 'pyrokit',
    starterLevel = 5
  ) {
    for (const s of speciesCatalog) {
      this.dex.set(s.id, { seen: false, caught: false });
    }
    const starterSpec = speciesCatalog.find((s) => s.id === starterSpeciesId) ?? speciesCatalog[0];
    if (starterSpec) {
      const starter = createCreatureInstance(starterSpec, movesCatalog, starterLevel);
      this.party.push(starter);
      this.markCaught(starterSpec.id);
    }
  }

  createWild(speciesId: string, level: number): CreatureInstance {
    const spec = this.speciesCatalog.find((s) => s.id === speciesId);
    if (!spec) {
      throw new Error(`Unknown creature species '${speciesId}'.`);
    }
    this.markSeen(speciesId);
    return createCreatureInstance(spec, this.movesCatalog, level);
  }

  markSeen(speciesId: string): void {
    const cur = this.dex.get(speciesId) ?? { seen: false, caught: false };
    this.dex.set(speciesId, { seen: true, caught: cur.caught });
  }

  markCaught(speciesId: string): void {
    this.dex.set(speciesId, { seen: true, caught: true });
  }

  replaceStarterDex(previousStarterId: string, chosenStarterId: string): void {
    const ownedElsewhere =
      this.party.some((m) => m.speciesId === previousStarterId) ||
      this.box.some((m) => m.speciesId === previousStarterId);
    if (!ownedElsewhere && previousStarterId !== chosenStarterId) {
      this.dex.set(previousStarterId, { seen: false, caught: false });
    }
    this.markCaught(chosenStarterId);
  }

  getDexEntry(speciesId: string): DexEntryState {
    return this.dex.get(speciesId) ?? { seen: false, caught: false };
  }

  getDexCounts(): { seen: number; caught: number; total: number } {
    let seen = 0;
    let caught = 0;
    for (const entry of this.dex.values()) {
      if (entry.seen) seen += 1;
      if (entry.caught) caught += 1;
    }
    return {
      seen,
      caught,
      total: this.speciesCatalog.length
    };
  }

  exportDexIds(): { seenIds: string[]; caughtIds: string[] } {
    const seenIds: string[] = [];
    const caughtIds: string[] = [];
    for (const [id, state] of this.dex.entries()) {
      if (state.seen) seenIds.push(id);
      if (state.caught) caughtIds.push(id);
    }
    return { seenIds, caughtIds };
  }

  restoreSnapshotState(
    party: readonly CreatureInstance[],
    box: readonly CreatureInstance[],
    seenIds: readonly string[],
    caughtIds: readonly string[]
  ): void {
    this.party.splice(0, this.party.length, ...structuredClone(party));
    this.box.splice(0, this.box.length, ...structuredClone(box));
    for (const s of this.speciesCatalog) {
      this.dex.set(s.id, { seen: false, caught: false });
    }
    for (const id of seenIds) {
      this.markSeen(id);
    }
    for (const id of caughtIds) {
      this.markCaught(id);
    }
  }

  addCapturedCreature(creature: CreatureInstance): 'party' | 'box' {
    this.markCaught(creature.speciesId);
    if (this.party.length < MAX_PARTY_SIZE) {
      this.party.push(creature);
      return 'party';
    }
    this.box.push(creature);
    return 'box';
  }

  swapPartySlots(a: number, b: number): boolean {
    if (a < 0 || a >= this.party.length || b < 0 || b >= this.party.length || a === b) {
      return false;
    }
    const tmp = this.party[a];
    this.party[a] = this.party[b];
    this.party[b] = tmp;
    return true;
  }

  movePartyToBox(partyIndex: number): boolean {
    if (this.party.length <= 1 || partyIndex < 0 || partyIndex >= this.party.length) {
      return false;
    }
    const [removed] = this.party.splice(partyIndex, 1);
    this.box.push(removed);
    return true;
  }

  moveBoxToParty(boxIndex: number): boolean {
    if (this.party.length >= MAX_PARTY_SIZE || boxIndex < 0 || boxIndex >= this.box.length) {
      return false;
    }
    const [removed] = this.box.splice(boxIndex, 1);
    this.party.push(removed);
    return true;
  }

  equipHeldItem(
    partyIndex: number,
    itemId: string | null,
    inventory: Record<string, number>,
    itemsCatalog?: readonly ItemConfig[]
  ): boolean {
    const member = this.party[partyIndex];
    if (!member) return false;

    if (itemId !== null) {
      const count = inventory[itemId] ?? 0;
      if (count <= 0) return false;
      if (itemsCatalog) {
        const spec = itemsCatalog.find((i) => i.id === itemId);
        if (!spec || spec.category !== 'held') return false;
      }
      inventory[itemId] = count - 1;
    }

    if (member.heldItemId) {
      inventory[member.heldItemId] = (inventory[member.heldItemId] ?? 0) + 1;
    }
    member.heldItemId = itemId;
    return true;
  }

  useMedicineItem(
    itemId: string,
    partyIndex: number,
    inventory: Record<string, number>,
    itemsCatalog: readonly ItemConfig[]
  ): boolean {
    const count = inventory[itemId] ?? 0;
    const target = this.party[partyIndex];
    const item = itemsCatalog.find((i) => i.id === itemId);
    if (count <= 0 || !target || !item || item.category !== 'medicine') {
      return false;
    }

    const eff = item.effect;
    let applied = false;

    if (eff.type === 'heal_hp') {
      if (target.hp > 0 && target.hp < target.maxHp) {
        target.hp = Math.min(target.maxHp, target.hp + (eff.amount ?? 20));
        applied = true;
      }
    } else if (eff.type === 'heal_hp_percent') {
      if (target.hp > 0 && (target.hp < target.maxHp || target.status !== 'none')) {
        const healAmt = Math.max(1, Math.round(target.maxHp * ((eff.amount ?? 50) / 100)));
        target.hp = Math.min(target.maxHp, target.hp + healAmt);
        target.status = 'none';
        applied = true;
      }
    } else if (eff.type === 'revive') {
      if (target.hp <= 0) {
        const pct = eff.amount ?? 50;
        target.hp = Math.max(1, Math.round(target.maxHp * (pct / 100)));
        target.status = 'none';
        applied = true;
      }
    } else if (eff.type === 'restore_stamina') {
      if (target.hp > 0 && target.stamina < target.maxStamina) {
        target.stamina = Math.min(target.maxStamina, target.stamina + (eff.amount ?? 15));
        applied = true;
      }
    } else if (eff.type === 'cure_status') {
      if (target.hp > 0 && target.status !== 'none') {
        target.status = 'none';
        applied = true;
      }
    }

    if (!applied) return false;
    inventory[itemId] = count - 1;
    return true;
  }

  healAllParty(): void {
    for (const member of this.party) {
      member.hp = member.maxHp;
      member.stamina = member.maxStamina;
      member.status = 'none';
    }
  }

  getFirstConsciousIndex(): number {
    return this.party.findIndex((m) => m.hp > 0);
  }
}
