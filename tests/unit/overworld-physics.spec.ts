import { describe, expect, it } from 'vitest';
import { loadStarterVillageBundle } from '../../src/domain/dataLoader';
import { OverworldSimulation } from '../../src/domain/overworldSim';
import { CollisionType, type MapConfig } from '../../src/domain/types';

function makeTestArenaMap(): MapConfig {
  const base = loadStarterVillageBundle().map;
  const W = 20;
  const H = 20;
  const fill = (val: number) => new Array(W * H).fill(val);
  const collision = fill(CollisionType.WALKABLE);

  // Place a solid pillar at tile (10, 8) => pixel X [160..176], Y [128..144]
  collision[8 * W + 10] = CollisionType.SOLID;

  // Place a horizontal south ledge across y=12 (x=4..8) => pixel Y [192..208]
  for (let x = 4; x <= 8; x++) {
    collision[12 * W + x] = CollisionType.LEDGE_SOUTH;
  }

  // Place a 1-tile stream gap at (14, 14) flanked by deep water above/below
  collision[13 * W + 14] = CollisionType.WATER;
  collision[14 * W + 14] = CollisionType.STREAM_GAP;
  collision[15 * W + 14] = CollisionType.WATER;

  return {
    ...base,
    width: W,
    height: H,
    spawn: { x: 5, y: 5, facing: 'right' },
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

describe('T-03: Overworld 2.5D Physics — Walk, Dash, Corner Slide & Z-Axis Jump (TC-S1-05..TC-S1-08)', () => {
  it('TC-S1-05: normalizes diagonal movement and applies 1.55x speed + dust events when Dashing', () => {
    const dt = 1 / 60;

    // 1. Straight walk for 60 frames (1 second)
    const simWalk = new OverworldSimulation(makeTestArenaMap(), []);
    const startX = simWalk.player.x;
    for (let i = 0; i < 60; i++) {
      simWalk.step(dt, { moveX: 1, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
    }
    const walkDist = simWalk.player.x - startX;

    // 2. Diagonal walk (1, 1) -> Euclidean distance must match straight walkDist
    const simDiag = new OverworldSimulation(makeTestArenaMap(), []);
    const d0x = simDiag.player.x;
    const d0y = simDiag.player.y;
    for (let i = 0; i < 60; i++) {
      simDiag.step(dt, { moveX: 1, moveY: 1, dash: false, jumpPressed: false, interactPressed: false });
    }
    const diagDist = Math.hypot(simDiag.player.x - d0x, simDiag.player.y - d0y);
    expect(Math.abs(diagDist - walkDist)).toBeLessThan(0.5);

    // 3. Straight Dash -> 1.55x distance & emits dash_dust
    const simDash = new OverworldSimulation(makeTestArenaMap(), []);
    let dustCount = 0;
    for (let i = 0; i < 60; i++) {
      const events = simDash.step(dt, {
        moveX: 1,
        moveY: 0,
        dash: true,
        jumpPressed: false,
        interactPressed: false
      });
      dustCount += events.filter((e) => e.type === 'dash_dust').length;
    }
    const dashDist = simDash.player.x - startX;
    const ratio = dashDist / walkDist;
    expect(ratio).toBeGreaterThanOrEqual(1.53);
    expect(ratio).toBeLessThanOrEqual(1.57);
    expect(dustCount).toBeGreaterThan(0);
  });

  it('TC-S1-06: blocks dead-on wall collision cleanly and corner-slides when clipped by <= 4px', () => {
    // Solid pillar at tile (10, 8) => X [160..176], Y [128..144]
    const dt = 1 / 60;

    // Case A: Dead-on center hit at Y = 136 moving right into X = 160
    const simHeadOn = new OverworldSimulation(makeTestArenaMap(), []);
    simHeadOn.setPlayerPositionPx(150, 136);
    for (let i = 0; i < 30; i++) {
      simHeadOn.step(dt, { moveX: 1, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
    }
    expect(simHeadOn.player.x).toBeLessThanOrEqual(160);
    expect(Math.round(simHeadOn.player.y)).toBe(136);

    // Case B: Glancing top edge by 3px (player hitbox slightly overlaps top edge of Y=128 while row Y=7 is open)
    const simSlide = new OverworldSimulation(makeTestArenaMap(), []);
    // Player half-height is 5px; placing center Y at 125.5 means bottom edge is 130.5 -> 2.5px overlap (<= 4px!)
    simSlide.setPlayerPositionPx(150, 125.5);
    for (let i = 0; i < 45; i++) {
      simSlide.step(dt, { moveX: 1, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
    }
    // Player smoothly slid upward and cleared past X = 165!
    expect(simSlide.player.x).toBeGreaterThan(165);
  });

  it('TC-S1-07: blocks ledge & 1-tile stream gap at z=0, and crosses both cleanly while jumping (z > 0)', () => {
    const dt = 1 / 60;

    // 1. Walking south into LEDGE_SOUTH at y=12 (pixel Y = 192..208) at z=0 is blocked
    const simWalkLedge = new OverworldSimulation(makeTestArenaMap(), []);
    simWalkLedge.setPlayerPositionPx(6 * 16 + 8, 11 * 16 + 10);
    for (let i = 0; i < 30; i++) {
      simWalkLedge.step(dt, { moveX: 0, moveY: 1, dash: false, jumpPressed: false, interactPressed: false });
    }
    expect(simWalkLedge.player.y).toBeLessThan(12 * 16 + 2);

    // 2. Jumping south across LEDGE_SOUTH succeeds & shadow shrinks while z > 0
    const simJumpLedge = new OverworldSimulation(makeTestArenaMap(), []);
    simJumpLedge.setPlayerPositionPx(6 * 16 + 8, 11 * 16 + 10);
    let minShadowScale = 1;
    for (let i = 0; i < 40; i++) {
      simJumpLedge.step(dt, {
        moveX: 0,
        moveY: 1,
        dash: true,
        jumpPressed: i === 0,
        interactPressed: false
      });
      minShadowScale = Math.min(minShadowScale, simJumpLedge.getShadowScale());
    }
    expect(minShadowScale).toBeLessThan(0.85);
    expect(simJumpLedge.player.y).toBeGreaterThan(13 * 16);

    // 3. Stream gap at tile (14, 14) [X: 224..240]: blocked at z=0, crossed with Dash + Jump!
    const simGap = new OverworldSimulation(makeTestArenaMap(), []);
    simGap.setPlayerPositionPx(13 * 16 + 10, 14 * 16 + 8);
    for (let i = 0; i < 20; i++) {
      simGap.step(dt, { moveX: 1, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
    }
    expect(simGap.player.x).toBeLessThan(14 * 16 + 1);

    // Now Dash + Jump across!
    for (let i = 0; i < 35; i++) {
      simGap.step(dt, {
        moveX: 1,
        moveY: 0,
        dash: true,
        jumpPressed: i === 0,
        interactPressed: false
      });
    }
    expect(simGap.player.x).toBeGreaterThan(15 * 16 + 2);
  });

  it('TC-S1-08: prevents double-jumping mid-air and nudges player safely to dry land if landing on a gap tile', () => {
    const dt = 1 / 60;
    const sim = new OverworldSimulation(makeTestArenaMap(), []);
    sim.step(dt, { moveX: 0, moveY: 0, dash: false, jumpPressed: true, interactPressed: false });
    const vzAfterFirstJump = sim.player.vz;
    expect(sim.player.z).toBeGreaterThan(0);

    // Advance 8 frames so vz decreases, then spam jumpPressed again mid-air
    for (let i = 0; i < 8; i++) {
      sim.step(dt, { moveX: 0, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
    }
    const vzMidAir = sim.player.vz;
    expect(vzMidAir).toBeLessThan(vzAfterFirstJump);

    sim.step(dt, { moveX: 0, moveY: 0, dash: false, jumpPressed: true, interactPressed: false });
    // Must continue falling under gravity, NOT reset back up to vzAfterFirstJump!
    expect(sim.player.vz).toBeLessThan(vzMidAir);

    // Simulate stalling mid-jump and touching down right inside STREAM_GAP tile (14, 14)
    const simStall = new OverworldSimulation(makeTestArenaMap(), []);
    simStall.setPlayerPositionPx(13 * 16 + 11, 14 * 16 + 8);
    simStall.step(dt, { moveX: 1, moveY: 0, dash: false, jumpPressed: true, interactPressed: false });
    // Move slightly over gap center (X = 14*16 + 7 = 231) and let gravity finish landing with moveX = 0
    for (let i = 0; i < 8; i++) {
      simStall.step(dt, { moveX: 1, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
    }
    for (let i = 0; i < 40; i++) {
      simStall.step(dt, { moveX: 0, moveY: 0, dash: false, jumpPressed: false, interactPressed: false });
    }
    expect(simStall.player.z).toBe(0);
    const landedTileX = Math.floor(simStall.player.x / 16);
    const landedTileY = Math.floor(simStall.player.y / 16);
    // Must NOT remain stranded on the STREAM_GAP tile (14, 14)!
    expect(!(landedTileX === 14 && landedTileY === 14)).toBe(true);
  });
});
