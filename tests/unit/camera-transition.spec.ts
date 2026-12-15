import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { Camera2D } from '../../src/engine/camera';
import { FixedTimestepAccumulator } from '../../src/engine/loop';
import { TransitionController } from '../../src/engine/transition';

describe('T-02: Camera clamping, Fixed-Timestep & Iris/Fade Transition + Sprite Atlas (TC-S1-03, TC-S1-04)', () => {
  it('TC-S1-03: clamps camera strictly within [0 .. mapPx - viewport] and snaps to integer pixels', () => {
    const cam = new Camera2D(480, 270, 640, 448);

    // Corner (0, 0)
    cam.snapTo(0, 0);
    expect(cam.renderX()).toBe(0);
    expect(cam.renderY()).toBe(0);
    expect(Number.isInteger(cam.renderX())).toBe(true);
    expect(Number.isInteger(cam.renderY())).toBe(true);

    // Center float coordinate -> rounded integer pixel
    cam.snapTo(319.73, 221.39);
    expect(Number.isInteger(cam.renderX())).toBe(true);
    expect(Number.isInteger(cam.renderY())).toBe(true);
    expect(cam.renderX()).toBeGreaterThanOrEqual(0);
    expect(cam.renderX()).toBeLessThanOrEqual(640 - 480);
    expect(cam.renderY()).toBeGreaterThanOrEqual(0);
    expect(cam.renderY()).toBeLessThanOrEqual(448 - 270);

    // Far bottom-right border (640, 448)
    cam.snapTo(640, 448);
    expect(cam.renderX()).toBe(640 - 480);
    expect(cam.renderY()).toBe(448 - 270);
  });

  it('TC-S1-04: caps accumulated dt at 100ms after background tab spike and finishes transition within <= 800ms', () => {
    const acc = new FixedTimestepAccumulator(1000 / 60, 100);
    // Simulate a 500ms browser tab freeze
    const stepsExecuted = acc.pushDeltaMs(500);
    // 100ms cap / 16.666ms = max 6 steps, never 30 steps!
    expect(stepsExecuted).toBeLessThanOrEqual(6);
    expect(acc.getRemainingMs()).toBeLessThan(17);

    let midpointFired = 0;
    const transition = new TransitionController();
    transition.start('iris', 640, () => {
      midpointFired += 1;
    });
    expect(transition.isActive()).toBe(true);

    // Advance 400ms -> past midpoint
    transition.update(400);
    expect(midpointFired).toBe(1);
    expect(transition.isActive()).toBe(true);

    // Advance another 400ms (total 800ms) -> completed & idle
    transition.update(400);
    expect(midpointFired).toBe(1);
    expect(transition.isActive()).toBe(false);
    expect(transition.getProgress()).toBe(1);
  });

  it('verifies generated PNG sprite sheets and atlas.json exist with valid PNG signatures', () => {
    const spriteDir = path.resolve(process.cwd(), 'public/assets/sprites');
    const requiredPngs = [
      'tileset_overworld.png',
      'objects_interactive.png',
      'characters_sheet.png',
      'vfx_and_ui_icons.png'
    ];
    for (const file of requiredPngs) {
      const fullPath = path.join(spriteDir, file);
      expect(fs.existsSync(fullPath)).toBe(true);
      const buf = fs.readFileSync(fullPath);
      // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
      expect(buf[0]).toBe(0x89);
      expect(buf[1]).toBe(0x50);
      expect(buf[2]).toBe(0x4e);
      expect(buf[3]).toBe(0x47);
    }

    const atlasPath = path.join(spriteDir, 'atlas.json');
    expect(fs.existsSync(atlasPath)).toBe(true);
    const atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8'));
    expect(atlas.paletteName).toBe('Aether Verdant Pixel Cozy');
    expect(Object.keys(atlas.sheets).length).toBeGreaterThanOrEqual(4);
  });
});
