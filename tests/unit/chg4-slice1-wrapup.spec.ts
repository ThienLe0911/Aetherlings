import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { AmbientCritterSystem } from '../../src/domain/ambientCritters';
import { loadCharactersConfig, validateCharactersConfig } from '../../src/domain/characterSpriteSpec';
import { canOccupyPosition } from '../../src/domain/collision';
import { loadStarterVillageBundle } from '../../src/domain/dataLoader';
import { OverworldSimulation } from '../../src/domain/overworldSim';

describe('CHG-04 Slice 1 Wrap-up: Solid decorProps, HIGH-01 Fallback & Zero-GC Renderer', () => {
  it('TC-CHG4-01 (MEDIUM-02): blocks player & critters from walking through decorProps while keeping stream exit passable', () => {
    const bundle = loadStarterVillageBundle();
    const map = bundle.map;
    const ts = map.tileSize;

    // Campfire at (12, 13) and brazier at (13, 9) must block player occupancy
    expect(canOccupyPosition(map, 12 * ts + 8, 13 * ts + 8, 0)).toBe(false);
    expect(canOccupyPosition(map, 13 * ts + 8, 9 * ts + 8, 0)).toBe(false);

    // Simulating player trying to walk straight into campfire (12, 13) from (12, 14) must stop outside tile 13
    const sim = new OverworldSimulation(map, bundle.mapItems.mapObjects);
    sim.setPlayerPositionPx(12 * ts + 8, 14 * ts + 6, 'up');
    for (let i = 0; i < 40; i++) {
      sim.step(1 / 60, { moveX: 0, moveY: -1, dash: false, jumpPressed: false, interactPressed: false });
    }
    expect(sim.player.y).toBeGreaterThanOrEqual(14 * ts - 1);

    // Ambient critters must never step onto any decorProp tile over 10s
    const critters = new AmbientCritterSystem(map);
    const propTiles = new Set((map.decorProps ?? []).map((p) => p.y * map.width + p.x));
    for (let i = 0; i < 600; i++) {
      critters.step(1 / 60);
      for (const st of critters.getStates()) {
        const tx = Math.floor(st.x / ts);
        const ty = Math.floor(st.y / ts);
        expect(propTiles.has(ty * map.width + tx)).toBe(false);
      }
    }

    // Stream island return path (30,21) -> (28,21) -> (28,23) -> (25,23) stays 100% passable
    const escapeSim = new OverworldSimulation(map, bundle.mapItems.mapObjects);
    escapeSim.setPlayerPositionPx(28 * ts + 8, 21 * ts + 8, 'down');
    for (let i = 0; i < 45; i++) {
      escapeSim.step(1 / 60, { moveX: 0, moveY: 1, dash: false, jumpPressed: false, interactPressed: false });
    }
    for (let i = 0; i < 60; i++) {
      escapeSim.step(1 / 60, { moveX: -1, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
    }
    expect(escapeSim.player.x).toBeLessThan(26 * ts);
  });

  it('TC-CHG4-02 (HIGH-01): falls back safely to 32x32 grid_4dir frame when external strip image is unavailable/loading', async () => {
    const specMod = await import('../../src/domain/characterSpriteSpec');
    expect(typeof specMod.resolveSafeCharacterRenderFrame).toBe('function');

    const cfg = specMod.loadCharactersConfig();
    const soldier = cfg.externalPresets!.tiny_rpg_soldier;
    const fallbackHero = cfg.characters.hero;

    // External image not ready (loading or 404) -> MUST return 32x32 characters_sheet.png, NOT 100x100
    const safeFrame = specMod.resolveSafeCharacterRenderFrame(
      soldier,
      fallbackHero,
      { facing: 'left', state: 'walk', animTimer: 0.4, blink: false },
      false
    );
    expect(safeFrame.imagePath).toBe('characters_sheet.png');
    expect(safeFrame.sw).toBe(32);
    expect(safeFrame.sh).toBe(32);
    expect(safeFrame.flipX).toBe(false);

    // External image loaded & valid -> uses 100x100 external strip with flipX
    const extFrame = specMod.resolveSafeCharacterRenderFrame(
      soldier,
      fallbackHero,
      { facing: 'left', state: 'walk', animTimer: 0.4, blink: false },
      true
    );
    expect(extFrame.imagePath).toContain('Soldier-Walk.png');
    expect(extFrame.sw).toBe(100);
    expect(extFrame.sh).toBe(100);
    expect(extFrame.flipX).toBe(true);
  });

  it('TC-CHG4-03 (MEDIUM-03): validateCharactersConfig cleanly catches unknown mode, empty imagePath, and bad optional jump/attack frameCount', () => {
    const cfg = loadCharactersConfig();

    const badMode = structuredClone(cfg);
    // @ts-expect-error testing invalid runtime mode
    badMode.characters.hero = { mode: 'unknown_layout', frameWidth: 32, frameHeight: 32 };
    const r1 = validateCharactersConfig(badMode);
    expect(r1.valid).toBe(false);
    expect(r1.errors.some((e) => e.includes('mode'))).toBe(true);

    const badStrip = structuredClone(cfg);
    badStrip.externalPresets!.tiny_rpg_soldier = {
      mode: 'strip_horizontal_2dir',
      frameWidth: 100,
      frameHeight: 100,
      anchorX: 50,
      anchorY: 64,
      anims: {
        idle: { imagePath: '   ', frameCount: 6, fps: 7 },
        walk: { imagePath: '/ok.png', frameCount: 8, fps: 10 },
        attack: { imagePath: '/atk.png', frameCount: 0, fps: 12 }
      }
    };
    const r2 = validateCharactersConfig(badStrip);
    expect(r2.valid).toBe(false);
    expect(r2.errors.some((e) => e.includes('imagePath'))).toBe(true);
    expect(r2.errors.some((e) => e.includes('attack'))).toBe(true);
  });

  it('TC-CHG4-04 (MEDIUM-01 & LOW-02): renderer pre-bakes vignette once (no createRadialGradient inside render) and uses sampleTreeSway', () => {
    const rendererSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/engine/renderer.ts'),
      'utf8'
    );
    const renderIdx = rendererSrc.indexOf('render(');
    const renderMethod = rendererSrc.slice(renderIdx, rendererSrc.indexOf('private drawEntityPixel'));
    expect(renderMethod).not.toContain('createRadialGradient');
    expect(rendererSrc).toContain('sampleTreeSway');
  });
});
