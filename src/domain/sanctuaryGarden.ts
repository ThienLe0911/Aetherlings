import cropsAndRecipesData from '../data/crops-and-recipes.config.json';
import type {
  CaretakerStateV1,
  CreatureInstance,
  CreatureSpeciesConfig,
  CropConfig,
  CropsAndRecipesConfigFile
} from './types';

const DATA = cropsAndRecipesData as CropsAndRecipesConfigFile;

export const GARDEN_PLOT_COUNT = 8;

export const SANCTUARY_PLOT_TILE_COORDS: ReadonlyArray<{ plotIndex: number; x: number; y: number }> = [
  { plotIndex: 0, x: 9, y: 9 },
  { plotIndex: 1, x: 11, y: 9 },
  { plotIndex: 2, x: 13, y: 9 },
  { plotIndex: 3, x: 15, y: 9 },
  { plotIndex: 4, x: 9, y: 12 },
  { plotIndex: 5, x: 11, y: 12 },
  { plotIndex: 6, x: 13, y: 12 },
  { plotIndex: 7, x: 15, y: 12 }
];

export function listCropConfigs(): readonly CropConfig[] {
  return DATA.crops;
}

export function findCropBySeedId(seedId: string): CropConfig | null {
  return DATA.crops.find((c) => c.seedId === seedId) ?? null;
}

export interface GardenActionResult {
  ok: boolean;
  errorKey?: string;
  cropId?: string;
  quantity?: number;
}

export interface GardenAdvanceResult {
  autoWatered: boolean;
  fireSpeedBonus: boolean;
  grassYieldBonus: boolean;
  autoHarvested: Record<string, number>;
}

function summarizeBoxCaretakers(
  boxCreatures: readonly CreatureInstance[],
  speciesCatalog: readonly CreatureSpeciesConfig[]
): {
  hasAnyCaretaker: boolean;
  hasWater: boolean;
  hasFire: boolean;
  hasGrass: boolean;
} {
  let hasWater = false;
  let hasFire = false;
  let hasGrass = false;
  for (const creature of boxCreatures) {
    const spec = speciesCatalog.find((s) => s.id === creature.speciesId);
    if (!spec) continue;
    for (const el of spec.elements) {
      if (el === 'water') hasWater = true;
      if (el === 'fire') hasFire = true;
      if (el === 'grass') hasGrass = true;
    }
  }
  return {
    hasAnyCaretaker: boxCreatures.length > 0,
    hasWater,
    hasFire,
    hasGrass
  };
}

export function plantSeed(
  state: CaretakerStateV1,
  plotIndex: number,
  seedId: string,
  inventory: Record<string, number>
): GardenActionResult {
  const plot = state.gardenPlots[plotIndex];
  if (!plot) {
    return { ok: false, errorKey: 'garden.err_invalid_plot' };
  }
  if (plot.seedId !== null) {
    return { ok: false, errorKey: 'garden.err_plot_occupied' };
  }
  const crop = findCropBySeedId(seedId);
  if (!crop) {
    return { ok: false, errorKey: 'garden.err_invalid_seed' };
  }
  const owned = inventory[seedId] ?? 0;
  if (owned <= 0) {
    return { ok: false, errorKey: 'garden.err_no_seed' };
  }
  if (owned <= 1) {
    delete inventory[seedId];
  } else {
    inventory[seedId] = owned - 1;
  }

  plot.seedId = crop.seedId;
  plot.cropId = crop.cropId;
  plot.growthPct = 0;
  plot.watered = false;
  return { ok: true, cropId: crop.cropId, quantity: 1 };
}

export function waterPlot(state: CaretakerStateV1, plotIndex: number): GardenActionResult {
  const plot = state.gardenPlots[plotIndex];
  if (!plot || !plot.seedId) {
    return { ok: false, errorKey: 'garden.err_plot_empty' };
  }
  plot.watered = true;
  return { ok: true, cropId: plot.cropId ?? undefined };
}

export function harvestPlot(
  state: CaretakerStateV1,
  plotIndex: number,
  inventory: Record<string, number>,
  boxCreatures: readonly CreatureInstance[],
  speciesCatalog: readonly CreatureSpeciesConfig[]
): GardenActionResult {
  const plot = state.gardenPlots[plotIndex];
  if (!plot || !plot.seedId || !plot.cropId) {
    return { ok: false, errorKey: 'garden.err_plot_empty' };
  }
  if (plot.growthPct < 100) {
    return { ok: false, errorKey: 'garden.err_not_ready' };
  }

  const crop = findCropBySeedId(plot.seedId);
  const { hasGrass } = summarizeBoxCaretakers(boxCreatures, speciesCatalog);
  const yieldQty = (crop?.baseYield ?? 1) + (hasGrass ? 1 : 0);

  inventory[plot.cropId] = (inventory[plot.cropId] ?? 0) + yieldQty;
  const harvestedId = plot.cropId;

  plot.seedId = null;
  plot.cropId = null;
  plot.growthPct = 0;
  plot.watered = false;

  return { ok: true, cropId: harvestedId, quantity: yieldQty };
}

export function collectHarvestBasket(
  state: CaretakerStateV1,
  inventory: Record<string, number>
): Record<string, number> {
  const collected: Record<string, number> = {};
  for (const [cropId, qty] of Object.entries(state.harvestBasket)) {
    if (qty > 0) {
      inventory[cropId] = (inventory[cropId] ?? 0) + qty;
      collected[cropId] = qty;
    }
    delete state.harvestBasket[cropId];
  }
  return collected;
}

export function advanceGardenProgress(
  state: CaretakerStateV1,
  stepsDelta: number,
  boxCreatures: readonly CreatureInstance[],
  speciesCatalog: readonly CreatureSpeciesConfig[]
): GardenAdvanceResult {
  const caretakers = summarizeBoxCaretakers(boxCreatures, speciesCatalog);
  const autoHarvested: Record<string, number> = {};
  const validSteps = Math.max(0, stepsDelta);

  for (const plot of state.gardenPlots) {
    if (!plot.seedId || !plot.cropId) continue;

    if (caretakers.hasWater) {
      plot.watered = true;
    }

    if (validSteps > 0) {
      const crop = findCropBySeedId(plot.seedId);
      const stepsNeeded = Math.max(10, crop?.stepsToGrow ?? 50);
      const waterRate = plot.watered ? 1.0 : 0.4;
      const fireRate = caretakers.hasFire ? 1.35 : 1.0;
      const deltaPct = (validSteps / stepsNeeded) * 100 * waterRate * fireRate;
      plot.growthPct = Math.min(100, Number((plot.growthPct + deltaPct).toFixed(2)));
    }

    // Gentle caretaker rule: mature crops NEVER wilt; if any Box Aetherling is present, auto-harvest to basket
    if (plot.growthPct >= 100 && caretakers.hasAnyCaretaker) {
      const crop = findCropBySeedId(plot.seedId);
      const yieldQty = (crop?.baseYield ?? 1) + (caretakers.hasGrass ? 1 : 0);
      state.harvestBasket[plot.cropId] = (state.harvestBasket[plot.cropId] ?? 0) + yieldQty;
      autoHarvested[plot.cropId] = (autoHarvested[plot.cropId] ?? 0) + yieldQty;

      plot.seedId = null;
      plot.cropId = null;
      plot.growthPct = 0;
      plot.watered = false;
    }
  }

  return {
    autoWatered: caretakers.hasWater,
    fireSpeedBonus: caretakers.hasFire,
    grassYieldBonus: caretakers.hasGrass,
    autoHarvested
  };
}
