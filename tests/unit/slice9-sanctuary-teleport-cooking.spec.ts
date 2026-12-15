import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import { createInitialCaretakerState } from '../../src/domain/befriendSystem';
import { canCookRecipe, cookRecipe, listCampfireRecipes } from '../../src/domain/cookingSystem';
import { RosterManager } from '../../src/domain/creatureProgression';
import { loadCreatureDataBundle } from '../../src/domain/dataLoader';
import {
  loadAct1WorldBundle,
  loadCaretakerWorldBundle,
  loadPart1WorldBundle,
  validateWorldMapsBundle
} from '../../src/domain/mapRegistry';
import {
  advanceGardenProgress,
  collectHarvestBasket,
  harvestPlot,
  plantSeed,
  waterPlot
} from '../../src/domain/sanctuaryGarden';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

describe('Slice 9: Living Sanctuary Garden, Auto-Care, 2-Way Waystone Teleport & Campfire Cooking', () => {
  it('TC-S9-01: loadCaretakerWorldBundle validates 12 maps (including sanctuary_garden) while preserving Act1 (5) & Part1 (11)', () => {
    expect(Object.keys(loadAct1WorldBundle().maps).length).toBe(5);
    expect(Object.keys(loadPart1WorldBundle().maps).length).toBe(11);

    const bundle = loadCaretakerWorldBundle();
    expect(Object.keys(bundle.maps).length).toBe(12);
    expect(bundle.maps['sanctuary_garden']).toBeDefined();
    expect(bundle.maps['sanctuary_garden'].isSafeHaven).toBe(true);
    expect(bundle.maps['sanctuary_garden'].portals).toEqual([]);

    const report = validateWorldMapsBundle(bundle, viDict, enDict);
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
  });

  it('TC-S9-02: 2-way Waystone teleport works from Safe Havens, saves exact returnWaystone, rejects non-haven maps, and persists across Save/Load', () => {
    const storage = new MemorySaveStorage();
    const session = new GameSessionController('vi', storage);
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);

    // Move to emerald_meadow (wild non-haven) -> teleport must fail cleanly
    session.switchToMap('emerald_meadow', 10, 8);
    expect(session.teleportToSanctuary()).toBe(false);
    expect(session.sim.map.id).toBe('emerald_meadow');

    // Move to harbor_town (Safe Haven) -> teleport succeeds & remembers exact coordinates
    session.switchToMap('harbor_town', 12, 9);
    const pxBefore = session.sim.player.x;
    const pyBefore = session.sim.player.y;
    expect(session.teleportToSanctuary()).toBe(true);
    expect(session.sim.map.id).toBe('sanctuary_garden');
    expect(session.caretakerState.returnWaystone).toMatchObject({
      mapId: 'harbor_town',
      x: pxBefore,
      y: pyBefore
    });

    // Reload from autosave -> still in sanctuary_garden with returnWaystone intact
    const loaded = new GameSessionController('vi', storage);
    expect(loaded.loadFromSlot('auto')).toBe(true);
    expect(loaded.sim.map.id).toBe('sanctuary_garden');
    expect(loaded.caretakerState.returnWaystone?.mapId).toBe('harbor_town');

    // Return back -> exact Harbor Town coordinates restored & returnWaystone cleared
    expect(loaded.returnFromSanctuary()).toBe(true);
    expect(loaded.sim.map.id).toBe('harbor_town');
    expect(loaded.sim.player.x).toBe(pxBefore);
    expect(loaded.sim.player.y).toBe(pyBefore);
    expect(loaded.caretakerState.returnWaystone).toBeNull();
  });

  it('TC-S9-03: Sanctuary Garden plots support planting, watering, harvesting, Box auto-care (water/fire/grass/auto-harvest), and zero wilting', () => {
    const cBundle = loadCreatureDataBundle();
    const state = createInitialCaretakerState();
    const inv: Record<string, number> = { meadow_berry_seed: 2, astral_lotus_seed: 1 };

    // Plant on plot 0 without box creatures -> requires watering to grow fast, never wilts
    const plantRes = plantSeed(state, 0, 'meadow_berry_seed', inv);
    expect(plantRes.ok).toBe(true);
    expect(inv.meadow_berry_seed).toBe(1);
    expect(state.gardenPlots[0].seedId).toBe('meadow_berry_seed');
    expect(state.gardenPlots[0].cropId).toBe('meadow_berry');

    expect(waterPlot(state, 0).ok).toBe(true);
    expect(state.gardenPlots[0].watered).toBe(true);

    // Advance without box -> reaches 100%, waits on plot, never wilts even after huge step count
    advanceGardenProgress(state, 500, [], cBundle.creatures.creatures);
    expect(state.gardenPlots[0].growthPct).toBe(100);
    expect(state.harvestBasket.meadow_berry ?? 0).toBe(0);

    // Manual harvest yields crop
    const harvestRes = harvestPlot(state, 0, inv, [], cBundle.creatures.creatures);
    expect(harvestRes.ok).toBe(true);
    expect(inv.meadow_berry).toBeGreaterThanOrEqual(1);
    expect(state.gardenPlots[0].seedId).toBeNull();

    // Now test Box Aetherlings auto-care: water (aquafin), fire (pyrokit), grass (mossbun)
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'pyrokit', 5);
    const boxCreatures = [
      roster.createWild('aquafin', 4),
      roster.createWild('pyrokit', 4),
      roster.createWild('mossbun', 4)
    ];

    expect(plantSeed(state, 1, 'astral_lotus_seed', inv).ok).toBe(true);
    expect(state.gardenPlots[1].watered).toBe(false);

    // Partial advance: water keeps watered=true, fire boosts growth by +35%
    advanceGardenProgress(state, 10, boxCreatures, cBundle.creatures.creatures);
    expect(state.gardenPlots[1].watered).toBe(true);
    const progressWithFire = state.gardenPlots[1].growthPct;

    // Compare against solo growth rate without fire
    const soloState = createInitialCaretakerState();
    const soloInv: Record<string, number> = { astral_lotus_seed: 1 };
    plantSeed(soloState, 1, 'astral_lotus_seed', soloInv);
    waterPlot(soloState, 1);
    advanceGardenProgress(soloState, 10, [], cBundle.creatures.creatures);
    expect(progressWithFire).toBeGreaterThan(soloState.gardenPlots[1].growthPct);

    // Full advance with Box -> auto-harvests into harvestBasket with +1 grass bonus & clears plot!
    advanceGardenProgress(state, 200, boxCreatures, cBundle.creatures.creatures);
    expect(state.gardenPlots[1].seedId).toBeNull();
    expect(state.harvestBasket.astral_lotus).toBeGreaterThanOrEqual(2);

    const collected = collectHarvestBasket(state, inv);
    expect(collected.astral_lotus).toBeGreaterThanOrEqual(2);
    expect(inv.astral_lotus).toBeGreaterThanOrEqual(2);
    expect(Object.keys(state.harvestBasket).length).toBe(0);
  });

  it('TC-S9-03b: Campfire Cooking validates ingredients, consumes crops, heals party and sets activeMealBuff', () => {
    const cBundle = loadCreatureDataBundle();
    const roster = new RosterManager(cBundle.creatures.creatures, cBundle.moves.moves, 'verdapaw', 6);
    roster.party[0].hp = 10;
    roster.party[0].stamina = 4;

    const recipes = listCampfireRecipes();
    expect(recipes.length).toBe(6);

    const state = createInitialCaretakerState();
    const inv: Record<string, number> = {};
    expect(canCookRecipe(recipes[0], inv)).toBe(false);
    expect(cookRecipe(recipes[0].id, inv, state, roster).ok).toBe(false);

    // Supply exact ingredients for the bond_boost recipe & a healing recipe
    const bondRecipe = recipes.find((r) => r.buffType === 'bond_boost')!;
    for (const ing of bondRecipe.ingredients) {
      inv[ing.itemId] = ing.quantity;
    }

    const cookRes = cookRecipe(bondRecipe.id, inv, state, roster);
    expect(cookRes.ok).toBe(true);
    for (const ing of bondRecipe.ingredients) {
      expect(inv[ing.itemId] ?? 0).toBe(0);
    }
    expect(state.activeMealBuff).not.toBeNull();
    expect(state.activeMealBuff!.buffType).toBe('bond_boost');
    expect(state.activeMealBuff!.remainingStepsOrBattles).toBeGreaterThan(0);
    expect(roster.party[0].hp).toBeGreaterThan(10);
  });
});
