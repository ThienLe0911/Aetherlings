import type { ItemConfig } from './types';

export const STARTER_VILLAGE_SHOP_ITEM_IDS = [
  'aether_orb',
  'super_aether_orb',
  'dew_potion',
  'honey_berry',
  'sun_nectar',
  'star_biscuit',
  'meadow_berry_seed',
  'glow_shroom_spore',
  'revive_leaf',
  'stamina_tea',
  'charcoal_charm',
  'tidal_charm',
  'verdant_charm',
  'volt_charm',
  'exp_share_ring'
] as const;

export const SKY_HOTSPRING_SHOP_ITEM_IDS = [
  ...STARTER_VILLAGE_SHOP_ITEM_IDS,
  'harbor_tea_seed',
  'coast_mint_seed',
  'hotspring_herb_seed',
  'astral_lotus_seed',
  'aether_charm'
] as const;

export interface ShopTransactionResult {
  ok: boolean;
  coins: number;
  errorKey?: string;
}

export function buyShopItem(
  coins: number,
  inventory: Record<string, number>,
  item: ItemConfig,
  quantity: number
): ShopTransactionResult {
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty <= 0 || item.buyPrice <= 0) {
    return { ok: false, coins, errorKey: 'shop.error_invalid_qty' };
  }

  const totalCost = item.buyPrice * qty;
  if (coins < totalCost) {
    return { ok: false, coins, errorKey: 'shop.error_no_coins' };
  }

  inventory[item.id] = (inventory[item.id] ?? 0) + qty;
  return {
    ok: true,
    coins: coins - totalCost
  };
}

export function sellShopItem(
  coins: number,
  inventory: Record<string, number>,
  item: ItemConfig,
  quantity: number
): ShopTransactionResult {
  const qty = Math.floor(quantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return { ok: false, coins, errorKey: 'shop.error_invalid_qty' };
  }
  if (item.category === 'key_item' || item.sellPrice <= 0) {
    return { ok: false, coins, errorKey: 'shop.error_cannot_sell' };
  }

  const owned = inventory[item.id] ?? 0;
  if (owned < qty) {
    return { ok: false, coins, errorKey: 'shop.error_not_enough_item' };
  }

  const nextQty = owned - qty;
  if (nextQty === 0) {
    delete inventory[item.id];
  } else {
    inventory[item.id] = nextQty;
  }

  return {
    ok: true,
    coins: coins + item.sellPrice * qty
  };
}
