import { describe, expect, test } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import {
  ELEMENT_FIELD_SKILL_MAP,
  canUseFieldSkillOnObstacle,
  getMissingElementHintKey
} from '../../src/domain/fieldSkills';
import { loadPart1WorldBundle, validateWorldMapsBundle } from '../../src/domain/mapRegistry';
import { OverworldSimulation } from '../../src/domain/overworldSim';
import { RoamingCreatureSystem } from '../../src/domain/roamingCreatures';
import { parseAndValidateSaveJson } from '../../src/domain/saveSystem';
import { CollisionType, type ElementType, type MapInteractiveObject } from '../../src/domain/types';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

function makeIdleInput(extra?: Partial<{ interactPressed: boolean; fieldSkillPressed: boolean }>) {
  return {
    moveX: 0,
    moveY: 0,
    dash: false,
    jumpPressed: false,
    interactPressed: false,
    fieldSkillPressed: false,
    settingsPressed: false,
    ...extra
  };
}

describe('Slice 7 — Field Skills & Visible Roaming Creatures', () => {
  test('TC-S7-01: FieldSkillSystem maps all 6 elements, clears obstacle only with matching party element & persists', () => {
    const elements: ElementType[] = ['fire', 'water', 'grass', 'electric', 'earth', 'aether'];
    for (const el of elements) {
      expect(ELEMENT_FIELD_SKILL_MAP[el]).toBeDefined();
      expect(ELEMENT_FIELD_SKILL_MAP[el].supportedObstacles.length).toBeGreaterThanOrEqual(1);
    }

    const bundle = loadPart1WorldBundle();
    const meadow = bundle.maps['emerald_meadow'];
    const obstacle: MapInteractiveObject = {
      uid: 'test_thorn_bush',
      mapId: 'emerald_meadow',
      type: 'field_obstacle',
      obstacleKind: 'thorn_bush',
      requiredElement: 'fire',
      x: 10,
      y: 10,
      persistent: true,
      setsWorldFlag: 'flag_test_thorn_cleared',
      reward: { itemId: 'honey_berry', quantity: 2, coins: 40 },
      unlockTiles: [{ x: 10, y: 10, newGroundTile: 2, newCollision: CollisionType.WALKABLE }]
    };

    expect(canUseFieldSkillOnObstacle(new Set<ElementType>(['water']), obstacle)).toBe(false);
    expect(canUseFieldSkillOnObstacle(new Set<ElementType>(['fire']), obstacle)).toBe(true);
    expect(getMissingElementHintKey('fire')).toBe('field_skill.missing_fire');

    const mapCopy = structuredClone(meadow);
    mapCopy.layers.collision[10 * mapCopy.width + 10] = CollisionType.SOLID;
    const sim = new OverworldSimulation(mapCopy, [obstacle]);

    // Missing Fire element -> emits field_skill_missing_element, keeps obstacle SOLID
    sim.setPartyElements(['water']);
    sim.setPlayerPositionPx(10 * 16 + 8, 11 * 16 + 4, 'up');
    const failEvents = sim.step(0.016, makeIdleInput({ fieldSkillPressed: true }));
    expect(failEvents.some((e) => e.type === 'field_skill_missing_element')).toBe(true);
    expect(sim.map.layers.collision[10 * sim.map.width + 10]).toBe(CollisionType.SOLID);
    sim.dialogue.close();

    // With Fire element -> clears obstacle, opens tile, grants reward, persists via SaveDataV1
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.45);
    session.tick(0.45);
    session.chooseStarter('pyrokit'); // Fire element

    const realObstacle = bundle.mapItems.mapObjects.find(
      (o) => o.mapId === 'emerald_meadow' && o.type === 'field_obstacle' && o.requiredElement === 'fire'
    );
    expect(realObstacle).toBeDefined();

    session.switchToMap('emerald_meadow', realObstacle!.x, realObstacle!.y + 1, 'up');
    const coinsBefore = session.sim.coins;
    const evs = session.tick(0.016, makeIdleInput({ fieldSkillPressed: true }));
    expect(evs.some((e) => e.type === 'field_skill_used' && e.uid === realObstacle!.uid)).toBe(true);
    expect(session.sim.coins).toBeGreaterThan(coinsBefore);
    expect(session.getOpenedBlockUids()).toContain(realObstacle!.uid);

    // Export / Import preserves cleared obstacle
    const savedJson = session.exportSaveJson();
    const validated = parseAndValidateSaveJson(savedJson);
    expect(validated.valid).toBe(true);
    const session2 = new GameSessionController('vi', new MemorySaveStorage());
    session2.importSaveJson(savedJson);
    expect(session2.getOpenedBlockUids()).toContain(realObstacle!.uid);
  });

  test('TC-S7-02: RoamingCreatureSystem spawns visible creatures on encounter maps & suppresses random tall-grass popups', () => {
    const bundle = loadPart1WorldBundle();
    const meadow = bundle.maps['emerald_meadow'];

    const roaming = new RoamingCreatureSystem(meadow, bundle.mapItems.mapObjects);
    const list = roaming.getStates();
    expect(list.length).toBeGreaterThanOrEqual(3);

    // Every spawned roaming creature stands on WALKABLE or TALL_GRASS
    for (const c of list) {
      const tx = Math.floor(c.x / meadow.tileSize);
      const ty = Math.floor(c.y / meadow.tileSize);
      const col = meadow.layers.collision[ty * meadow.width + tx];
      expect([CollisionType.WALKABLE, CollisionType.TALL_GRASS]).toContain(col);
      expect(['gentle', 'corrupted']).toContain(c.temperament);
    }

    // Step movements smoothly without NaN or escaping solid bounds
    roaming.step(1.2);
    for (const c of roaming.getStates()) {
      expect(Number.isFinite(c.x)).toBe(true);
      expect(Number.isFinite(c.y)).toBe(true);
    }

    // Walking in tall grass on a map with roaming active does NOT trigger random blind encounters
    const sim = new OverworldSimulation(meadow, bundle.mapItems.mapObjects);
    sim.setRoamingActive(true);
    const grassIdx = meadow.layers.collision.findIndex((c) => c === CollisionType.TALL_GRASS);
    expect(grassIdx).toBeGreaterThanOrEqual(0);
    const gx = grassIdx % meadow.width;
    const gy = Math.floor(grassIdx / meadow.width);
    sim.setPlayerPositionPx(gx * 16 + 8, gy * 16 + 8, 'right');

    const originalRandom = Math.random;
    Math.random = () => 0.1;
    try {
      let randomEncounterCount = 0;
      for (let i = 0; i < 40; i++) {
        const evs = sim.step(0.05, {
          moveX: 0.2,
          moveY: 0,
          dash: false,
          jumpPressed: false,
          interactPressed: false
        });
        if (evs.some((e) => e.type === 'wild_encounter')) {
          randomEncounterCount += 1;
        }
      }
      expect(randomEncounterCount).toBe(0);
    } finally {
      Math.random = originalRandom;
    }
  });

  test('TC-S7-03: Gentle roaming creature opens calm interaction while Corrupted triggers battle', () => {
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.45);
    session.tick(0.45);
    session.switchToMap('emerald_meadow', 12, 10, 'right');

    const gentle = session.roaming.getStates().find((c) => c.temperament === 'gentle');
    expect(gentle).toBeDefined();
    session.sim.setPlayerPositionPx(gentle!.x - 14, gentle!.y, 'right');
    const gentleEvents = session.tick(0.016, makeIdleInput({ interactPressed: true }));
    expect(gentleEvents.some((e) => e.type === 'roaming_creature_interacted')).toBe(true);
    expect(session.getScreen()).toBe('overworld');
    session.closeBefriendModal();
    session.sim.dialogue.close();

    session.tick(0.4);
    session.tick(0.4);
    const corrupted = session.roaming.getStates().find((c) => c.temperament === 'corrupted');
    expect(corrupted).toBeDefined();
    session.sim.setPlayerPositionPx(corrupted!.x, corrupted!.y, 'right');
    const corruptEvents = session.tick(0.016, makeIdleInput());
    expect(corruptEvents.some((e) => e.type === 'roaming_corrupted_encounter')).toBe(true);
    expect(session.getScreen()).toBe('battle');
    expect(session.battle?.enemy.speciesId).toBe(corrupted!.speciesId);
  });

  test('TC-S7-04: Full Part 1 world bundle with Slice 7 field_obstacles & i18n keys passes strict validation', () => {
    const bundle = loadPart1WorldBundle();
    const obstacles = bundle.mapItems.mapObjects.filter((o) => o.type === 'field_obstacle');
    expect(obstacles.length).toBeGreaterThanOrEqual(5);
    const report = validateWorldMapsBundle(bundle, viDict, enDict);
    expect(report.errors).toEqual([]);
    expect(report.valid).toBe(true);
  });
});
