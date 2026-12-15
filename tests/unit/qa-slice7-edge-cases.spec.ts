import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { MemorySaveStorage } from '../../src/app/saveStorage';
import {
  ELEMENT_FIELD_SKILL_MAP,
  canUseFieldSkillOnObstacle,
  getMissingElementHintKey,
  resolveObstacleRequiredElement
} from '../../src/domain/fieldSkills';
import { loadPart1WorldBundle, validateWorldMapsBundle } from '../../src/domain/mapRegistry';
import { OverworldSimulation } from '../../src/domain/overworldSim';
import { RoamingCreatureSystem } from '../../src/domain/roamingCreatures';
import { parseAndValidateSaveJson } from '../../src/domain/saveSystem';
import {
  CollisionType,
  type ElementType,
  type FieldObstacleKind,
  type MapConfig,
  type MapInteractiveObject
} from '../../src/domain/types';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

const ALL_ELEMENTS: readonly ElementType[] = [
  'fire',
  'water',
  'grass',
  'electric',
  'earth',
  'aether'
];

const ALL_OBSTACLE_KINDS: readonly FieldObstacleKind[] = [
  'thorn_bush',
  'ancient_brazier',
  'tide_barrier',
  'dry_sprout',
  'vine_gap',
  'volt_relay',
  'buried_mound',
  'mist_veil'
];

