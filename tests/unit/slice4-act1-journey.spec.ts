import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadAct1WorldBundle, validateWorldMapsBundle } from '../../src/domain/mapRegistry';
import { QuestTracker } from '../../src/domain/questEngine';
import { CollisionType } from '../../src/domain/types';

describe('Slice 4: Act 1 Multi-Map Journey, Starter Ceremony, Floor Switch, Trainers & Sylva Shrine', () => {
  it('TC-S4-01 & TC-S4-02: loads & validates all 5 Act 1 maps, 2-way walkable portals and symmetric VI/EN keys', async () => {
    const vi = (await import('../../src/i18n/vi.json')).default;
    const en = (await import('../../src/i18n/en.json')).default;

    const bundle = loadAct1WorldBundle();
    expect(Object.keys(bundle.maps)).toEqual([
      'starter_village',
      'emerald_meadow',
      'traveler_campfire',
      'glowshroom_woods',
      'sylvan_shrine'
    ]);

    const report = validateWorldMapsBundle(bundle, vi, en);
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);

    for (const k of Object.keys(vi)) {
      expect(en).toHaveProperty(k);
    }
  });

  it('TC-S4-03 & TC-S4-04: gates East Portal until starter chosen, activates floor_switch bridge & persists unlock tiles', async () => {
    const { GameSessionController } = await import('../../src/app/gameSession');
    const { MemorySaveStorage } = await import('../../src/app/saveStorage');

    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);

    // Before flag_chosen_starter -> portal_blocked
    const ts = session.sim.map.tileSize;
    session.sim.setPlayerPositionPx(39 * ts + 8, 14 * ts + 8, 'right');
    const blockedEvents = session.sim.step(1 / 60, {
      moveX: 1,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: false
    });
    expect(blockedEvents.some((e) => e.type === 'portal_blocked')).toBe(true);

    // Choose starter aquafin -> unlocks flag_chosen_starter & adds +5 Aether Orbs
    session.chooseStarter('aquafin');
    expect(session.roster.party[0].speciesId).toBe('aquafin');
    expect(session.sim.worldFlags.has('flag_chosen_starter')).toBe(true);
    expect(session.sim.inventory.aether_orb).toBe(5);

    // Enter East Gate -> emits portal_triggered to emerald_meadow
    session.sim.setPlayerPositionPx(39 * ts + 8, 14 * ts + 8, 'right');
    const portalEvents = session.sim.step(1 / 60, {
      moveX: 1,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: false
    });
    expect(portalEvents.some((e) => e.type === 'portal_triggered')).toBe(true);

    // Switch directly to glowshroom_woods and test floor_switch
    session.switchToMap('glowshroom_woods', 15, 7, 'up');
    // Stream tile (18, 10) must start as WATER
    expect(session.sim.map.layers.collision[10 * session.sim.map.width + 18]).toBe(CollisionType.WATER);

    const swEvents = session.tick(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: false,
      settingsPressed: false
    });
    expect(swEvents.some((e) => e.type === 'floor_switch_activated')).toBe(true);
    expect(session.sim.worldFlags.has('flag_glowwood_bridge_a_open')).toBe(true);
    expect(session.sim.map.layers.collision[10 * session.sim.map.width + 18]).toBe(
      CollisionType.WALKABLE
    );

    // Leaving to traveler_campfire and coming back keeps bridge open
    session.switchToMap('traveler_campfire', 12, 11, 'down');
    session.switchToMap('glowshroom_woods', 17, 10, 'right');
    expect(session.sim.map.layers.collision[10 * session.sim.map.width + 18]).toBe(
      CollisionType.WALKABLE
    );
  });

  it('TC-S4-05: QuestTracker advances through mq_01 -> mq_02 -> mq_03', () => {
    const tracker = new QuestTracker();
    const flags = new Set<string>();
    expect(tracker.getActiveObjective(flags)?.quest.id).toBe('mq_01_first_partner');

    flags.add('flag_chosen_starter');
    expect(tracker.getActiveObjective(flags)?.quest.id).toBe('mq_02_meadow_and_woods');

    flags.add('flag_glowwood_bridge_a_open');
    expect(tracker.getActiveObjective(flags)?.quest.id).toBe('mq_03_sylvan_shrine');

    flags.add('flag_badge_forest');
    expect(tracker.getActiveObjective(flags)?.quest.id).toBe('mq_04_tidal_bridge');
    expect(tracker.getActiveAndCompletedIds(flags).completedQuestIds).toEqual(
      expect.arrayContaining(['mq_01_first_partner', 'mq_02_meadow_and_woods', 'mq_03_sylvan_shrine'])
    );
  });

  it('TC-S4-06, TC-S4-07 & TC-S4-08: defeats Sylva boss for Sylvan Seal, preserves mapId/bridge/flags in SaveDataV1 & keeps domain pure', async () => {
    const { GameSessionController } = await import('../../src/app/gameSession');
    const { MemorySaveStorage } = await import('../../src/app/saveStorage');

    const storage = new MemorySaveStorage();
    const session = new GameSessionController('vi', storage);
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);
    session.chooseStarter('pyrokit');

    // Travel to glowshroom_woods, flip switch, save to Slot 1
    session.switchToMap('glowshroom_woods', 15, 7, 'down');
    session.tick(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: false,
      settingsPressed: false
    });

    // Head to sylvan_shrine and interact with Leader Sylva at (17, 10)
    session.switchToMap('sylvan_shrine', 16, 10, 'right');
    const evs = session.tick(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: true,
      settingsPressed: false
    });
    expect(evs.some((e) => e.type === 'trainer_battle_requested')).toBe(true);
    expect(session.getScreen()).toBe('battle');
    expect(session.battle!.isTrainerBattle).toBe(true);

    // Capturing & running must be blocked (BR-04)
    expect(session.battle!.chooseRun()).toBe(false);
    expect(session.battle!.chooseCaptureOrb('aether_orb', session.sim.inventory).blockedByTrainerRule).toBe(
      true
    );

    // Defeat all 3 of Sylva's creatures
    for (let k = 0; k < 3; k++) {
      session.battle!.enemy.hp = 1;
      session.battle!.chooseMove(0);
      session.triggerBattleTiming();
    }
    expect(session.battle!.phase).toBe('victory');
    session.finishBattle();

    expect(session.getScreen()).toBe('overworld');
    expect(session.defeatedTrainers.has('npc_leader_sylva')).toBe(true);
    expect(session.sim.worldFlags.has('flag_badge_forest')).toBe(true);
    expect(session.sim.inventory.sylvan_seal).toBe(1);
    expect(session.shrineSeals.has('sylvan_seal')).toBe(true);

    // Save in sylvan_shrine & restore into fresh controller -> preserves mapId & sylvan_seal
    expect(session.saveToSlot('slot_1')).toBe(true);
    const json = session.exportSaveJson();
    const s2 = new GameSessionController('vi', new MemorySaveStorage());
    expect(s2.importSaveJson(json).ok).toBe(true);
    expect(s2.sim.map.id).toBe('sylvan_shrine');
    expect(s2.shrineSeals.has('sylvan_seal')).toBe(true);
    expect(s2.defeatedTrainers.has('npc_leader_sylva')).toBe(true);

    // Pure domain guard
    const domainDir = path.resolve(process.cwd(), 'src/domain');
    for (const file of fs.readdirSync(domainDir).filter((f) => f.endsWith('.ts'))) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      expect(content).not.toMatch(/from\s+['"]\.\.\/(engine|app|ui)\//);
      expect(content).not.toMatch(/localStorage|window\.|document\./);
    }
  });
});
