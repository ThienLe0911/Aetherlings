import type { BonfireUpgrades, UpgradeKey } from './types';

export interface UpgradeSpec {
  key: UpgradeKey;
  labelKey: string;
  descKey: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export const UPGRADE_SPECS: Record<UpgradeKey, UpgradeSpec> = {
  atkLevel: {
    key: 'atkLevel',
    labelKey: 'bonfire.atk.label',
    descKey: 'bonfire.atk.desc',
    maxLevel: 8,
    baseCost: 35,
    costStep: 28
  },
  hpLevel: {
    key: 'hpLevel',
    labelKey: 'bonfire.hp.label',
    descKey: 'bonfire.hp.desc',
    maxLevel: 8,
    baseCost: 30,
    costStep: 24
  },
  potionLevel: {
    key: 'potionLevel',
    labelKey: 'bonfire.potion.label',
    descKey: 'bonfire.potion.desc',
    maxLevel: 4,
    baseCost: 45,
    costStep: 40
  },
  cdrLevel: {
    key: 'cdrLevel',
    labelKey: 'bonfire.cdr.label',
    descKey: 'bonfire.cdr.desc',
    maxLevel: 6,
    baseCost: 40,
    costStep: 32
  },
  formMasteryLevel: {
    key: 'formMasteryLevel',
    labelKey: 'bonfire.mastery.label',
    descKey: 'bonfire.mastery.desc',
    maxLevel: 6,
    baseCost: 50,
    costStep: 42
  }
};

export const UPGRADE_ORDER: readonly UpgradeKey[] = [
  'atkLevel',
  'hpLevel',
  'potionLevel',
  'cdrLevel',
  'formMasteryLevel'
] as const;

export function createDefaultUpgrades(): BonfireUpgrades {
  return {
    atkLevel: 0,
    hpLevel: 0,
    potionLevel: 0,
    cdrLevel: 0,
    formMasteryLevel: 0
  };
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number | null {
  const spec = UPGRADE_SPECS[key];
  if (!Number.isFinite(currentLevel) || currentLevel < 0 || !Number.isInteger(currentLevel)) {
    return null;
  }
  if (currentLevel >= spec.maxLevel) return null;
  return spec.baseCost + currentLevel * spec.costStep;
}

export function purchaseBonfireUpgrade(
  upgrades: BonfireUpgrades,
  essences: number,
  key: UpgradeKey
): { ok: boolean; upgrades: BonfireUpgrades; essences: number; cost: number } {
  const level = upgrades[key];
  const cost = getUpgradeCost(key, level);
  if (cost === null || essences < cost) {
    return { ok: false, upgrades, essences, cost: cost ?? 0 };
  }
  return {
    ok: true,
    upgrades: {
      ...upgrades,
      [key]: level + 1
    },
    essences: essences - cost,
    cost
  };
}