function makeInput(
  extra?: Partial<{
    moveX: number;
    moveY: number;
    dash: boolean;
    jumpPressed: boolean;
    interactPressed: boolean;
    fieldSkillPressed: boolean;
    settingsPressed: boolean;
  }>
) {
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

function findAdjacentStandingSpot(
  map: MapConfig,
  ox: number,
  oy: number
): { tx: number; ty: number; facing: 'up' | 'down' | 'left' | 'right' } {
  const candidates: Array<{
    dx: number;
    dy: number;
    facing: 'up' | 'down' | 'left' | 'right';
  }> = [
    { dx: 0, dy: 1, facing: 'up' },
    { dx: 0, dy: -1, facing: 'down' },
    { dx: 1, dy: 0, facing: 'left' },
    { dx: -1, dy: 0, facing: 'right' }
  ];
  for (const c of candidates) {
    const tx = ox + c.dx;
    const ty = oy + c.dy;
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
    const col = map.layers.collision[ty * map.width + tx];
    if (col === CollisionType.WALKABLE || col === CollisionType.TALL_GRASS) {
      return { tx, ty, facing: c.facing };
    }
  }
  return { tx: ox, ty: Math.min(map.height - 1, oy + 1), facing: 'up' };
}

describe('Independent QA Edge & Negative Cases — Slice 7 (AC-S7-01..AC-S7-05)', () => {
  it('TC-QA-S7-01 (AC-S7-01): verifies all 6 elements & 6 real field_obstacles in map-items.config.json (success opens SOLID->WALKABLE + grants reward; missing/wrong-5-element party cleanly rejected)', () => {
    const bundle = loadPart1WorldBundle();
    const realObstacles = bundle.mapItems.mapObjects.filter(
      (o) => o.type === 'field_obstacle'
    );

    // Must cover all 6 elements in actual config data
    const coveredElements = new Set(realObstacles.map((o) => o.requiredElement));
    for (const el of ALL_ELEMENTS) {
      expect(coveredElements.has(el), `Missing real field_obstacle for element '${el}'`).toBe(
        true
      );
    }

    // Verify all 8 FieldObstacleKind mappings & fallback resolution when requiredElement is omitted
    const mappedKinds = new Set<FieldObstacleKind>();
    for (const el of ALL_ELEMENTS) {
      for (const kind of ELEMENT_FIELD_SKILL_MAP[el].supportedObstacles) {
        mappedKinds.add(kind);
        expect(resolveObstacleRequiredElement({ obstacleKind: kind })).toBe(el);
        expect(canUseFieldSkillOnObstacle(new Set<ElementType>([el]), { obstacleKind: kind })).toBe(
          true
        );
        const otherElements = ALL_ELEMENTS.filter((e) => e !== el);
        expect(
          canUseFieldSkillOnObstacle(new Set<ElementType>(otherElements), {
            obstacleKind: kind
          })
        ).toBe(false);
      }
    }
    expect(Array.from(mappedKinds).sort()).toEqual([...ALL_OBSTACLE_KINDS].sort());

    // Test every real field_obstacle in map-items.config.json
    for (const obstacle of realObstacles) {
      const reqEl = resolveObstacleRequiredElement(obstacle);
      const mapCopy = structuredClone(bundle.maps[obstacle.mapId]);
      expect(mapCopy, `Missing map '${obstacle.mapId}'`).toBeDefined();

      const sim = new OverworldSimulation(mapCopy, bundle.mapItems.mapObjects);
      const tileIdx = obstacle.y * sim.map.width + obstacle.x;
      expect(sim.map.layers.collision[tileIdx]).toBe(CollisionType.SOLID);

      const spot = findAdjacentStandingSpot(sim.map, obstacle.x, obstacle.y);
      const px = spot.tx * sim.map.tileSize + sim.map.tileSize * 0.5;
      const py = spot.ty * sim.map.tileSize + sim.map.tileSize * 0.5;

      // 1) Negative case: empty party elements -> rejected cleanly
      sim.setPartyElements([]);
      sim.setPlayerPositionPx(px, py, spot.facing);
      const coinsBeforeEmpty = sim.coins;
      const itemId = obstacle.reward?.itemId;
      const itemBeforeEmpty = itemId ? sim.inventory[itemId] ?? 0 : 0;

      const emptyFailEvents = sim.step(0.016, makeInput({ fieldSkillPressed: true }));
      expect(
        emptyFailEvents.some(
          (e) =>
            e.type === 'field_skill_missing_element' &&
            e.uid === obstacle.uid &&
            e.requiredElement === reqEl
        )
      ).toBe(true);
      expect(sim.dialogue.isOpen()).toBe(true);
      expect(sim.dialogue.getCurrentLineKey()).toBe(getMissingElementHintKey(reqEl));
      expect(sim.coins).toBe(coinsBeforeEmpty);
      if (itemId) expect(sim.inventory[itemId] ?? 0).toBe(itemBeforeEmpty);
      expect(sim.map.layers.collision[tileIdx]).toBe(CollisionType.SOLID);
      expect(sim.globalOpenedObjects.has(obstacle.uid)).toBe(false);
      if (obstacle.setsWorldFlag) expect(sim.worldFlags.has(obstacle.setsWorldFlag)).toBe(false);
      sim.dialogue.close();

      // 2) Negative case: party has ALL OTHER 5 elements (every element except requiredElement) via Interact (E)
      const wrongFiveElements = ALL_ELEMENTS.filter((e) => e !== reqEl);
      sim.setPartyElements(wrongFiveElements);
      sim.setPlayerPositionPx(px, py, spot.facing);
      const wrongEvents = sim.step(0.016, makeInput({ interactPressed: true }));
      expect(
        wrongEvents.some(
          (e) =>
            e.type === 'field_skill_missing_element' &&
            e.uid === obstacle.uid &&
            e.requiredElement === reqEl
        )
      ).toBe(true);
      expect(sim.coins).toBe(coinsBeforeEmpty);
      if (itemId) expect(sim.inventory[itemId] ?? 0).toBe(itemBeforeEmpty);
      expect(sim.map.layers.collision[tileIdx]).toBe(CollisionType.SOLID);
      expect(sim.globalOpenedObjects.has(obstacle.uid)).toBe(false);
      sim.dialogue.close();

      // 3) Negative edge case: pressing F far away from any obstacle does nothing
      sim.setPartyElements([reqEl]);
      sim.setPlayerPositionPx(
        sim.map.spawn.x * sim.map.tileSize + 8,
        sim.map.spawn.y * sim.map.tileSize + 8,
        'down'
      );
      const farEvents = sim.step(0.016, makeInput({ fieldSkillPressed: true }));
      expect(farEvents.some((e) => e.type === 'field_skill_used')).toBe(false);
      expect(farEvents.some((e) => e.type === 'field_skill_missing_element')).toBe(false);

      // 4) Positive case: party contains the matching requiredElement -> opens obstacle, transitions SOLID -> WALKABLE, grants reward
      sim.setPlayerPositionPx(px, py, spot.facing);
      const coinsBeforeOk = sim.coins;
      const itemBeforeOk = itemId ? sim.inventory[itemId] ?? 0 : 0;

      const okEvents = sim.step(0.016, makeInput({ fieldSkillPressed: true }));
      expect(
        okEvents.some(
          (e) =>
            e.type === 'field_skill_used' &&
            e.uid === obstacle.uid &&
            e.element === reqEl &&
            e.obstacleKind === obstacle.obstacleKind
        )
      ).toBe(true);
      expect(sim.dialogue.isOpen()).toBe(true);
      expect(sim.dialogue.getCurrentLineKey()).toBe(
        ELEMENT_FIELD_SKILL_MAP[reqEl].successDialogueKey
      );
      expect(sim.globalOpenedObjects.has(obstacle.uid)).toBe(true);
      if (obstacle.setsWorldFlag) expect(sim.worldFlags.has(obstacle.setsWorldFlag)).toBe(true);
      expect(sim.map.layers.collision[tileIdx]).toBe(CollisionType.WALKABLE);
      if (obstacle.unlockTiles && obstacle.unlockTiles.length > 0) {
        const ut = obstacle.unlockTiles[0];
        expect(sim.map.layers.ground[ut.y * sim.map.width + ut.x]).toBe(ut.newGroundTile);
      }
      if (obstacle.reward) {
        expect(sim.coins).toBe(coinsBeforeOk + obstacle.reward.coins);
        expect(sim.inventory[obstacle.reward.itemId]).toBe(itemBeforeOk + obstacle.reward.quantity);
      }
      sim.dialogue.close();

      // 5) Re-interacting on an already-opened obstacle must NOT grant duplicate rewards
      const coinsAfterOk = sim.coins;
      const itemAfterOk = itemId ? sim.inventory[itemId] ?? 0 : 0;
      const repeatF = sim.step(0.016, makeInput({ fieldSkillPressed: true }));
      const repeatE = sim.step(0.016, makeInput({ interactPressed: true }));
      expect(repeatF.some((e) => e.type === 'field_skill_used')).toBe(false);
      expect(repeatE.some((e) => e.type === 'field_skill_used')).toBe(false);
      expect(sim.coins).toBe(coinsAfterOk);
      if (itemId) expect(sim.inventory[itemId] ?? 0).toBe(itemAfterOk);
    }
  });

  it('TC-QA-S7-02 (AC-S7-01): Save/Load JSON Export/Import preserves opened field_obstacles across map switches & prevents duplicate rewards', () => {
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.45);
    session.tick(0.45);

    // Choose Fire starter pyrokit & verify real obstacle in emerald_meadow
    session.chooseStarter('pyrokit');
    const meadowObs = session.worldBundle.mapItems.mapObjects.find(
      (o) => o.uid === 'meadow_thorn_bush'
    )!;
    expect(meadowObs).toBeDefined();

    // Switch to emerald_meadow, verify SOLID initially, then clear with Fire
    session.switchToMap('emerald_meadow', meadowObs.x, meadowObs.y + 1, 'up');
    const tileIdx = meadowObs.y * session.sim.map.width + meadowObs.x;
    expect(session.sim.map.layers.collision[tileIdx]).toBe(CollisionType.SOLID);

    const coinsBefore = session.sim.coins;
    const berriesBefore = session.sim.inventory['honey_berry'] ?? 0;

    const clearEvents = session.tick(0.016, makeInput({ fieldSkillPressed: true }));
    expect(clearEvents.some((e) => e.type === 'field_skill_used' && e.uid === meadowObs.uid)).toBe(
      true
    );
    expect(session.sim.coins).toBe(coinsBefore + meadowObs.reward!.coins);
    expect(session.sim.inventory['honey_berry']).toBe(berriesBefore + meadowObs.reward!.quantity);
    expect(session.sim.map.layers.collision[tileIdx]).toBe(CollisionType.WALKABLE);
    session.sim.dialogue.close();

    // Export JSON, validate schema, and import into a brand-new GameSessionController
    const exportedJson = session.exportSaveJson();
    const validation = parseAndValidateSaveJson(exportedJson);
    expect(validation.valid).toBe(true);

    const loadedSession = new GameSessionController('en', new MemorySaveStorage());
    const importRes = loadedSession.importSaveJson(exportedJson);
    expect(importRes.ok).toBe(true);
    expect(importRes.errors).toEqual([]);

    // Map loaded directly from Save: obstacle remains opened & WALKABLE (not reverted to SOLID)
    expect(loadedSession.sim.map.id).toBe('emerald_meadow');
    expect(loadedSession.getOpenedBlockUids()).toContain(meadowObs.uid);
    expect(loadedSession.sim.worldFlags.has(meadowObs.setsWorldFlag!)).toBe(true);
    expect(loadedSession.sim.map.layers.collision[tileIdx]).toBe(CollisionType.WALKABLE);
    const runtimeObj = loadedSession.sim.objects.find((o) => o.config.uid === meadowObs.uid);
    expect(runtimeObj?.opened).toBe(true);

    // Switch away to starter_village and back to emerald_meadow -> still opened & WALKABLE
    loadedSession.switchToMap('starter_village');
    loadedSession.switchToMap('emerald_meadow', meadowObs.x, meadowObs.y + 1, 'up');
    expect(loadedSession.sim.map.layers.collision[tileIdx]).toBe(CollisionType.WALKABLE);
    expect(loadedSession.sim.objects.find((o) => o.config.uid === meadowObs.uid)?.opened).toBe(
      true
    );

    // Try triggering field skill (F) & interact (E) again -> NO duplicate rewards or events
    const coinsAfterLoad = loadedSession.sim.coins;
    const berriesAfterLoad = loadedSession.sim.inventory['honey_berry'] ?? 0;
    const retryF = loadedSession.tick(0.016, makeInput({ fieldSkillPressed: true }));
    const retryE = loadedSession.tick(0.016, makeInput({ interactPressed: true }));
    expect(retryF.some((e) => e.type === 'field_skill_used')).toBe(false);
    expect(retryE.some((e) => e.type === 'field_skill_used')).toBe(false);
    expect(loadedSession.sim.coins).toBe(coinsAfterLoad);
    expect(loadedSession.sim.inventory['honey_berry']).toBe(berriesAfterLoad);
  });

  it('TC-QA-S7-03 (AC-S7-02, AC-S7-03): RoamingCreatureSystem on ALL encounterTable maps avoids spawn/portals, stays inside bounds over 2000 steps, and removeCreature prevents repeat corrupted battle', () => {
    const bundle = loadPart1WorldBundle();
    const encounterMaps = Object.values(bundle.maps).filter(
      (m) => Array.isArray(m.encounterTable) && m.encounterTable.length > 0
    );
    expect(encounterMaps.length).toBeGreaterThanOrEqual(4);

    for (const map of encounterMaps) {
      const roaming = new RoamingCreatureSystem(map, bundle.mapItems.mapObjects);
      const initialStates = roaming.getStates();
      expect(initialStates.length, `Expected >= 3 roaming creatures on '${map.id}'`).toBeGreaterThanOrEqual(3);

      const mapObjects = bundle.mapItems.mapObjects.filter((o) => o.mapId === map.id);
      const ts = map.tileSize;

      const assertSafePlacement = (label: string) => {
        for (const c of roaming.getStates()) {
          expect(Number.isFinite(c.x), `${label}: NaN x on ${map.id}`).toBe(true);
          expect(Number.isFinite(c.y), `${label}: NaN y on ${map.id}`).toBe(true);

          const tx = Math.floor(c.x / ts);
          const ty = Math.floor(c.y / ts);
          expect(tx, `${label}: tx out of bounds on ${map.id}`).toBeGreaterThanOrEqual(1);
          expect(ty, `${label}: ty out of bounds on ${map.id}`).toBeGreaterThanOrEqual(1);
          expect(tx, `${label}: tx >= width-1 on ${map.id}`).toBeLessThan(map.width - 1);
          expect(ty, `${label}: ty >= height-1 on ${map.id}`).toBeLessThan(map.height - 1);

          const col = map.layers.collision[ty * map.width + tx];
          expect(
            [CollisionType.WALKABLE, CollisionType.TALL_GRASS],
            `${label}: invalid collision ${col} at (${tx},${ty}) on ${map.id}`
          ).toContain(col);

          // Must not overlap spawn tile
          expect(
            tx === map.spawn.x && ty === map.spawn.y,
            `${label}: creature overlapped spawn (${map.spawn.x},${map.spawn.y}) on ${map.id}`
          ).toBe(false);

          // Must not overlap any portal tile
          for (const p of map.portals) {
            const onPortal =
              tx >= p.x && tx < p.x + p.width && ty >= p.y && ty < p.y + p.height;
            expect(
              onPortal,
              `${label}: creature overlapped portal '${p.id}' at (${tx},${ty}) on ${map.id}`
            ).toBe(false);
          }

          // Bounded wandering radius around home position
          expect(Math.hypot(c.x - c.homeX, c.y - c.homeY)).toBeLessThanOrEqual(32);
        }
      };

      // Initial spawn check: also check reserved 5x5 spawn zone, 1-tile portal buffer, NPCs, objects, decorProps
      for (const c of initialStates) {
        const tx = Math.floor(c.x / ts);
        const ty = Math.floor(c.y / ts);
        expect(
          Math.abs(tx - map.spawn.x) <= 2 && Math.abs(ty - map.spawn.y) <= 2,
          `Initial creature spawned inside spawn safe buffer on '${map.id}'`
        ).toBe(false);
        for (const p of map.portals) {
          const inPortalBuffer =
            tx >= p.x - 1 && tx <= p.x + p.width && ty >= p.y - 1 && ty <= p.y + p.height;
          expect(
            inPortalBuffer,
            `Initial creature spawned inside portal '${p.id}' buffer on '${map.id}'`
          ).toBe(false);
        }
        for (const npc of map.npcs) {
          expect(tx === npc.x && ty === npc.y).toBe(false);
        }
        for (const obj of mapObjects) {
          expect(tx === obj.x && ty === obj.y).toBe(false);
        }
        for (const prop of map.decorProps ?? []) {
          expect(tx === prop.x && ty === prop.y).toBe(false);
        }
      }
      assertSafePlacement('initial');

      // Run 2000 simulation steps (100 seconds) and verify creatures remain bounded and on walkable tiles
      for (let i = 0; i < 2000; i++) {
        roaming.step(0.05);
      }
      assertSafePlacement('after-2000-steps');
    }

    // Verify removeCreature cleans up corrupted creature so player CANNOT trigger the same encounter twice
    const session = new GameSessionController('vi', new MemorySaveStorage());
    session.startNewJourney();
    session.tick(0.45);
    session.tick(0.45);
    session.switchToMap('emerald_meadow', 5, 5, 'right');
    // Wait out the initial 0.7s map-load encounterCooldown before testing contact
    session.tick(0.4);
    session.tick(0.4);

    const corrupted = session.roaming.getStates().find((c) => c.temperament === 'corrupted')!;
    expect(corrupted).toBeDefined();
    const initialCount = session.roaming.getStates().length;

    // Edge case: jumping airborne (z > 0) over corrupted creature must NOT trigger contact encounter
    session.sim.setPlayerPositionPx(corrupted.x, corrupted.y, 'right');
    session.sim.player.z = 8;
    session.sim.player.vz = 20;
    const airEvents = session.sim.step(0.016, makeInput());
    expect(airEvents.some((e) => e.type === 'roaming_corrupted_encounter')).toBe(false);

    // Land back at z === 0 on the corrupted creature -> triggers battle & removes creature from roaming list
    session.sim.setPlayerPositionPx(corrupted.x, corrupted.y, 'right');
    const encounterEvents = session.tick(0.016, makeInput());
    expect(
      encounterEvents.some(
        (e) => e.type === 'roaming_corrupted_encounter' && e.creature.uid === corrupted.uid
      )
    ).toBe(true);
    expect(session.getScreen()).toBe('battle');
    expect(session.roaming.getStates().length).toBe(initialCount - 1);
    expect(session.roaming.getStates().some((c) => c.uid === corrupted.uid)).toBe(false);

    // Run from battle and return to overworld at exact same position, wait past encounterCooldown
    expect(session.runFromBattle()).toBe(true);
    session.finishBattle();
    expect(session.getScreen()).toBe('overworld');

    session.sim.setPlayerPositionPx(corrupted.x, corrupted.y, 'right');
    for (let i = 0; i < 45; i++) {
      const postEvents = session.tick(0.05, makeInput());
      expect(
        postEvents.some(
          (e) => e.type === 'roaming_corrupted_encounter' && e.creature.uid === corrupted.uid
        )
      ).toBe(false);
    }
    expect(session.getScreen()).toBe('overworld');
    expect(session.roaming.getStates().some((c) => c.uid === corrupted.uid)).toBe(false);

    // Direct removeCreature edge case: removing unknown uid is a safe no-op
    const beforeNoop = session.roaming.getStates().length;
    session.roaming.removeCreature('non_existent_roaming_uid');
    expect(session.roaming.getStates().length).toBe(beforeNoop);
  });

  it('TC-QA-S7-04 (AC-S7-04, Architecture): validateWorldMapsBundle rejects mismatched obstacleKind vs requiredElement, src/domain/** is 100% pure, and vi.json <-> en.json are 100% symmetric', () => {
    // 1) Baseline Part 1 bundle is valid
    const validBundle = loadPart1WorldBundle();
    const okReport = validateWorldMapsBundle(validBundle, viDict, enDict);
    expect(okReport.valid).toBe(true);
    expect(okReport.errors).toEqual([]);

    // 2) Negative case: obstacleKind does not match requiredElement -> valid === false
    const mismatchBundle = loadPart1WorldBundle();
    const badObstacle: MapInteractiveObject = {
      uid: 'qa_mismatch_obstacle',
      mapId: 'emerald_meadow',
      type: 'field_obstacle',
      obstacleKind: 'thorn_bush', // belongs to fire
      requiredElement: 'water', // mismatched!
      x: 5,
      y: 5,
      persistent: true
    };
    mismatchBundle.mapItems.mapObjects.push(badObstacle);
    const mismatchReport = validateWorldMapsBundle(mismatchBundle, viDict, enDict);
    expect(mismatchReport.valid).toBe(false);
    expect(
      mismatchReport.errors.some(
        (e) =>
          e.includes('qa_mismatch_obstacle') &&
          e.includes('thorn_bush') &&
          e.includes('water')
      )
    ).toBe(true);

    // 3) Negative case: invalid requiredElement string -> valid === false
    const invalidElBundle = loadPart1WorldBundle();
    invalidElBundle.mapItems.mapObjects.push({
      uid: 'qa_invalid_element_obstacle',
      mapId: 'emerald_meadow',
      type: 'field_obstacle',
      obstacleKind: 'mist_veil',
      requiredElement: 'shadow' as ElementType,
      x: 6,
      y: 6,
      persistent: true
    });
    const invalidElReport = validateWorldMapsBundle(invalidElBundle, viDict, enDict);
    expect(invalidElReport.valid).toBe(false);
    expect(
      invalidElReport.errors.some(
        (e) => e.includes('qa_invalid_element_obstacle') && e.includes('shadow')
      )
    ).toBe(true);

    // 4) 100% src/domain/** purity check
    const domainDir = path.resolve(process.cwd(), 'src/domain');
    const domainFiles = fs.readdirSync(domainDir).filter((f) => f.endsWith('.ts'));
    expect(domainFiles.length).toBeGreaterThanOrEqual(15);
    const forbiddenPatterns = [
      /from\s+['"]\.\.\/(engine|ui|app)\//,
      /from\s+['"]\.\.\/\.\.\/(engine|ui|app)\//,
      /\b(window|document|localStorage|sessionStorage|HTMLElement|CanvasRenderingContext2D|requestAnimationFrame|fetch)\b/
    ];
    for (const file of domainFiles) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      for (const pat of forbiddenPatterns) {
        expect(content, `Domain purity violation in ${file}`).not.toMatch(pat);
      }
    }

    // 5) 100% VI <-> EN translation symmetry + placeholder parity + Slice 7 keys check
    const viMap = viDict as Record<string, string>;
    const enMap = enDict as Record<string, string>;
    const viKeys = Object.keys(viMap).sort();
    const enKeys = Object.keys(enMap).sort();
    expect(viKeys).toEqual(enKeys);

    const extractPlaceholders = (text: string): string[] =>
      Array.from(text.matchAll(/\{([a-zA-Z0-9_]+)\}/g))
        .map((m) => m[1])
        .sort();

    for (const k of viKeys) {
      expect(viMap[k].trim().length, `Empty VI value for '${k}'`).toBeGreaterThan(0);
      expect(enMap[k].trim().length, `Empty EN value for '${k}'`).toBeGreaterThan(0);
      expect(extractPlaceholders(viMap[k]), `Placeholder mismatch on '${k}'`).toEqual(
        extractPlaceholders(enMap[k])
      );
    }

    for (const el of ALL_ELEMENTS) {
      const nameKey = ELEMENT_FIELD_SKILL_MAP[el].skillNameKey;
      const clearedKey = ELEMENT_FIELD_SKILL_MAP[el].successDialogueKey;
      const missingKey = getMissingElementHintKey(el);
      for (const key of [nameKey, clearedKey, missingKey]) {
        expect(viMap[key], `Missing VI key '${key}'`).toBeTruthy();
        expect(enMap[key], `Missing EN key '${key}'`).toBeTruthy();
      }
    }
    for (const key of [
      'field_skill.used_toast',
      'roaming.gentle_wave',
      'roaming.corrupted_encounter_toast'
    ]) {
      expect(viMap[key], `Missing VI key '${key}'`).toBeTruthy();
      expect(enMap[key], `Missing EN key '${key}'`).toBeTruthy();
    }
  });
});
