import { describe, expect, it } from 'vitest';
import {
  canOccupyPosition,
  isCellPassable,
  nudgeToNearestSafeGround
} from '../../src/domain/collision';
import {
  loadStarterVillageBundle,
  validateGameDataBundle
} from '../../src/domain/dataLoader';
import { DialogueController } from '../../src/domain/dialogueController';
import { GameSessionController } from '../../src/domain/gameSession';
import { OverworldSimulation } from '../../src/domain/overworldSim';
import { CollisionType, type Locale, type MapConfig } from '../../src/domain/types';
import { AudioEngine } from '../../src/engine/audio';
import { Camera2D } from '../../src/engine/camera';
import { UnifiedInputController } from '../../src/engine/input';
import { createI18n } from '../../src/i18n/i18n';

function createCleanMap(width = 16, height = 16): MapConfig {
  const base = loadStarterVillageBundle().map;
  const fill = (v: number) => new Array(width * height).fill(v);
  return {
    ...base,
    width,
    height,
    tileSize: 16,
    spawn: { x: 2, y: 2, facing: 'down' },
    layers: {
      ground: fill(0),
      decor: fill(0),
      collision: fill(CollisionType.WALKABLE),
      overhead: fill(0)
    },
    npcs: [],
    portals: []
  };
}

