import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage, SaveStorageService } from '../../src/app/saveStorage';
import { loadStarterVillageBundle } from '../../src/domain/dataLoader';
import { OverworldSimulation } from '../../src/domain/overworldSim';
import {
  parseAndValidateSaveJson,
  serializeSaveDataV1,
  validateSaveDataV1,
  type SaveDataV1
} from '../../src/domain/saveSystem';
import { buyShopItem, sellShopItem } from '../../src/domain/shopSystem';
import type { ItemConfig } from '../../src/domain/types';

function createValidSnapshot(overrides?: Partial<SaveDataV1>): SaveDataV1 {
  const session = new GameSessionController('vi', new MemorySaveStorage());
  session.startNewJourney();
  session.tick(0.4);
  session.tick(0.4);
  const base = session.buildSaveSnapshot();
  return { ...base, ...overrides };
}

describe('Independent QA Edge & Negative Cases — Slice 3 (AC-S3-01..AC-S3-04)', () => {
  it('TC-QA-S3-01 (AC-S3-01): rejects invalid SaveDataV1 fields (NaN/negative hp, hp>maxHp, level 0/31, party len 5, locale fr, negative inventory, coins negative/NaN, bad schemaVersion/expansionHooks) & preserves active session', () => {
    const valid = createValidSnapshot();
    expect(validateSaveDataV1(valid).valid).toBe(true);

    // 1. NaN hp & negative hp
    const nanHp = structuredClone(valid);
    nanHp.party[0].hp = Number.NaN;
    expect(validateSaveDataV1(nanHp).valid).toBe(false);

    const negHp = structuredClone(valid);
    negHp.party[0].hp = -1;
    expect(validateSaveDataV1(negHp).valid).toBe(false);

    // 2. hp > maxHp
    const overHp = structuredClone(valid);
    overHp.party[0].hp = overHp.party[0].maxHp + 1;
    expect(validateSaveDataV1(overHp).valid).toBe(false);

    // 3. level = 31 and level = 0
    const level31 = structuredClone(valid);
    level31.party[0].level = 31;
    expect(validateSaveDataV1(level31).valid).toBe(false);

    const level0 = structuredClone(valid);
    level0.party[0].level = 0;
    expect(validateSaveDataV1(level0).valid).toBe(false);

    // 4. party.length = 5 (exceeds MAX_PARTY_SIZE = 4) and party.length = 0
    const party5 = structuredClone(valid);
    const templateMember = structuredClone(valid.party[0]);
    party5.party = [
      { ...templateMember, uid: 'u1' },
      { ...templateMember, uid: 'u2' },
      { ...templateMember, uid: 'u3' },
      { ...templateMember, uid: 'u4' },
      { ...templateMember, uid: 'u5' }
    ];
    expect(validateSaveDataV1(party5).valid).toBe(false);

    // 5. settings.locale = 'fr'
    const badLocale = structuredClone(valid) as unknown as Record<string, unknown>;
    (badLocale.settings as Record<string, unknown>).locale = 'fr';
    expect(validateSaveDataV1(badLocale).valid).toBe(false);

    // 6. negative / NaN inventory value
    const negInv = structuredClone(valid);
    negInv.inventory.aether_orb = -2;
    expect(validateSaveDataV1(negInv).valid).toBe(false);

    const nanInv = structuredClone(valid);
    nanInv.inventory.aether_orb = Number.NaN;
    expect(validateSaveDataV1(nanInv).valid).toBe(false);

    // 7. player.coins negative / NaN
    const negCoins = structuredClone(valid);
    negCoins.player.coins = -1;
    expect(validateSaveDataV1(negCoins).valid).toBe(false);

    const nanCoins = structuredClone(valid);
    nanCoins.player.coins = Number.NaN;
    expect(validateSaveDataV1(nanCoins).valid).toBe(false);

    // 8. schemaVersion missing or wrong
    const missingSchema = structuredClone(valid) as unknown as Record<string, unknown>;
    delete missingSchema.schemaVersion;
    expect(validateSaveDataV1(missingSchema).valid).toBe(false);

    const wrongSchema = structuredClone(valid) as unknown as Record<string, unknown>;
    wrongSchema.schemaVersion = 2;
    expect(validateSaveDataV1(wrongSchema).valid).toBe(false);

    // 9. expansionHooks missing or wrong type
    const missingHooks = structuredClone(valid) as unknown as Record<string, unknown>;
    delete missingHooks.expansionHooks;
    expect(validateSaveDataV1(missingHooks).valid).toBe(false);

    const wrongTypeHooks = structuredClone(valid) as unknown as Record<string, unknown>;
    wrongTypeHooks.expansionHooks = 'invalid_hooks';
    expect(validateSaveDataV1(wrongTypeHooks).valid).toBe(false);

    const wrongBoolHooks = structuredClone(valid) as unknown as Record<string, unknown>;
    wrongBoolHooks.expansionHooks = {
      part1Cleared: 'yes',
      northernAstralGateInspected: false,
      astralRelicShards: [],
      reservedSanctuaryPlotLevel: 0
    };
    expect(validateSaveDataV1(wrongBoolHooks).valid).toBe(false);

    // 10. Importing serialized invalid JSON payloads into active GameSessionController preserves live state (BR-06)
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);
    session.sim.coins = 640;
    session.sim.inventory.dew_potion = 3;
    session.sim.worldFlags.add('qa_flag_keep');

    const badPayloads = [
      JSON.stringify(overHp),
      JSON.stringify(level31),
      JSON.stringify(party5),
      JSON.stringify(badLocale),
      JSON.stringify(negInv),
      JSON.stringify(missingSchema),
      JSON.stringify(missingHooks),
      '{"player":{"coins":null}}'
    ];

    for (const payload of badPayloads) {
      const res = session.importSaveJson(payload);
      expect(res.ok).toBe(false);
      expect(res.errors.length).toBeGreaterThan(0);
    }

    expect(session.sim.coins).toBe(640);
    expect(session.sim.inventory.dew_potion).toBe(3);
    expect(session.sim.worldFlags.has('qa_flag_keep')).toBe(true);
    expect(session.i18n.getLocale()).toBe('vi');
  });

  it('TC-QA-S3-02 (AC-S3-01): isolates 3 manual slots + auto, resolves getLatestAvailableSlot(), deleteSlot(), and handles corrupted storage JSON without throwing', () => {
    const adapter = new MemorySaveStorage();
    const storage = new SaveStorageService(adapter);

    // Empty storage
    expect(storage.hasAnySave()).toBe(false);
    expect(storage.getLatestAvailableSlot()).toBeNull();
    expect(storage.loadFromSlot('slot_1')).toBeNull();
    expect(storage.exportSlotJson('slot_1')).toBeNull();

    const snapAuto = createValidSnapshot({ savedAtIso: '2026-12-15T01:00:00.000Z' });
    snapAuto.player.coins = 100;

    const snap1 = createValidSnapshot({ savedAtIso: '2026-12-15T02:00:00.000Z' });
    snap1.player.coins = 200;

    const snap2 = createValidSnapshot({ savedAtIso: '2026-12-15T04:00:00.000Z' });
    snap2.player.coins = 300;
    snap2.party[0].level = 9;

    const snap3 = createValidSnapshot({ savedAtIso: '2026-12-15T03:00:00.000Z' });
    snap3.player.coins = 400;

    expect(storage.saveToSlot('auto', snapAuto)).toBe(true);
    expect(storage.saveToSlot('slot_1', snap1)).toBe(true);
    expect(storage.saveToSlot('slot_2', snap2)).toBe(true);
    expect(storage.saveToSlot('slot_3', snap3)).toBe(true);

    // Strict slot isolation
    expect(storage.loadFromSlot('auto')!.player.coins).toBe(100);
    expect(storage.loadFromSlot('slot_1')!.player.coins).toBe(200);
    expect(storage.loadFromSlot('slot_2')!.player.coins).toBe(300);
    expect(storage.loadFromSlot('slot_2')!.party[0].level).toBe(9);
    expect(storage.loadFromSlot('slot_3')!.player.coins).toBe(400);

    // Latest slot must be slot_2 (04:00:00Z)
    expect(storage.getLatestAvailableSlot()).toBe('slot_2');
    expect(storage.hasAnySave()).toBe(true);

    // Delete slot_2 -> only slot_2 becomes null; latest falls back to slot_3 (03:00:00Z)
    storage.deleteSlot('slot_2');
    expect(storage.loadFromSlot('slot_2')).toBeNull();
    expect(storage.loadFromSlot('slot_1')!.player.coins).toBe(200);
    expect(storage.loadFromSlot('slot_3')!.player.coins).toBe(400);
    expect(storage.getLatestAvailableSlot()).toBe('slot_3');

    // Corrupt storage entries directly in adapter -> safe null, no throw
    adapter.setItem('aetherlings.v1.save.slot_1', '{corrupted_json_!!!');
    adapter.setItem('aetherlings.v1.save.slot_3', serializeSaveDataV1({ ...snap3, schemaVersion: 99 } as unknown as SaveDataV1));

    expect(() => storage.loadFromSlot('slot_1')).not.toThrow();
    expect(storage.loadFromSlot('slot_1')).toBeNull();
    expect(() => storage.loadFromSlot('slot_3')).not.toThrow();
    expect(storage.loadFromSlot('slot_3')).toBeNull();
    expect(storage.exportSlotJson('slot_1')).toBeNull();

    // Only auto remains valid
    expect(storage.getLatestAvailableSlot()).toBe('auto');
    const summaries = storage.listSlots();
    expect(summaries.find((s) => s.slotId === 'auto')?.exists).toBe(true);
    expect(summaries.find((s) => s.slotId === 'slot_1')?.exists).toBe(false);
    expect(summaries.find((s) => s.slotId === 'slot_2')?.exists).toBe(false);
    expect(summaries.find((s) => s.slotId === 'slot_3')?.exists).toBe(false);

    // Reject saving invalid snapshot
    const invalidSnap = createValidSnapshot();
    invalidSnap.player.coins = -50;
    expect(storage.saveToSlot('slot_2', invalidSnap)).toBe(false);
    expect(storage.loadFromSlot('slot_2')).toBeNull();
  });

  it('TC-QA-S3-03 (AC-S3-02): Rest Haven heals all fainted (hp=0) and status-afflicted (paralysis/burn) party members 100%, updates respawn & auto-saves inventory + coins', () => {
    const storage = new MemorySaveStorage();
    const session = new GameSessionController('vi', storage);
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);

    // Build a 3-creature party: all fainted or afflicted with burn/paralysis
    const second = session.roster.createWild('aquafin', 5);
    const third = session.roster.createWild('mossbun', 6);
    session.roster.addCapturedCreature(second);
    session.roster.addCapturedCreature(third);

    session.roster.party[0].hp = 0;
    session.roster.party[0].stamina = 0;
    session.roster.party[0].status = 'burn';

    session.roster.party[1].hp = 0;
    session.roster.party[1].stamina = 0;
    session.roster.party[1].status = 'paralysis';

    session.roster.party[2].hp = 1;
    session.roster.party[2].stamina = 0;
    session.roster.party[2].status = 'paralysis';

    // Set non-default coins & inventory
    session.sim.coins = 535;
    session.sim.inventory.aether_orb = 6;
    session.sim.inventory.honey_berry = 4;

    const ts = session.sim.map.tileSize;
    session.sim.setPlayerPositionPx(26 * ts + 8, 12 * ts + 8, 'up');

    const events = session.tick(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: true,
      settingsPressed: false
    });

    expect(events.some((e) => e.type === 'haven_rested')).toBe(true);

    for (const member of session.roster.party) {
      expect(member.hp).toBe(member.maxHp);
      expect(member.stamina).toBe(member.maxStamina);
      expect(member.status).toBe('none');
    }

    expect(session.lastHavenRespawn).toEqual({ mapId: 'starter_village', x: 26, y: 12 });

    // Auto-save must preserve coins, inventory, and healed party
    const autoData = session.storage.loadFromSlot('auto');
    expect(autoData).not.toBeNull();
    expect(autoData!.player.coins).toBe(535);
    expect(autoData!.inventory).toEqual({ aether_orb: 6, honey_berry: 4 });
    expect(autoData!.player.lastHavenRespawn).toEqual({ mapId: 'starter_village', x: 26, y: 12 });
    expect(autoData!.party.every((m) => m.hp === m.maxHp && m.stamina === m.maxStamina && m.status === 'none')).toBe(true);

    // Also verify rest_campfire interaction emits haven_rested in OverworldSimulation
    const bundle = loadStarterVillageBundle();
    const simWithCampfire = new OverworldSimulation(bundle.map, [
      {
        uid: 'qa_campfire_haven',
        mapId: 'starter_village',
        type: 'rest_campfire',
        x: 16,
        y: 13,
        persistent: false,
        dialogueKeys: ['hud.bench_rest_toast']
      }
    ]);
    simWithCampfire.setPlayerPositionPx(16 * ts + 8, 14 * ts + 8, 'up');
    const campEvents = simWithCampfire.step(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: true
    });
    expect(campEvents.some((e) => e.type === 'haven_rested' && e.uid === 'qa_campfire_haven')).toBe(true);
  });

  it('TC-QA-S3-04 (AC-S3-03): ShopSystem blocks qty<=0 and key_item sales, deletes inventory key when selling out completely, and computes exact coins over multi-step buy/sell', () => {
    const bundle = loadStarterVillageBundle();
    const orb = bundle.items.items.find((i) => i.id === 'aether_orb')!;
    const potion = bundle.items.items.find((i) => i.id === 'dew_potion')!;
    const berry = bundle.items.items.find((i) => i.id === 'honey_berry')!;

    const inv: Record<string, number> = {};
    let coins = 1000;

    // Invalid buy quantities: 0, -2, NaN, 0.5 (floors to 0)
    for (const badQty of [0, -2, Number.NaN, 0.5]) {
      const res = buyShopItem(coins, inv, orb, badQty);
      expect(res.ok).toBe(false);
      expect(res.coins).toBe(1000);
      expect(res.errorKey).toBe('shop.error_invalid_qty');
      expect(inv.aether_orb).toBeUndefined();
    }

    // Multi-step purchases
    const b1 = buyShopItem(coins, inv, orb, 3); // 1000 - 150*3 = 550
    expect(b1.ok).toBe(true);
    coins = b1.coins;
    expect(coins).toBe(550);

    const b2 = buyShopItem(coins, inv, potion, 2); // 550 - 120*2 = 310
    expect(b2.ok).toBe(true);
    coins = b2.coins;
    expect(coins).toBe(310);

    const b3 = buyShopItem(coins, inv, berry, 1); // 310 - 60*1 = 250
    expect(b3.ok).toBe(true);
    coins = b3.coins;
    expect(coins).toBe(250);

    // Invalid sell quantities: 0, -2
    for (const badQty of [0, -2]) {
      const res = sellShopItem(coins, inv, orb, badQty);
      expect(res.ok).toBe(false);
      expect(res.coins).toBe(250);
      expect(inv.aether_orb).toBe(3);
    }

    // Sell partial (2 of 3 orbs -> +75*2 = +150 => 400 coins, 1 orb left)
    const s1 = sellShopItem(coins, inv, orb, 2);
    expect(s1.ok).toBe(true);
    coins = s1.coins;
    expect(coins).toBe(400);
    expect(inv.aether_orb).toBe(1);

    // Sell all remaining potions (2 of 2 -> +60*2 = +120 => 520 coins, key deleted from inventory)
    const s2 = sellShopItem(coins, inv, potion, 2);
    expect(s2.ok).toBe(true);
    coins = s2.coins;
    expect(coins).toBe(520);
    expect(Object.prototype.hasOwnProperty.call(inv, 'dew_potion')).toBe(false);
    expect(inv.dew_potion).toBeUndefined();

    // Selling key_item must be blocked even if present in inventory
    const keyItem: ItemConfig = {
      id: 'sylvan_seal',
      category: 'key_item',
      nameKey: 'item.sylvan_seal.name',
      descKey: 'item.sylvan_seal.desc',
      iconFrame: 'seal',
      buyPrice: 0,
      sellPrice: 100,
      usableInBattle: false,
      usableInOverworld: false,
      effect: { type: 'quest_key' }
    };
    inv.sylvan_seal = 1;
    const sellKeyRes = sellShopItem(coins, inv, keyItem, 1);
    expect(sellKeyRes.ok).toBe(false);
    expect(sellKeyRes.errorKey).toBe('shop.error_cannot_sell');
    expect(sellKeyRes.coins).toBe(520);
    expect(inv.sylvan_seal).toBe(1);

    // Verify end-to-end transaction state through GameSessionController
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);
    session.sim.coins = 500;
    expect(session.buyShopItemById('aether_orb', 0).ok).toBe(false);
    expect(session.buyShopItemById('aether_orb', -2).ok).toBe(false);
    expect(session.buyShopItemById('aether_orb', 2).ok).toBe(true);
    expect(session.sim.coins).toBe(200);
    expect(session.sellShopItemById('aether_orb', 2).ok).toBe(true);
    expect(session.sim.coins).toBe(350);
    expect(Object.prototype.hasOwnProperty.call(session.sim.inventory, 'aether_orb')).toBe(false);

    // Ensure parseAndValidateSaveJson accepts snapshot after sell-out deletion
    const validAfterSellout = parseAndValidateSaveJson(session.exportSaveJson());
    expect(validAfterSellout.valid).toBe(true);
  });

  it('TC-QA-S3-05 (AC-S3-01, AC-S3-03, AC-S3-04): locks Overworld movement, jumping & interactions when isSaveModalOpen() or isShopOpen() is true', () => {
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);

    const ts = session.sim.map.tileSize;
    // Place player right below Riverside Bench (26, 11) so interactPressed would fire if unlocked
    session.sim.setPlayerPositionPx(26 * ts + 8, 12 * ts + 8, 'up');
    const startX = session.sim.player.x;
    const startY = session.sim.player.y;
    const startZ = session.sim.player.z;

    // 1. Save Modal open locks overworld movement, dash, jump & haven interaction
    session.setSaveModalOpen(true);
    expect(session.isSaveModalOpen()).toBe(true);
    const saveEvents = session.tick(0.25, {
      moveX: 1,
      moveY: 1,
      dash: true,
      jumpPressed: true,
      interactPressed: true,
      settingsPressed: false
    });
    expect(saveEvents).toEqual([]);
    expect(session.sim.player.x).toBe(startX);
    expect(session.sim.player.y).toBe(startY);
    expect(session.sim.player.z).toBe(startZ);
    expect(session.sim.player.facing).toBe('up');
    expect(session.sim.player.isMoving).toBe(false);
    expect(session.sim.player.isDashing).toBe(false);

    // 2. Opening Shop automatically closes Save Modal & still locks overworld movement
    session.setShopOpen(true);
    expect(session.isShopOpen()).toBe(true);
    expect(session.isSaveModalOpen()).toBe(false);
    const shopEvents = session.tick(0.25, {
      moveX: -1,
      moveY: 1,
      dash: true,
      jumpPressed: true,
      interactPressed: true,
      settingsPressed: false
    });
    expect(shopEvents).toEqual([]);
    expect(session.sim.player.x).toBe(startX);
    expect(session.sim.player.y).toBe(startY);
    expect(session.sim.player.z).toBe(startZ);
    expect(session.sim.player.facing).toBe('up');
    expect(session.sim.player.isMoving).toBe(false);
    expect(session.sim.player.isDashing).toBe(false);

    // 3. Closing Shop unlocks overworld movement again
    session.setShopOpen(false);
    expect(session.isShopOpen()).toBe(false);
    session.tick(0.25, {
      moveX: 0,
      moveY: 1,
      dash: false,
      jumpPressed: false,
      interactPressed: false,
      settingsPressed: false
    });
    expect(session.sim.player.y).toBeGreaterThan(startY);
  });
});
