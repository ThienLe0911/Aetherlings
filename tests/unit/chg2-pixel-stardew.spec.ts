import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SPRITES_DIR = path.resolve(process.cwd(), 'public/assets/sprites');

describe('CHG-02: Modern Crisp Pixel Art x Stardew Valley + HD Warm Lighting', () => {
  it('TC-CHG2-01: generates Aether Verdant Pixel Cozy atlas.json and valid 4 PNG sheets with all required regions', () => {
    const atlasPath = path.join(SPRITES_DIR, 'atlas.json');
    expect(fs.existsSync(atlasPath)).toBe(true);
    const atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8'));

    expect(atlas.paletteName).toBe('Aether Verdant Pixel Cozy');
    expect(atlas.tileSize).toBe(16);

    const expectedSheets = [
      'tileset_overworld.png',
      'objects_interactive.png',
      'characters_sheet.png',
      'vfx_and_ui_icons.png'
    ];
    for (const file of expectedSheets) {
      const p = path.join(SPRITES_DIR, file);
      expect(fs.existsSync(p)).toBe(true);
      const buf = fs.readFileSync(p);
      // Valid PNG signature 89 50 4E 47
      expect(buf[0]).toBe(0x89);
      expect(buf[1]).toBe(0x50);
      expect(buf[2]).toBe(0x4e);
      expect(buf[3]).toBe(0x47);
    }

    const regions = atlas.regions as Record<string, { sheet: string; x: number; y: number; w: number; h: number; frames?: number }>;
    expect(regions).toBeDefined();
    expect(regions.grass_variants).toBeDefined();
    expect(regions.water_autotile_3d).toBeDefined();
    expect(regions.water_foam?.frames).toBeGreaterThanOrEqual(4);
    expect(regions.pine_tree).toBeDefined();
    expect(regions.autumn_tree).toBeDefined();
    expect(regions.stardew_cottage).toBeDefined();
    expect(regions.stardew_lab).toBeDefined();
    expect(regions.campfire?.frames).toBe(4);
    expect(regions.brazier?.frames).toBe(4);
    expect(regions.barrel).toBeDefined();
    expect(regions.crate).toBeDefined();
    expect(regions.stump).toBeDefined();
    expect(regions.boulder).toBeDefined();
    expect(regions.relic_closed).toBeDefined();
    expect(regions.relic_open).toBeDefined();
    expect(regions.hero_walk?.w).toBe(32);
    expect(regions.hero_walk?.h).toBe(32);
    expect(regions.meadow_slime?.frames).toBeGreaterThanOrEqual(4);
    expect(regions.bloom_bud?.frames).toBeGreaterThanOrEqual(4);
  });

  it('TC-CHG2-02: validates valid decorProps & ambientCritters and rejects out-of-bounds or invalid kinds/species', async () => {
    const { loadStarterVillageBundle, validateGameDataBundle } = await import('../../src/domain/dataLoader');
    const vi = (await import('../../src/i18n/vi.json')).default;
    const en = (await import('../../src/i18n/en.json')).default;

    const validBundle = loadStarterVillageBundle();
    expect(validBundle.map.decorProps?.length).toBeGreaterThanOrEqual(10);
    expect(validBundle.map.ambientCritters?.length).toBeGreaterThanOrEqual(4);
    const okReport = validateGameDataBundle(validBundle, vi, en);
    expect(okReport.valid).toBe(true);

    // Invalid decorProp coordinate & unknown kind
    const badPropBundle = loadStarterVillageBundle();
    badPropBundle.map.decorProps = [
      { id: 'bad_prop', kind: 'campfire', x: 99, y: 99, emitsLight: true },
      // @ts-expect-error testing invalid runtime kind
      { id: 'bad_kind', kind: 'laser_turret', x: 12, y: 12 }
    ];
    const badPropReport = validateGameDataBundle(badPropBundle, vi, en);
    expect(badPropReport.valid).toBe(false);
    expect(badPropReport.errors.some((e) => e.includes('bad_prop'))).toBe(true);
    expect(badPropReport.errors.some((e) => e.includes('bad_kind'))).toBe(true);

    // Invalid ambientCritter species & out-of-bounds home
    const badCritterBundle = loadStarterVillageBundle();
    badCritterBundle.map.ambientCritters = [
      // @ts-expect-error testing invalid runtime species
      { id: 'bad_critter', species: 'dragon_god', variant: 0, homeX: 10, homeY: 13, wanderRadius: 2 }
    ];
    const badCritterReport = validateGameDataBundle(badCritterBundle, vi, en);
    expect(badCritterReport.valid).toBe(false);
    expect(badCritterReport.errors.some((e) => e.includes('bad_critter'))).toBe(true);
  });

  it('TC-CHG2-03: simulates ambientCritters safely inside walkable grass at 60Hz & 120Hz without blocking (27..28,23) or importing engine', async () => {
    const { loadStarterVillageBundle } = await import('../../src/domain/dataLoader');
    const { AmbientCritterSystem } = await import('../../src/domain/ambientCritters');
    const { CollisionType } = await import('../../src/domain/types');

    const bundle = loadStarterVillageBundle();
    const sys60 = new AmbientCritterSystem(bundle.map);
    const sys120 = new AmbientCritterSystem(bundle.map);

    for (let i = 0; i < 600; i++) sys60.step(1 / 60);
    for (let i = 0; i < 1200; i++) sys120.step(1 / 120);

    const ts = bundle.map.tileSize;
    for (const st of sys60.getStates()) {
      const tx = Math.floor(st.x / ts);
      const ty = Math.floor(st.y / ts);
      const code = bundle.map.layers.collision[ty * bundle.map.width + tx];
      expect(code).toBe(CollisionType.WALKABLE);

      const distTiles = Math.hypot(st.x / ts - (st.homeX + 0.5), st.y / ts - (st.homeY + 0.5));
      expect(distTiles).toBeLessThanOrEqual(st.wanderRadius + 0.5);

      // Must never wander onto stream exit (27..28, 23) or portal tiles
      expect(tx === 27 && ty === 23).toBe(false);
      expect(tx === 28 && ty === 23).toBe(false);
      expect(tx >= 38).toBe(false);
    }

    // Check 60Hz vs 120Hz consistency
    const s60 = sys60.getStates()[0];
    const s120 = sys120.getStates()[0];
    expect(Math.hypot(s60.x - s120.x, s60.y - s120.y)).toBeLessThan(8);

    // Pure domain guard
    const domainDir = path.resolve(process.cwd(), 'src/domain');
    for (const file of fs.readdirSync(domainDir).filter((f) => f.endsWith('.ts'))) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      expect(content).not.toMatch(/from\s+['"]\.\.\/engine\//);
    }
  });

  it('TC-CHG2-04: verifies Dual-Layer telemetry spec and warm light source collection (campfire, brazier, active relics)', async () => {
    const { loadStarterVillageBundle } = await import('../../src/domain/dataLoader');
    const { OverworldSimulation } = await import('../../src/domain/overworldSim');
    const rendererMod = await import('../../src/engine/renderer');

    expect(rendererMod.RENDER_PIPELINE_SPEC).toEqual({
      pixelBufferWidth: 480,
      pixelBufferHeight: 270,
      pixelSmoothing: false,
      lightingPassSmoothing: true
    });

    const bundle = loadStarterVillageBundle();
    const sim = new OverworldSimulation(bundle.map, bundle.mapItems.mapObjects);
    const pool = Array.from({ length: 40 }, () => ({ x: 0, y: 0, radius: 0, tint: 'fire' as const, phase: 0 }));

    const initialCount = rendererMod.collectActiveWarmLights(sim.map, sim.objects, pool);
    // 3 campfires + 7 braziers + 3 unopened relic stones = 13 warm lights
    expect(initialCount).toBe(13);

    // Open courtyard relic stone -> warm lights drop by 1
    sim.setPlayerPositionPx(20 * 16 + 8, 17 * 16 + 10);
    for (let i = 0; i < 30; i++) {
      sim.step(1 / 60, { moveX: 0, moveY: 0, dash: false, jumpPressed: i === 0, interactPressed: false });
    }
    const afterOpenCount = rendererMod.collectActiveWarmLights(sim.map, sim.objects, pool);
    expect(afterOpenCount).toBe(12);
  });

  it('TC-CHG2-05: verifies WindField parity at 60Hz vs 120Hz and 100% VI/EN i18n symmetry', async () => {
    const { WindField } = await import('../../src/engine/windField');
    const vi = (await import('../../src/i18n/vi.json')).default as Record<string, string>;
    const en = (await import('../../src/i18n/en.json')).default as Record<string, string>;

    const w60 = new WindField();
    const w120 = new WindField();
    for (let i = 0; i < 60; i++) w60.advance(1 / 60);
    for (let i = 0; i < 120; i++) w120.advance(1 / 120);
    expect(Math.abs(w60.getTime() - w120.getTime())).toBeLessThan(0.001);

    const far = w60.sampleGrassBend(100, 100, 400, 400);
    const near = w60.sampleGrassBend(100, 100, 92, 100);
    expect(near - far).toBeGreaterThan(0.35);

    const viKeys = Object.keys(vi).sort();
    const enKeys = Object.keys(en).sort();
    expect(viKeys).toEqual(enKeys);
    for (const k of viKeys) {
      expect(vi[k].trim().length).toBeGreaterThan(0);
      expect(en[k].trim().length).toBeGreaterThan(0);
    }
  });
});
