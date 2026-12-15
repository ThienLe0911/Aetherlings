import { describe, expect, test } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import { loadPart1WorldBundle, validateWorldMapsBundle } from '../../src/domain/mapRegistry';
import { QuestTracker } from '../../src/domain/questEngine';
import { parseAndValidateSaveJson } from '../../src/domain/saveSystem';
import { CollisionType } from '../../src/domain/types';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

function makeIdleInput() {
  return {
    moveX: 0,
    moveY: 0,
    dash: false,
    jumpPressed: false,
    interactPressed: false,
    settingsPressed: false
  };
}

function makeOverworldSession(): GameSessionController {
  const session = new GameSessionController('vi', new MemorySaveStorage());
  session.startNewJourney();
  session.tick(0.4);
  session.tick(0.4);
  return session;
}

function winTrainerQuickly(session: GameSessionController): void {
  const battle = session.battle!;
  expect(battle).not.toBeNull();
  for (let i = 0; i < 6 && battle.phase !== 'victory'; i++) {
    const enemy = battle.enemy;
    if (!enemy) break;
    enemy.hp = 0;
    battle.chooseBasicStrike();
    battle.submitActionTiming(true);
  }
  expect(battle.phase).toBe('victory');
  session.finishBattle();
}

describe('Slice 6 — Act 3: Sky Hot Spring, Storm Summit, Part 1 Finale & Northern Astral Gate', () => {
  test('TC-S6-01: Part 1 bundle loads all 11 maps through Northern Astral Gate & passes validation cleanly', () => {
    const bundle = loadPart1WorldBundle();
    expect(Object.keys(bundle.maps)).toEqual(
      expect.arrayContaining([
        'starter_village',
        'emerald_meadow',
        'traveler_campfire',
        'glowshroom_woods',
        'sylvan_shrine',
        'harbor_town',
        'cliffside_coast',
        'tidal_grotto_shrine',
        'sky_hotspring_haven',
        'storm_summit_sanctum',
        'northern_astral_gate'
      ])
    );

    const report = validateWorldMapsBundle(bundle, viDict, enDict);
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
  });

  test('TC-S6-02: Tidal Shrine east portal gates on flag_badge_tidal, Hot Spring heals & Crystal Altar summons #023 Crystag', () => {
    const bundle = loadPart1WorldBundle();
    const session = makeOverworldSession();

    const tidal = bundle.maps['tidal_grotto_shrine'];
    const eastPortal = tidal.portals.find((p) => p.id === 'tidal_to_hotspring');
    expect(eastPortal).toBeDefined();
    expect(eastPortal?.requiredFlag).toBe('flag_badge_tidal');

    session.switchToMap('tidal_grotto_shrine', eastPortal!.x, eastPortal!.y, 'right');
    const blocked = session.tick(0.016, makeIdleInput());
    expect(blocked.some((e) => e.type === 'portal_blocked')).toBe(true);
    session.sim.dialogue.close();

    session.sim.worldFlags.add('flag_badge_tidal');
    session.sim.setPlayerPositionPx((eastPortal!.x + 0.5) * 16, (eastPortal!.y + 0.5) * 16, 'right');
    const opened = session.tick(0.016, makeIdleInput());
    expect(
      opened.some((e) => e.type === 'portal_triggered' && e.portal.targetMapId === 'sky_hotspring_haven')
    ).toBe(true);
    session.tick(0.6);
    expect(session.sim.map.id).toBe('sky_hotspring_haven');

    // Hot spring rest heals 100% HP/STA & updates respawn
    const lead = session.roster.party[0];
    lead.hp = 3;
    lead.stamina = 0;
    const bench = bundle.mapItems.mapObjects.find(
      (o) => o.mapId === 'sky_hotspring_haven' && (o.type === 'rest_bench' || o.type === 'rest_campfire')
    );
    expect(bench).toBeDefined();
    session.sim.setPlayerPositionPx(bench!.x * 16 + 8, (bench!.y + 1) * 16 + 4, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(lead.hp).toBe(lead.maxHp);
    expect(session.lastHavenRespawn.mapId).toBe('sky_hotspring_haven');
    session.sim.dialogue.close();

    // Crystal Altar summons wild #023 Crystag Lv.21
    const altar = bundle.mapItems.mapObjects.find(
      (o) => o.mapId === 'sky_hotspring_haven' && o.type === 'crystal_altar'
    );
    expect(altar).toBeDefined();
    session.sim.setPlayerPositionPx(altar!.x * 16 + 8, (altar!.y + 1) * 16 + 4, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.getScreen()).toBe('battle');
    expect(session.battle?.isTrainerBattle).toBe(false);
    expect(session.battle?.enemy.speciesId).toBe('crystag');
    expect(session.sim.worldFlags.has('flag_crystag_awakened')).toBe(true);
  });

  test('TC-S6-03 & TC-S6-04: Storm Summit 2-switch bridge, Leader Volt, gated Finale Boss Aetherion & Victory Hall of Fame', () => {
    const bundle = loadPart1WorldBundle();
    const session = makeOverworldSession();
    session.switchToMap('storm_summit_sanctum', 3, 13, 'right');

    const gate = bundle.mapItems.mapObjects.find(
      (o) => o.mapId === 'storm_summit_sanctum' && o.type === 'puzzle_gate'
    );
    expect(gate).toBeDefined();
    const bridgeTile = gate!.unlockTiles![0];
    expect(session.sim.map.layers.collision[bridgeTile.y * session.sim.map.width + bridgeTile.x]).not.toBe(
      CollisionType.WALKABLE
    );

    const switches = bundle.mapItems.mapObjects.filter(
      (o) => o.mapId === 'storm_summit_sanctum' && o.type === 'floor_switch'
    );
    expect(switches.length).toBe(2);

    // Step switch 1 -> bridge still locked; step switch 2 -> bridge opens
    session.sim.setPlayerPositionPx(switches[0].x * 16 + 8, switches[0].y * 16 + 8, 'up');
    session.tick(0.016, makeIdleInput());
    session.sim.dialogue.close();
    expect(session.sim.worldFlags.has('flag_storm_bridge_open')).toBe(false);

    session.sim.setPlayerPositionPx(switches[1].x * 16 + 8, switches[1].y * 16 + 8, 'up');
    session.tick(0.016, makeIdleInput());
    session.sim.dialogue.close();
    expect(session.sim.worldFlags.has('flag_storm_bridge_open')).toBe(true);
    expect(session.sim.map.layers.collision[bridgeTile.y * session.sim.map.width + bridgeTile.x]).toBe(
      CollisionType.WALKABLE
    );

    // Cannot challenge Finale Boss Aetherion before defeating Volt (flag_badge_storm)
    const aetherionNpc = bundle.maps['storm_summit_sanctum'].npcs.find((n) => n.id === 'npc_boss_aetherion');
    expect(aetherionNpc).toBeDefined();
    session.sim.setPlayerPositionPx(aetherionNpc!.x * 16 + 8, (aetherionNpc!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.getScreen()).toBe('overworld');
    expect(session.sim.dialogue.isOpen()).toBe(true);
    session.sim.dialogue.close();

    // Challenge & defeat Leader Volt -> receives storm_seal + flag_badge_storm
    const voltNpc = bundle.maps['storm_summit_sanctum'].npcs.find((n) => n.id === 'npc_leader_volt');
    expect(voltNpc).toBeDefined();
    session.sim.setPlayerPositionPx(voltNpc!.x * 16 + 8, (voltNpc!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.getScreen()).toBe('battle');
    winTrainerQuickly(session);
    expect(session.sim.worldFlags.has('flag_badge_storm')).toBe(true);
    expect(session.sim.inventory.storm_seal).toBe(1);
    expect(session.shrineSeals.has('storm_seal')).toBe(true);

    // Now challenge & defeat Part 1 Finale Boss Aetherion -> opens Victory Modal & sets expansionHooks.part1Cleared!
    session.sim.setPlayerPositionPx(aetherionNpc!.x * 16 + 8, (aetherionNpc!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.getScreen()).toBe('battle');
    winTrainerQuickly(session);
    expect(session.sim.worldFlags.has('flag_part1_cleared')).toBe(true);
    expect(session.expansionHooks.part1Cleared).toBe(true);
    expect(session.isVictoryModalOpen()).toBe(true);
  });

  test('TC-S6-05: Northern Astral Gate monument sets expansionHooks, allows wild #024 Aetherion & exports cleanly', () => {
    const bundle = loadPart1WorldBundle();
    const session = makeOverworldSession();
    session.sim.worldFlags.add('flag_part1_cleared');
    session.expansionHooks.part1Cleared = true;

    const gateMap = bundle.maps['northern_astral_gate'];
    expect(gateMap.encounterTable?.some((e) => e.speciesId === 'aetherion')).toBe(true);

    session.switchToMap('northern_astral_gate', 12, 10, 'up');
    const monument = bundle.mapItems.mapObjects.find(
      (o) => o.mapId === 'northern_astral_gate' && o.type === 'astral_monument'
    );
    expect(monument).toBeDefined();

    session.sim.setPlayerPositionPx(monument!.x * 16 + 8, (monument!.y + 1) * 16 + 2, 'up');
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.expansionHooks.northernAstralGateInspected).toBe(true);
    expect(session.expansionHooks.astralRelicShards).toContain('astral_shard_north');
    session.sim.dialogue.close();

    // Re-inspecting does not duplicate astral_shard_north
    session.tick(0.016, { ...makeIdleInput(), interactPressed: true });
    expect(session.expansionHooks.astralRelicShards.filter((s) => s === 'astral_shard_north')).toHaveLength(1);

    // Export -> Parse/Validate -> Import preserves Part 2 hooks cleanly
    const json = session.exportSaveJson();
    const parsed = parseAndValidateSaveJson(json);
    expect(parsed.valid).toBe(true);
    if (parsed.valid) {
      expect(parsed.data.expansionHooks.part1Cleared).toBe(true);
      expect(parsed.data.expansionHooks.northernAstralGateInspected).toBe(true);
      expect(parsed.data.expansionHooks.astralRelicShards).toContain('astral_shard_north');
    }

    // QuestTracker tracks mq_06 -> mq_07 -> mq_08 cleanly
    const tracker = new QuestTracker();
    const f = new Set([
      'flag_chosen_starter',
      'flag_glowwood_bridge_a_open',
      'flag_badge_forest',
      'flag_tidal_bridge_open',
      'flag_badge_tidal'
    ]);
    expect(tracker.getActiveObjective(f)?.quest.id).toBe('mq_06_storm_summit');
    f.add('flag_badge_storm');
    expect(tracker.getActiveObjective(f)?.quest.id).toBe('mq_07_part1_finale');
    f.add('flag_part1_cleared');
    expect(tracker.getActiveObjective(f)?.quest.id).toBe('mq_08_astral_gate_epilogue');
    f.add('flag_northern_astral_gate_inspected');
    expect(tracker.getActiveObjective(f)).toBeNull();
  });
});
