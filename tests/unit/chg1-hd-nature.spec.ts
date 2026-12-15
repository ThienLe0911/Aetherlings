import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/app/gameSession';
import { loadStarterVillageBundle } from '../../src/domain/dataLoader';
import { DialogueController } from '../../src/domain/dialogueController';
import { OverworldSimulation } from '../../src/domain/overworldSim';
import { CollisionType, type MapConfig } from '../../src/domain/types';
import { AudioEngine } from '../../src/engine/audio';
import { clampRenderDeltaSeconds } from '../../src/engine/loop';
import { WindField } from '../../src/engine/windField';

function makeLedgeArena(): MapConfig {
  const base = loadStarterVillageBundle().map;
  const W = 16;
  const H = 16;
  const fill = (v: number) => new Array(W * H).fill(v);
  const collision = fill(CollisionType.WALKABLE);

  // Horizontal south ledge at y=7, x=4..8 (blocks going north from y=8 -> y=6, allows jumping south y=6 -> y=8)
  for (let x = 4; x <= 8; x++) {
    collision[7 * W + x] = CollisionType.LEDGE_SOUTH;
  }
  // Vertical east ledge at x=11, y=4..8 (blocks going west from x=12 -> x=10, allows jumping east x=10 -> x=12)
  for (let y = 4; y <= 8; y++) {
    collision[y * W + 11] = CollisionType.LEDGE_EAST;
  }

  return {
    ...base,
    width: W,
    height: H,
    spawn: { x: 2, y: 2, facing: 'down' },
    layers: {
      ground: fill(0),
      decor: fill(0),
      collision,
      overhead: fill(0)
    },
    npcs: [],
    portals: []
  };
}

