import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadStarterVillageBundle } from '../../src/domain/dataLoader';

describe('Slice 3: SaveDataV1, JSON Import/Export, Rest Havens & Village Shop', () => {
  it('TC-S3-01 & TC-S3-02: serializes/validates SaveDataV1 and rejects corrupted or invalid JSON payloads safely', async () => {
    const saveMod = await import('../../src/domain/saveSystem');
    const { GameSessionController } = await import('../../src/app/gameSession');
    const { MemorySaveStorage } = await import('../../src/app/saveStorage');

    const storage = new MemorySaveStorage();
    const session = new GameSessionController('vi', storage);
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);
    session.sim.coins = 380;
    session.sim.inventory.aether_orb = 4;
    session.sim.worldFlags.add('flag_test_alpha');

    const snapshot = session.buildSaveSnapshot();
    expect(snapshot.schemaVersion).toBe(1);
    expect(snapshot.expansionHooks.part1Cleared).toBe(false);
    expect(snapshot.party).toHaveLength(1);
    expect(snapshot.player.coins).toBe(380);

    const json = saveMod.serializeSaveDataV1(snapshot);
    const parsed = saveMod.parseAndValidateSaveJson(json);
    expect(parsed.valid).toBe(true);

    // Corrupted JSON, wrong schemaVersion, empty party, negative coins
    expect(saveMod.parseAndValidateSaveJson('{broken json').valid).toBe(false);
    const badVersion = structuredClone(snapshot) as unknown as Record<string, unknown>;
    badVersion.schemaVersion = 99;
    expect(saveMod.validateSaveDataV1(badVersion).valid).toBe(false);

    const emptyParty = structuredClone(snapshot);
    emptyParty.party = [];
    expect(saveMod.validateSaveDataV1(emptyParty).valid).toBe(false);

    const negCoins = structuredClone(snapshot);
    negCoins.player.coins = -10;
    expect(saveMod.validateSaveDataV1(negCoins).valid).toBe(false);

    // Reviewer HIGH tightening checks: bad volume, empty lastHavenRespawn, stamina NaN
    const badVol = structuredClone(snapshot) as unknown as { settings: { bgmVolume?: unknown } };
    delete badVol.settings.bgmVolume;
    expect(saveMod.validateSaveDataV1(badVol).valid).toBe(false);

    const badRespawn = structuredClone(snapshot) as unknown as { player: { lastHavenRespawn: unknown } };
    badRespawn.player.lastHavenRespawn = {};
    expect(saveMod.validateSaveDataV1(badRespawn).valid).toBe(false);

    const nanSta = structuredClone(snapshot);
    nanSta.party[0].stamina = Number.NaN;
    expect(saveMod.validateSaveDataV1(nanSta).valid).toBe(false);

    // Import broken JSON into active session must preserve existing state (BR-06)
    const badImport = session.importSaveJson('{"schemaVersion":2}');
    expect(badImport.ok).toBe(false);
    expect(session.sim.coins).toBe(380);
    expect(session.sim.worldFlags.has('flag_test_alpha')).toBe(true);
  });

  it('TC-S3-03 & TC-S3-04: interacting with Rest Bench / Campfire heals 100%, updates lastHavenRespawn & triggers Auto-Save', async () => {
    const { GameSessionController } = await import('../../src/app/gameSession');
    const { MemorySaveStorage } = await import('../../src/app/saveStorage');

    const storage = new MemorySaveStorage();
    const session = new GameSessionController('vi', storage);
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);

    // Damage lead creature and drain stamina/apply status
    const lead = session.roster.party[0];
    lead.hp = 2;
    lead.stamina = 1;
    lead.status = 'burn';

    // Walk/teleport next to bench_riverside_haven at (26, 11) facing up/right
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
    expect(lead.hp).toBe(lead.maxHp);
    expect(lead.stamina).toBe(lead.maxStamina);
    expect(lead.status).toBe('none');
    expect(session.lastHavenRespawn).toEqual({ mapId: 'starter_village', x: 26, y: 12 });

    // Auto-save must exist in storage
    const autoLoaded = session.storage.loadFromSlot('auto');
    expect(autoLoaded).not.toBeNull();
    expect(autoLoaded!.player.lastHavenRespawn.x).toBe(26);
  });

  it('TC-S3-05 & TC-S3-06: ShopSystem buys/sells items accurately and rejects insufficient coins or key_item sales', async () => {
    const shopMod = await import('../../src/domain/shopSystem');
    const bundle = loadStarterVillageBundle();
    const orb = bundle.items.items.find((i) => i.id === 'aether_orb')!;

    const inv: Record<string, number> = {};
    const buyOk = shopMod.buyShopItem(500, inv, orb, 2);
    expect(buyOk.ok).toBe(true);
    expect(buyOk.coins).toBe(500 - orb.buyPrice * 2);
    expect(inv.aether_orb).toBe(2);

    // Insufficient coins
    const buyFail = shopMod.buyShopItem(10, inv, orb, 1);
    expect(buyFail.ok).toBe(false);
    expect(buyFail.coins).toBe(10);
    expect(inv.aether_orb).toBe(2);

    // Sell 1 back
    const sellOk = shopMod.sellShopItem(buyOk.coins, inv, orb, 1);
    expect(sellOk.ok).toBe(true);
    expect(sellOk.coins).toBe(buyOk.coins + orb.sellPrice);
    expect(inv.aether_orb).toBe(1);

    // Reject selling more than owned or key_item
    expect(shopMod.sellShopItem(100, inv, orb, 5).ok).toBe(false);
    const keyItem = { ...orb, id: 'sylvan_seal', category: 'key_item' as const };
    inv.sylvan_seal = 1;
    expect(shopMod.sellShopItem(100, inv, keyItem, 1).ok).toBe(false);
  });

  it('TC-S3-07 & TC-S3-08: saves/loads Slot 1, exports/imports JSON preserving expansionHooks & keeps src/domain pure', async () => {
    const { GameSessionController } = await import('../../src/app/gameSession');
    const { MemorySaveStorage } = await import('../../src/app/saveStorage');

    const storage = new MemorySaveStorage();
    const s1 = new GameSessionController('en', storage);
    s1.startNewJourney();
    s1.tick(0.4);
    s1.tick(0.4);
    s1.sim.coins = 777;
    s1.sim.inventory.super_aether_orb = 3;
    s1.roster.addCapturedCreature(s1.roster.createWild('aquafin', 6));
    s1.expansionHooks.northernAstralGateInspected = true;
    s1.expansionHooks.astralRelicShards = ['shard_01'];

    expect(s1.saveToSlot('slot_1')).toBe(true);
    const exported = s1.exportSaveJson();

    // Mutate state, then reload Slot 1
    s1.sim.coins = 1;
    s1.setLocale('vi');
    expect(s1.loadFromSlot('slot_1')).toBe(true);
    expect(s1.sim.coins).toBe(777);
    expect(s1.i18n.getLocale()).toBe('en');
    expect(s1.roster.party).toHaveLength(2);
    expect(s1.expansionHooks.northernAstralGateInspected).toBe(true);
    expect(s1.expansionHooks.astralRelicShards).toEqual(['shard_01']);

    // Import exported JSON into fresh controller
    const s2 = new GameSessionController('vi', new MemorySaveStorage());
    const imp = s2.importSaveJson(exported);
    expect(imp.ok).toBe(true);
    expect(s2.sim.coins).toBe(777);
    expect(s2.roster.party[1].speciesId).toBe('aquafin');

    // Pure domain guard
    const domainDir = path.resolve(process.cwd(), 'src/domain');
    for (const file of fs.readdirSync(domainDir).filter((f) => f.endsWith('.ts'))) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      expect(content).not.toMatch(/from\s+['"]\.\.\/(engine|app|ui)\//);
      expect(content).not.toMatch(/localStorage|window\.|document\./);
    }
  });

  it('TC-S3-09: verifies merchant NPC placement & VI/EN symmetry', async () => {
    const bundle = loadStarterVillageBundle();
    const merchant = bundle.map.npcs.find((n) => n.id === 'npc_merchant_lan');
    expect(merchant).toBeDefined();
    const idx = merchant!.y * bundle.map.width + merchant!.x;
    expect(bundle.map.layers.collision[idx]).toBe(0);

    const vi = (await import('../../src/i18n/vi.json')).default;
    const en = (await import('../../src/i18n/en.json')).default;
    for (const k of Object.keys(vi)) {
      expect(en).toHaveProperty(k);
    }
  });
});
