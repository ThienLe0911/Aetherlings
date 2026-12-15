import { describe, expect, it } from 'vitest';
import { AmbientCritterSystem } from '../../src/domain/ambientCritters';
import {
  loadCharactersConfig,
  resolveCharacterFrame,
  validateCharactersConfig
} from '../../src/domain/characterSpriteSpec';
import { loadStarterVillageBundle, validateGameDataBundle } from '../../src/domain/dataLoader';
import { OverworldSimulation } from '../../src/domain/overworldSim';
import { CollisionType, type CharacterStripConfig } from '../../src/domain/types';
import { ParticlePool } from '../../src/engine/particles';
import { collectActiveWarmLights, type WarmLightSlot } from '../../src/engine/renderer';
import enDict from '../../src/i18n/en.json';
import viDict from '../../src/i18n/vi.json';

describe('Independent QA Edge & Negative Cases — CHG-02 & CHG-03', () => {
  it('TC-QA-CHG-01 (AC-11): validateGameDataBundle catches duplicate decorProp/ambientCritter ids, wanderRadius <= 0, and critter home on water/solid tiles', () => {
    const bundle = loadStarterVillageBundle();
    const firstProp = bundle.map.decorProps![0];
    const firstCritter = bundle.map.ambientCritters![0];

    // Find real WATER and SOLID tile coordinates in starter_village
    const { width, height, layers } = bundle.map;
    let waterCoord: { x: number; y: number } | null = null;
    let solidCoord: { x: number; y: number } | null = null;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const col = layers.collision[y * width + x];
        if (!waterCoord && col === CollisionType.WATER) waterCoord = { x, y };
        if (!solidCoord && col === CollisionType.SOLID) solidCoord = { x, y };
      }
    }
    expect(waterCoord).not.toBeNull();
    expect(solidCoord).not.toBeNull();

    bundle.map.decorProps = [
      ...bundle.map.decorProps!,
      { ...firstProp, x: firstProp.x + 1 } // duplicate id
    ];

    bundle.map.ambientCritters = [
      ...bundle.map.ambientCritters!,
      { ...firstCritter }, // duplicate id
      {
        id: 'qa_critter_zero_radius',
        species: 'meadow_slime',
        variant: 0,
        homeX: firstCritter.homeX,
        homeY: firstCritter.homeY,
        wanderRadius: 0
      },
      {
        id: 'qa_critter_neg_radius',
        species: 'bloom_bud',
        variant: 0,
        homeX: firstCritter.homeX,
        homeY: firstCritter.homeY,
        wanderRadius: -1.5
      },
      {
        id: 'qa_critter_on_water',
        species: 'meadow_slime',
        variant: 0,
        homeX: waterCoord!.x,
        homeY: waterCoord!.y,
        wanderRadius: 1.5
      },
      {
        id: 'qa_critter_on_solid',
        species: 'bloom_bud',
        variant: 0,
        homeX: solidCoord!.x,
        homeY: solidCoord!.y,
        wanderRadius: 1.5
      }
    ];

    const report = validateGameDataBundle(bundle, viDict, enDict);
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes(`Duplicate decorProp id '${firstProp.id}'`))).toBe(true);
    expect(report.errors.some((e) => e.includes(`Duplicate ambientCritter id '${firstCritter.id}'`))).toBe(true);
    expect(report.errors.some((e) => e.includes('qa_critter_zero_radius') && e.includes('wanderRadius'))).toBe(true);
    expect(report.errors.some((e) => e.includes('qa_critter_neg_radius') && e.includes('wanderRadius'))).toBe(true);
    expect(report.errors.some((e) => e.includes('qa_critter_on_water') && e.includes('not walkable'))).toBe(true);
    expect(report.errors.some((e) => e.includes('qa_critter_on_solid') && e.includes('not walkable'))).toBe(true);
  });

  it('TC-QA-CHG-02 (AC-11): AmbientCritterSystem handles dtSeconds <= 0, dt spike = 5.0, and empty/undefined ambientCritters safely', () => {
    const bundle = loadStarterVillageBundle();
    const sys = new AmbientCritterSystem(bundle.map);

    const snapshot0 = sys.getStates().map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      hopPhase: s.hopPhase,
      pauseTimer: s.pauseTimer
    }));

    // dtSeconds <= 0 must be a no-op
    sys.step(0);
    sys.step(-0.5);
    sys.step(-10);
    const snapshotAfterNonPos = sys.getStates();
    for (let i = 0; i < snapshot0.length; i++) {
      expect(snapshotAfterNonPos[i].x).toBe(snapshot0[i].x);
      expect(snapshotAfterNonPos[i].y).toBe(snapshot0[i].y);
      expect(snapshotAfterNonPos[i].hopPhase).toBe(snapshot0[i].hopPhase);
      expect(snapshotAfterNonPos[i].pauseTimer).toBe(snapshot0[i].pauseTimer);
    }

    // Extreme dt spike = 5.0s must clamp safely (<= 0.05s per call) without NaN or leaving walkable tiles
    for (let i = 0; i < 40; i++) {
      sys.step(5.0);
    }
    const ts = bundle.map.tileSize;
    for (const st of sys.getStates()) {
      expect(Number.isFinite(st.x)).toBe(true);
      expect(Number.isFinite(st.y)).toBe(true);
      expect(Number.isFinite(st.hopZ)).toBe(true);
      const tx = Math.floor(st.x / ts);
      const ty = Math.floor(st.y / ts);
      expect(bundle.map.layers.collision[ty * bundle.map.width + tx]).toBe(CollisionType.WALKABLE);
      const distTiles = Math.hypot(st.x / ts - (st.homeX + 0.5), st.y / ts - (st.homeY + 0.5));
      expect(distTiles).toBeLessThanOrEqual(st.wanderRadius + 0.05);
    }

    // Empty and undefined ambientCritters
    const emptyMap = structuredClone(bundle.map);
    emptyMap.ambientCritters = [];
    const sysEmpty = new AmbientCritterSystem(emptyMap);
    expect(sysEmpty.getStates()).toEqual([]);
    expect(() => sysEmpty.step(1 / 60)).not.toThrow();

    const undefMap = structuredClone(bundle.map);
    delete undefMap.ambientCritters;
    const sysUndef = new AmbientCritterSystem(undefMap);
    expect(sysUndef.getStates()).toEqual([]);
    expect(() => sysUndef.step(5.0)).not.toThrow();
  });

  it('TC-QA-CHG-03 (AC-10): collectActiveWarmLights respects outPool capacity without overflowing/allocating and handles missing decorProps', () => {
    const bundle = loadStarterVillageBundle();
    const sim = new OverworldSimulation(bundle.map, bundle.mapItems.mapObjects);

    // Small pool capacity = 3 (< 13 total lights) -> clamps at 3 and mutates slots in-place
    const smallPool: WarmLightSlot[] = Array.from({ length: 3 }, () => ({
      x: 0,
      y: 0,
      radius: 0,
      tint: 'fire' as const,
      phase: 0
    }));
    const slotRefs = [smallPool[0], smallPool[1], smallPool[2]];

    const clampedCount = collectActiveWarmLights(sim.map, sim.objects, smallPool);
    expect(clampedCount).toBe(3);
    expect(smallPool.length).toBe(3);
    expect(smallPool[0]).toBe(slotRefs[0]);
    expect(smallPool[1]).toBe(slotRefs[1]);
    expect(smallPool[2]).toBe(slotRefs[2]);
    expect(smallPool.every((s) => s.radius > 0)).toBe(true);

    // Zero-length pool -> returns 0 without throwing or pushing
    const emptyPool: WarmLightSlot[] = [];
    expect(collectActiveWarmLights(sim.map, sim.objects, emptyPool)).toBe(0);
    expect(emptyPool.length).toBe(0);

    // Missing decorProps (undefined) -> safely collects only active unopened relic stones (3)
    const mapWithoutProps = structuredClone(bundle.map);
    delete mapWithoutProps.decorProps;
    const largePool: WarmLightSlot[] = Array.from({ length: 20 }, () => ({
      x: 0,
      y: 0,
      radius: 0,
      tint: 'fire' as const,
      phase: 0
    }));
    const relicOnlyCount = collectActiveWarmLights(mapWithoutProps, sim.objects, largePool);
    expect(relicOnlyCount).toBe(3);
    for (let i = 0; i < relicOnlyCount; i++) {
      expect(largePool[i].tint).toBe('relic');
    }
  });

  it('TC-QA-CHG-04 (AC-12, AC-13): validates resolveCharacterFrame NaN/Infinity/-100, defaultFacingRight=false, jump->walk fallback & validateCharactersConfig errors', () => {
    const cfg = loadCharactersConfig();
    const heroCfg = cfg.characters.hero;
    const soldierCfg = cfg.externalPresets!.tiny_rpg_soldier as CharacterStripConfig;

    // 1. NaN / Infinity / -100 animTimer on both grid_4dir & strip_horizontal_2dir
    for (const timer of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, -100]) {
      for (const state of ['idle', 'walk', 'dash', 'jump'] as const) {
        const g = resolveCharacterFrame(heroCfg, {
          facing: 'down',
          state,
          animTimer: timer,
          blink: false
        });
        expect(Number.isFinite(g.sx)).toBe(true);
        expect(Number.isInteger(g.sx)).toBe(true);
        expect(g.sx).toBeGreaterThanOrEqual(0);
        expect(g.sx).toBeLessThan(22 * 32);

        const s = resolveCharacterFrame(soldierCfg, {
          facing: 'left',
          state,
          animTimer: timer,
          blink: false
        });
        expect(Number.isFinite(s.sx)).toBe(true);
        expect(Number.isInteger(s.sx)).toBe(true);
        expect(s.sx).toBeGreaterThanOrEqual(0);
      }
    }

    // 2. strip_horizontal_2dir with defaultFacingRight: false flips when facing 'right', NOT 'left'
    const leftFacingDefault: CharacterStripConfig = {
      ...structuredClone(soldierCfg),
      defaultFacingRight: false
    };
    const facingRight = resolveCharacterFrame(leftFacingDefault, {
      facing: 'right',
      state: 'walk',
      animTimer: 0.25,
      blink: false
    });
    const facingLeft = resolveCharacterFrame(leftFacingDefault, {
      facing: 'left',
      state: 'walk',
      animTimer: 0.25,
      blink: false
    });
    const facingDown = resolveCharacterFrame(leftFacingDefault, {
      facing: 'down',
      state: 'idle',
      animTimer: 0,
      blink: false
    });
    expect(facingRight.flipX).toBe(true);
    expect(facingLeft.flipX).toBe(false);
    expect(facingDown.flipX).toBe(false);

    // 3. jump falls back to walk when anims.jump is missing
    expect(soldierCfg.anims.jump).toBeUndefined();
    const jumpFallback = resolveCharacterFrame(soldierCfg, {
      facing: 'right',
      state: 'jump',
      animTimer: 0.2,
      blink: false
    });
    const walkSameTimer = resolveCharacterFrame(soldierCfg, {
      facing: 'right',
      state: 'walk',
      animTimer: 0.2,
      blink: false
    });
    expect(jumpFallback.imagePath).toBe(soldierCfg.anims.walk.imagePath);
    expect(jumpFallback.sx).toBe(walkSameTimer.sx);

    // 4. validateCharactersConfig catches empty idleCols, empty walkCols.left, anims.walk.frameCount <= 0, row < 0
    const badCfg = loadCharactersConfig();
    if (badCfg.characters.hero.mode === 'grid_4dir') {
      badCfg.characters.hero.idleCols = [];
      badCfg.characters.hero.walkCols.left = [];
      badCfg.characters.hero.row = -1;
    }
    const soldierBad = badCfg.externalPresets!.tiny_rpg_soldier;
    if (soldierBad.mode === 'strip_horizontal_2dir') {
      soldierBad.anims.walk.frameCount = 0;
    }
    const report = validateCharactersConfig(badCfg);
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes('idleCols'))).toBe(true);
    expect(report.errors.some((e) => e.includes('walkCols.left'))).toBe(true);
    expect(report.errors.some((e) => e.includes('row must be >= 0'))).toBe(true);
    expect(report.errors.some((e) => e.includes('anims.walk.frameCount'))).toBe(true);
  });

  it('TC-QA-CHG-05 (AC-11): ensures zero decorProps in starter_village overlap east gate (x>=38), stream exit (27..28,23), or the 3 Relic Stones', () => {
    const bundle = loadStarterVillageBundle();
    const props = bundle.map.decorProps ?? [];
    expect(props.length).toBeGreaterThan(0);

    const relicCoords = [
      { x: 20, y: 17 },
      { x: 24, y: 21 },
      { x: 32, y: 21 }
    ];
    const mapRelics = bundle.mapItems.mapObjects
      .filter((o) => o.mapId === 'starter_village' && o.type === 'mystery_block')
      .map((o) => ({ x: o.x, y: o.y }));
    expect(mapRelics).toEqual(relicCoords);

    for (const p of props) {
      // Never on or adjacent to East Gate (x >= 38)
      expect(p.x).toBeLessThan(38);

      // Never on stream island west exit (27, 23) or (28, 23)
      const onStreamExit = p.y === 23 && (p.x === 27 || p.x === 28);
      expect(onStreamExit).toBe(false);

      // Never overlapping any of the 3 Ancient Relic Stones
      const onRelic = relicCoords.some((r) => r.x === p.x && r.y === p.y);
      expect(onRelic).toBe(false);
    }
  });

  it('TC-QA-CHG-06 (AC-10): ParticlePool handles full 180-slot saturation without throwing and emitFireEmber reuses expired slots', () => {
    const pool = new ParticlePool(180);
    expect(pool.slots.length).toBe(180);

    // Saturate past 180 slots
    expect(() => {
      for (let i = 0; i < 220; i++) {
        pool.emitFireEmber(100, 100);
      }
    }).not.toThrow();

    expect(pool.slots.length).toBe(180);
    expect(pool.slots.filter((s) => s.active).length).toBe(180);

    // Advance past maxLife (emitFireEmber maxLife <= 1.6s) with petals disabled so all 180 expire
    pool.update(2.0, 0, 0, false);
    expect(pool.slots.filter((s) => s.active).length).toBe(0);

    // Subsequent emitFireEmber reuses an expired slot cleanly without growing pool
    pool.emitFireEmber(240, 160);
    expect(pool.slots.length).toBe(180);
    const activeSlots = pool.slots.filter((s) => s.active);
    expect(activeSlots.length).toBe(1);
    expect(activeSlots[0].kind).toBe('ember');
    expect(activeSlots[0].life).toBe(0);
    expect(activeSlots[0].x).toBeGreaterThanOrEqual(237);
    expect(activeSlots[0].x).toBeLessThanOrEqual(243);
    expect(activeSlots[0].y).toBe(158);
  });
});