describe('T-07 (CHG-01): One-way ledges, anti-soft-lock stream exit, Space/Esc & Clean Domain Layer', () => {
  it('TC-CHG1-01: allows jumping WITH one-way ledge direction and blocks reverse-direction jumps even when z > 0', () => {
    const dt = 1 / 60;

    // 1. LEDGE_SOUTH (y=7): Jump south (dy > 0) succeeds
    const simSouth = new OverworldSimulation(makeLedgeArena(), []);
    simSouth.setPlayerPositionPx(6 * 16 + 8, 6 * 16 + 10, 'down');
    for (let i = 0; i < 40; i++) {
      simSouth.step(dt, { moveX: 0, moveY: 1, dash: true, jumpPressed: i === 0, interactPressed: false });
    }
    expect(simSouth.player.y).toBeGreaterThan(8 * 16);

    // 2. LEDGE_SOUTH (y=7): Reverse jump north (dy < 0) from y=8 MUST BE BLOCKED even mid-jump!
    const simSouthRev = new OverworldSimulation(makeLedgeArena(), []);
    simSouthRev.setPlayerPositionPx(6 * 16 + 8, 8 * 16 + 6, 'up');
    for (let i = 0; i < 40; i++) {
      simSouthRev.step(dt, { moveX: 0, moveY: -1, dash: true, jumpPressed: i === 0, interactPressed: false });
    }
    expect(simSouthRev.player.y).toBeGreaterThanOrEqual(8 * 16);

    // 3. LEDGE_EAST (x=11): Jump east (dx > 0) succeeds
    const simEast = new OverworldSimulation(makeLedgeArena(), []);
    simEast.setPlayerPositionPx(10 * 16 + 10, 6 * 16 + 8, 'right');
    for (let i = 0; i < 40; i++) {
      simEast.step(dt, { moveX: 1, moveY: 0, dash: true, jumpPressed: i === 0, interactPressed: false });
    }
    expect(simEast.player.x).toBeGreaterThan(12 * 16);

    // 4. LEDGE_EAST (x=11): Reverse jump west (dx < 0) from x=12 MUST BE BLOCKED even mid-jump!
    const simEastRev = new OverworldSimulation(makeLedgeArena(), []);
    simEastRev.setPlayerPositionPx(12 * 16 + 6, 6 * 16 + 8, 'left');
    for (let i = 0; i < 40; i++) {
      simEastRev.step(dt, { moveX: -1, moveY: 0, dash: true, jumpPressed: i === 0, interactPressed: false });
    }
    expect(simEastRev.player.x).toBeGreaterThanOrEqual(12 * 16);
  });

  it('TC-CHG1-02: allows returning safely from Stream Island (32,21) across gap (29,21) and exiting south via (28,23)->(27,23) without soft-lock', () => {
    const bundle = loadStarterVillageBundle();
    const sim = new OverworldSimulation(bundle.map, bundle.mapItems.mapObjects);
    const dt = 1 / 60;

    // Start at west bank of island (30, 21) facing left, jump across STREAM_GAP (29, 21) to (28, 21)
    sim.setPlayerPositionPx(30 * 16 + 6, 21 * 16 + 8, 'left');
    for (let i = 0; i < 40; i++) {
      sim.step(dt, { moveX: -1, moveY: 0, dash: true, jumpPressed: i === 0, interactPressed: false });
    }
    // Should be on west bank x around tile 28 (between 27*16 and 29*16)
    expect(sim.player.x).toBeLessThan(29 * 16);
    expect(sim.player.x).toBeGreaterThan(27 * 16);

    // Walk south down to row 23 (y = 23*16 + 8 = 376) through the opened exit (28, 23)
    for (let i = 0; i < 45; i++) {
      sim.step(dt, { moveX: 0, moveY: 1, dash: false, jumpPressed: false, interactPressed: false });
    }
    expect(sim.player.y).toBeGreaterThanOrEqual(23 * 16);

    // Now walk west through (27, 23) back to the main park/plaza (x < 26 * 16)
    for (let i = 0; i < 45; i++) {
      sim.step(dt, { moveX: -1, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
    }
    expect(sim.player.x).toBeLessThan(26 * 16);
  });

  it('TC-CHG1-04: prioritizes Space to open dialogue when facing NPC, supports Esc on Title Screen, and keeps src/domain pure (no ../engine imports)', () => {
    const session = new GameSessionController('vi');
    expect(session.getScreen()).toBe('title');

    // Esc toggles Settings directly on Title Screen
    session.setSettingsOpen(true);
    expect(session.isSettingsOpen()).toBe(true);
    session.tick(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: false,
      settingsPressed: true
    });
    expect(session.isSettingsOpen()).toBe(false);

    // Enter overworld
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);
    expect(session.getScreen()).toBe('overworld');

    // Stand facing Professor Linh (19, 10) from (19, 11) and press Space (jumpPressed: true)
    session.sim.setPlayerPositionPx(19 * 16 + 8, 11 * 16 + 8, 'up');
    session.tick(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: true,
      interactPressed: false,
      settingsPressed: false
    });
    expect(session.sim.dialogue.isOpen()).toBe(true);
    expect(session.sim.player.z).toBe(0);

    // Verify clean architecture: src/domain/* has zero ../engine imports & src/domain/gameSession.ts removed
    const domainDir = path.resolve(process.cwd(), 'src/domain');
    expect(fs.existsSync(path.join(domainDir, 'gameSession.ts'))).toBe(false);
    expect(fs.existsSync(path.resolve(process.cwd(), 'src/app/gameSession.ts'))).toBe(true);

    const domainFiles = fs.readdirSync(domainDir).filter((f) => f.endsWith('.ts'));
    for (const file of domainFiles) {
      const content = fs.readFileSync(path.join(domainDir, file), 'utf8');
      expect(content).not.toMatch(/from\s+['"]\.\.\/engine\//);
    }
  });
});

describe('T-08 (CHG-01): Real-time WindField & Refresh-rate Independent Delta (TC-CHG1-05)', () => {
  it('TC-CHG1-05: advances wind phase identically at 60Hz vs 120Hz, bends foliage away from nearby player, and clamps render delta', () => {
    const wind60 = new WindField();
    for (let i = 0; i < 60; i++) {
      wind60.advance(1 / 60);
    }
    const wind120 = new WindField();
    for (let i = 0; i < 120; i++) {
      wind120.advance(1 / 120);
    }

    expect(Math.abs(wind60.getTime() - wind120.getTime())).toBeLessThan(0.001);
    expect(Math.abs(wind60.getGlobalGust() - wind120.getGlobalGust())).toBeLessThan(0.001);

    // Foliage bend when player is far away -> purely gentle breeze
    const farBend = wind60.sampleGrassBend(100, 100, 300, 300);
    // Player standing 8px to the left of tuft (100,100) pushes grass clearly rightward (> base + 0.35)
    const nearBend = wind60.sampleGrassBend(100, 100, 92, 100);
    expect(nearBend - farBend).toBeGreaterThan(0.35);

    // When player moves away again -> grass springs back to ambient wind
    const recoveredBend = wind60.sampleGrassBend(100, 100, 220, 220);
    expect(Math.abs(recoveredBend - farBend)).toBeLessThan(0.001);

    // Render delta helper clamps spikes to <= 0.05s and negatives to 0
    expect(clampRenderDeltaSeconds(-10)).toBe(0);
    expect(clampRenderDeltaSeconds(16.666)).toBeCloseTo(0.016666, 4);
    expect(clampRenderDeltaSeconds(250)).toBe(0.05);
  });
});

describe('T-09 (CHG-01): 2-beat Typewriter Dialogue & Nature Chill AudioEngine (TC-CHG1-03, TC-CHG1-06)', () => {
  it('TC-CHG1-03: reveals dialogue line progressively, completes line on 1st confirm, advances on 2nd confirm, and handles empty line boundary', () => {
    const dlg = new DialogueController();
    dlg.open('npc.prof_linh.name', ['line1', 'line2']);
    dlg.beginLineReveal(40, 40); // 40 chars @ 40 chars/sec

    expect(dlg.isRevealing()).toBe(true);
    expect(dlg.getRevealedChars()).toBe(0);

    dlg.updateReveal(0.1);
    expect(dlg.isRevealing()).toBe(true);
    expect(dlg.getRevealedChars()).toBe(4);

    // 1st press while revealing -> finishes line1 immediately without skipping to line2!
    const firstPress = dlg.confirmOrAdvance();
    expect(firstPress).toBe('revealed');
    expect(dlg.isRevealing()).toBe(false);
    expect(dlg.getRevealedChars()).toBe(40);
    expect(dlg.getCurrentLineKey()).toBe('line1');

    // 2nd press -> advances to line2
    const secondPress = dlg.confirmOrAdvance();
    expect(secondPress).toBe('advanced');
    expect(dlg.getCurrentLineKey()).toBe('line2');

    // Boundary: empty line (0 chars) must complete immediately without getting stuck
    dlg.beginLineReveal(0, 40);
    expect(dlg.isRevealing()).toBe(false);
    expect(dlg.getRevealedChars()).toBe(0);
    expect(dlg.confirmOrAdvance()).toBe('closed');
    expect(dlg.isOpen()).toBe(false);
  });

  it('TC-CHG1-06: AudioEngine handles wind/brook + kalimba chill mode, volume bounds [0,1,NaN,-0.2] safely in headless Node', () => {
    const audio = new AudioEngine(0.6, 0.8);
    audio.setBgmVolume(Number.NaN);
    expect(audio.getBgmVolume()).toBe(0);
    audio.setBgmVolume(-0.2);
    expect(audio.getBgmVolume()).toBe(0);
    audio.setBgmVolume(1.4);
    expect(audio.getBgmVolume()).toBe(1);

    expect(() => audio.startBgm('bgm_village_breeze')).not.toThrow();
    expect(() => audio.setNatureBedEnabled(true)).not.toThrow();
    expect(audio.isNatureBedEnabled()).toBe(true);
    expect(() => audio.playSfx('sfx_qblock_ding')).not.toThrow();
    expect(() => audio.unlock()).not.toThrow();
    expect(audio.isUnlocked()).toBe(false);
  });
});

describe('T-10 (CHG-01): HD Botanical Textures & Ancient Relic Stone Data Compatibility (TC-CHG1-07)', () => {
  it('TC-CHG1-07: verifies Aether Botanical HD-2D atlas.json & PNGs and Ancient Relic Stone reward behavior', () => {
    const atlasPath = path.resolve(process.cwd(), 'public/assets/sprites/atlas.json');
    const atlas = JSON.parse(fs.readFileSync(atlasPath, 'utf8'));
    expect(atlas.paletteName).toBe('Aether Verdant Pixel Cozy');

    const session = new GameSessionController('vi');
    session.startNewJourney();
    session.tick(0.4);
    session.tick(0.4);

    // Strike Ancient Relic Stone at (20, 17) once -> awards +50 coins & +3 aether_orb, toast mentions Đá Cổ Ngữ
    session.sim.setPlayerPositionPx(20 * 16 + 8, 17 * 16 + 10);
    for (let i = 0; i < 35; i++) {
      session.tick(1 / 60, {
        moveX: 0,
        moveY: 0,
        dash: false,
        jumpPressed: i === 0,
        interactPressed: false,
        settingsPressed: false
      });
    }
    expect(session.sim.coins).toBe(50);
    expect(session.sim.inventory['aether_orb']).toBe(3);
    expect(session.getLastToast()).toContain('Đá Cổ Ngữ');
    expect(session.getOpenedBlockUids()).toContain('village_qblock_courtyard');
  });
});