describe('Independent QA Edge & Negative Cases — Slice 1 (AC-01..AC-07)', () => {
  it('TC-QA-S1-01 (AC-01): rejects out-of-bounds/negative map coordinates even mid-jump, clamps small-map camera, and catches asymmetric i18n/duplicate uids', () => {
    const map = createCleanMap(10, 10); // 160x160 px, player half-size = 5px

    // Negative and near-zero border (< 5px half-hitbox)
    expect(canOccupyPosition(map, -4, 40, 0)).toBe(false);
    expect(canOccupyPosition(map, 4.9, 40, 0)).toBe(false);
    expect(canOccupyPosition(map, 5.0, 40, 0)).toBe(true);

    // Far right/bottom border (>= 160 - 5) must block both on ground AND while jumping high (z = 14)
    expect(canOccupyPosition(map, 155.1, 40, 0)).toBe(false);
    expect(canOccupyPosition(map, 155.1, 40, 14)).toBe(false);
    expect(canOccupyPosition(map, 40, 155.1, 14)).toBe(false);
    expect(canOccupyPosition(map, 155.0, 155.0, 0)).toBe(true);

    // Camera on a map smaller than 480x270 viewport must clamp cleanly to (0, 0), never negative
    const smallCam = new Camera2D(480, 270, 320, 180);
    smallCam.snapTo(-200, -150);
    expect(smallCam.renderX()).toBe(0);
    expect(smallCam.renderY()).toBe(0);
    smallCam.snapTo(999, 999);
    expect(smallCam.renderX()).toBe(0);
    expect(smallCam.renderY()).toBe(0);

    // Asymmetric dictionary & duplicate mapObject UID negative validation
    const bundle = loadStarterVillageBundle();
    const vi = { ...createI18n('vi').rawDictionary(), 'qa.extra.only_vi': 'Chỉ có tiếng Việt' };
    const en = { ...createI18n('en').rawDictionary() };
    const dupBundle = {
      ...bundle,
      mapItems: {
        ...bundle.mapItems,
        mapObjects: [...bundle.mapItems.mapObjects, { ...bundle.mapItems.mapObjects[0] }]
      }
    };
    const report = validateGameDataBundle(dupBundle, vi, en);
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes('qa.extra.only_vi'))).toBe(true);
    expect(report.errors.some((e) => e.includes('Duplicate mapObject uid'))).toBe(true);
  });

  it('TC-QA-S1-02 (AC-02): does NOT corner-slide when wall overlap exceeds 4px tolerance and suppresses dash_dust when pinned against wall', () => {
    const map = createCleanMap(16, 16);
    // Solid block at tile (8, 8) => X [128..144], Y [128..144]
    map.layers.collision[8 * map.width + 8] = CollisionType.SOLID;

    const sim = new OverworldSimulation(map, []);
    // Player half-height = 5px. Center Y = 129.5 => bottom = 134.5 => 6.5px overlap (> 4px tolerance!)
    sim.setPlayerPositionPx(118, 129.5, 'right');

    let dustWhenPinned = 0;
    for (let i = 0; i < 40; i++) {
      const events = sim.step(1 / 60, {
        moveX: 1,
        moveY: 0,
        dash: true,
        jumpPressed: false,
        interactPressed: false
      });
      if (!sim.player.isMoving) {
        dustWhenPinned += events.filter((e) => e.type === 'dash_dust').length;
      }
    }

    // Must be blocked before X = 128 - 5 = 123 (with float epsilon), no corner slide around pillar
    expect(sim.player.x).toBeLessThanOrEqual(123.05);
    expect(Math.abs(sim.player.y - 129.5)).toBeLessThan(0.01);
    expect(sim.player.isMoving).toBe(false);
    expect(sim.player.isDashing).toBe(false);
    expect(dustWhenPinned).toBe(0);
  });

  it('TC-QA-S1-03 (AC-03): enforces exact Z-height thresholds for ledge/stream gap and falls back to spawn if stranded in wide water (>3-tile radius)', () => {
    // Exact boundary thresholds in isCellPassable
    expect(isCellPassable(CollisionType.LEDGE_SOUTH, 0.5)).toBe(false);
    expect(isCellPassable(CollisionType.LEDGE_SOUTH, 0.51)).toBe(true);
    expect(isCellPassable(CollisionType.LEDGE_EAST, 0.5)).toBe(false);
    expect(isCellPassable(CollisionType.LEDGE_EAST, 0.51)).toBe(true);
    expect(isCellPassable(CollisionType.STREAM_GAP, 1.2)).toBe(false);
    expect(isCellPassable(CollisionType.STREAM_GAP, 1.21)).toBe(true);

    // Fill a 9x9 water lake around tile (10, 10) so no dry land exists within 3-tile search radius
    const map = createCleanMap(18, 18);
    for (let ty = 6; ty <= 14; ty++) {
      for (let tx = 6; tx <= 14; tx++) {
        map.layers.collision[ty * map.width + tx] = CollisionType.WATER;
      }
    }

    const rescued = nudgeToNearestSafeGround(map, 10 * 16 + 8, 10 * 16 + 8);
    expect(rescued.x).toBe(map.spawn.x * 16 + 8);
    expect(rescued.y).toBe(map.spawn.y * 16 + 8);
  });

  it('TC-QA-S1-04 (AC-04): walking/dashing at z=0 under a ? Block never triggers it, and a single jump between two adjacent ? Blocks opens only one', () => {
    const map = createCleanMap(16, 16);
    const blocks = [
      {
        uid: 'qa_block_left',
        mapId: map.id,
        type: 'mystery_block' as const,
        x: 6,
        y: 6,
        elevationZ: 10,
        requireJumpHit: true,
        persistent: true,
        reward: { itemId: 'aether_orb', quantity: 1, coins: 25 }
      },
      {
        uid: 'qa_block_right',
        mapId: map.id,
        type: 'mystery_block' as const,
        x: 7,
        y: 6,
        elevationZ: 10,
        requireJumpHit: true,
        persistent: true,
        reward: { itemId: 'dew_potion', quantity: 2, coins: 30 }
      }
    ];

    const sim = new OverworldSimulation(map, blocks);

    // 1. Walk/Dash right underneath blocks at z = 0 -> 0 rewards
    sim.setPlayerPositionPx(5 * 16 + 8, 6 * 16 + 8, 'right');
    for (let i = 0; i < 30; i++) {
      sim.step(1 / 60, {
        moveX: 1,
        moveY: 0,
        dash: true,
        jumpPressed: false,
        interactPressed: false
      });
    }
    expect(sim.coins).toBe(0);
    expect(sim.objects.every((o) => !o.opened)).toBe(true);

    // 2. Stand on the exact seam between tile (6,6) center (104,104) and tile (7,6) center (120,104) -> x=112 (distance 8px <= 13px to BOTH!)
    sim.setPlayerPositionPx(112, 104, 'up');
    let openedEvents = 0;
    for (let i = 0; i < 35; i++) {
      const events = sim.step(1 / 60, {
        moveX: 0,
        moveY: 0,
        dash: false,
        jumpPressed: i === 0,
        interactPressed: false
      });
      openedEvents += events.filter((e) => e.type === 'qblock_opened').length;
    }

    // Single jump strike must consume strike flag and open ONLY ONE block
    expect(openedEvents).toBe(1);
    expect(sim.objects.filter((o) => o.opened).length).toBe(1);
  });

  it('TC-QA-S1-05 (AC-05): ignores empty dialogue arrays, ignores out-of-range NPC interaction, and uses Space to advance dialogue without jumping', () => {
    const dlg = new DialogueController();
    dlg.open('npc.prof_linh.name', []);
    expect(dlg.isOpen()).toBe(false);
    expect(dlg.getCurrentLineKey()).toBeNull();
    expect(dlg.advanceOrClose()).toBe(false);

    const bundle = loadStarterVillageBundle();
    const sim = new OverworldSimulation(bundle.map, bundle.mapItems.mapObjects);

    // Stand > 3 tiles away from all NPCs/signs at empty plaza coordinate (14, 15) facing down
    sim.setPlayerPositionPx(14 * 16 + 8, 15 * 16 + 8, 'down');
    sim.step(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: true
    });
    expect(sim.dialogue.isOpen()).toBe(false);

    // Stand facing Professor Linh (19, 10) from (19, 11), open dialogue, then press jumpPressed (Space)
    sim.setPlayerPositionPx(19 * 16 + 8, 11 * 16 + 8, 'up');
    sim.step(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: true
    });
    expect(sim.dialogue.isOpen()).toBe(true);
    expect(sim.dialogue.getCurrentLineKey()).toBe('npc.prof_linh.line1');

    // Pressing jumpPressed while dialogue is open must advance to line 2 and NEVER initiate a Z-jump
    sim.step(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: true,
      interactPressed: false
    });
    expect(sim.player.z).toBe(0);
    expect(sim.player.vz).toBe(0);
    expect(sim.dialogue.getCurrentLineKey()).toBe('npc.prof_linh.line2');
  });

  it('TC-QA-S1-06 (AC-06): rejects unsupported locales & duplicate notifications, clamps NaN/Infinity audio volumes, and keeps open dialogue intact across VI<->EN switch', () => {
    const i18n = createI18n('vi');
    let notifyCount = 0;
    i18n.subscribe(() => {
      notifyCount += 1;
    });

    // Invalid runtime locale strings & redundant same-locale assignment
    i18n.setLocale('fr' as unknown as Locale);
    i18n.setLocale('' as unknown as Locale);
    i18n.setLocale('vi');
    expect(i18n.getLocale()).toBe('vi');
    expect(notifyCount).toBe(0);
    expect(i18n.t('non.existent.translation.key')).toBe('[missing:non.existent.translation.key]');

    // NaN & Infinity volume inputs on AudioEngine
    const audio = new AudioEngine(Number.NaN, Number.POSITIVE_INFINITY);
    expect(audio.getBgmVolume()).toBe(0);
    expect(audio.getSfxVolume()).toBe(1);

    audio.setBgmVolume(Number.POSITIVE_INFINITY);
    audio.setSfxVolume(Number.NaN);
    expect(audio.getBgmVolume()).toBe(1);
    expect(audio.getSfxVolume()).toBe(0);
    audio.setBgmVolume(Number.NEGATIVE_INFINITY);
    expect(audio.getBgmVolume()).toBe(0);

    // Switch language mid-dialogue inside GameSessionController
    const session = new GameSessionController('vi');
    session.startNewJourney();
    session.tick(0.8);
    session.sim.setPlayerPositionPx(19 * 16 + 8, 11 * 16 + 8, 'up');
    session.tick(1 / 60, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: true,
      settingsPressed: false
    });
    expect(session.sim.dialogue.isOpen()).toBe(true);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.prof_linh.line1');

    session.setSettingsOpen(true);
    session.setLocale('en');
    session.setSettingsOpen(false);

    expect(session.sim.dialogue.isOpen()).toBe(true);
    expect(session.sim.dialogue.getCurrentLineKey()).toBe('npc.prof_linh.line1');
    expect(session.i18n.t(session.sim.dialogue.getSpeakerKey()!)).toBe('Professor Linh');
  });

  it('TC-QA-S1-07 (AC-07): cancels opposing simultaneous directional keys, prevents auto-repeat jump queueing, enforces D-Pad deadzone, and ignores mismatched touch pointer release', () => {
    const input = new UnifiedInputController();

    // Opposing horizontal (ArrowLeft + ArrowRight) and vertical (KeyW + KeyS) keys held together -> net 0
    input.onKeyDown('ArrowLeft');
    input.onKeyDown('ArrowRight');
    input.onKeyDown('KeyW');
    input.onKeyDown('KeyS');
    const cancelled = input.consumeFrame();
    expect(cancelled.moveX).toBe(0);
    expect(cancelled.moveY).toBe(0);
    input.resetAll();

    // OS keydown auto-repeat while Space is held must NOT queue multiple jumps
    input.onKeyDown('Space');
    input.onKeyDown('Space');
    input.onKeyDown('Space');
    expect(input.consumeFrame().jumpPressed).toBe(true);
    expect(input.consumeFrame().jumpPressed).toBe(false);
    input.onKeyUp('Space');

    // Touch D-Pad inside 15% deadzone (radius 44 => deadzone 6.6; dist(4, 3) = 5 <= 6.6)
    input.setTouchDpadVector(1, 4, 3, 44);
    const deadSnap = input.consumeFrame();
    expect(deadSnap.moveX).toBe(0);
    expect(deadSnap.moveY).toBe(0);

    // Drag outside deadzone on pointerId=1, then clearTouchDpad with unrelated pointerId=99
    input.setTouchDpadVector(1, 40, 0, 44);
    input.clearTouchDpad(99);
    const stillMoving = input.consumeFrame();
    expect(stillMoving.moveX).toBeGreaterThan(0.85);

    // Window blur / resetAll clears stuck keys & active pointers completely
    input.setTouchButtonDown('dash', 2);
    input.resetAll();
    const afterBlur = input.consumeFrame();
    expect(afterBlur.moveX).toBe(0);
    expect(afterBlur.moveY).toBe(0);
    expect(afterBlur.dash).toBe(false);
  });
});
