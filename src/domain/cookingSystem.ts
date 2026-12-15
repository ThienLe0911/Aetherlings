import cropsAndRecipesData from '../data/crops-and-recipes.config.json';
import type { RosterManager } from './creatureProgression';
import type { CaretakerStateV1, CropsAndRecipesConfigFile, RecipeConfig } from './types';

const DATA = cropsAndRecipesData as CropsAndRecipesConfigFile;

export function listCampfireRecipes(): readonly RecipeConfig[] {
  return DATA.recipes;
}

export function findCampfireRecipe(recipeId: string): RecipeConfig | null {
  return DATA.recipes.find((r) => r.id === recipeId) ?? null;
}

export function canCookRecipe(recipe: RecipeConfig, inventory: Record<string, number>): boolean {
  for (const ing of recipe.ingredients) {
    if ((inventory[ing.itemId] ?? 0) < ing.quantity) {
      return false;
    }
  }
  return true;
}

export interface CookRecipeResult {
  ok: boolean;
  errorKey?: string;
  recipe?: RecipeConfig;
}

export function cookRecipe(
  recipeId: string,
  inventory: Record<string, number>,
  state: CaretakerStateV1,
  roster: RosterManager
): CookRecipeResult {
  const recipe = findCampfireRecipe(recipeId);
  if (!recipe) {
    return { ok: false, errorKey: 'cooking.err_unknown_recipe' };
  }
  if (!canCookRecipe(recipe, inventory)) {
    return { ok: false, errorKey: 'cooking.err_missing_ingredients' };
  }

  for (const ing of recipe.ingredients) {
    const nextQty = (inventory[ing.itemId] ?? 0) - ing.quantity;
    if (nextQty <= 0) {
      delete inventory[ing.itemId];
    } else {
      inventory[ing.itemId] = nextQty;
    }
  }

  for (const creature of roster.party) {
    if (creature.hp > 0) {
      creature.hp = Math.min(creature.maxHp, creature.hp + recipe.healHpParty);
      creature.stamina = Math.min(creature.maxStamina, creature.stamina + recipe.healStaParty);
      if (recipe.cureStatus) {
        creature.status = 'none';
      }
    } else if (recipe.cureStatus) {
      // Hearty stew / feast also revives fainted party members cleanly
      creature.hp = Math.min(creature.maxHp, Math.max(1, Math.round(creature.maxHp * 0.5)));
      creature.stamina = Math.min(creature.maxStamina, creature.stamina + recipe.healStaParty);
      creature.status = 'none';
    }
  }

  if (recipe.buffType && recipe.buffDuration > 0) {
    state.activeMealBuff = {
      buffType: recipe.buffType,
      remainingStepsOrBattles: recipe.buffDuration
    };
  }

  return { ok: true, recipe };
}
