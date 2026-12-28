import { describe, expect, it } from 'vitest';
import {
  V3_RESPAWN_DELAY,
  V3_WORLD_MAX_X,
  V3_WORLD_MIN_X,
  createV3SliceState,
  startV3Attack,
  stepV3Slice,
  switchV3Form,
  triggerV3Dash
} from '../../src/v3/domain/sliceSim';

describe('V3 Wide Panoramic Vertical Slice — Pure Domain Simulation', () => {
  it('clamps wide bounds, supports jump + double-jump, and lands on one-way ledges (AC-1)', () => {
    const state = createV3SliceState('moonlit');
    for (let i = 0; i < 120; i += 1) {
      stepV3Slice(state, { moveX: -1 }, 0.05);
    }
    expect(state.hero.x).toBeGreaterThanOrEqual(V3_WORLD_MIN_X + 0.99);

    for (let i = 0; i < 200; i += 1) {
      stepV3Slice(state, { moveX: 1 }, 0.05);
    }
    expect(state.hero.x).toBeLessThanOrEqual(V3_WORLD_MAX_X - 0.99);

    // Jump + Double Jump
    const s2 = createV3SliceState('moonlit');
    s2.hero.x = s2.platforms[0].x;
    stepV3Slice(s2, { moveX: 0, jumpPressed: true }, 0.02);
    expect(s2.hero.grounded).toBe(false);
    expect(s2.hero.jumpsRemaining).toBe(1);
    const yAfterJump = s2.hero.y;

    stepV3Slice(s2, { moveX: 0 }, 0.05);
    stepV3Slice(s2, { moveX: 0, jumpPressed: true }, 0.02);
    expect(s2.hero.jumpsRemaining).toBe(0);
    expect(s2.hero.action).toBe('double_jump');
    expect(s2.hero.y).toBeGreaterThan(yAfterJump);

    // Wait for landing on platform ledge (y = 2.4)
    let landedOnLedge = false;
    for (let i = 0; i < 60; i += 1) {
      stepV3Slice(s2, { moveX: 0 }, 0.03);
      if (s2.hero.grounded && Math.abs(s2.hero.y - s2.platforms[0].y) < 0.05) {
        landedOnLedge = true;
        break;
      }
    }
    expect(landedOnLedge).toBe(true);
  });

  it('progresses attack1 -> attack2 -> attack3 through anticipation, swing, follow_through (AC-2)', () => {
    const state = createV3SliceState('moonlit');
    const seenPhases = new Set<string>();
    expect(startV3Attack(state, 'combo')).toBe(true);
    expect(state.hero.action).toBe('attack1');
    seenPhases.add(state.hero.attackPhase);

    for (let i = 0; i < 20; i += 1) {
      stepV3Slice(state, { moveX: 0 }, 0.02);
      if (state.hero.attackPhase !== 'none') seenPhases.add(state.hero.attackPhase);
      if (state.hero.action === 'idle') break;
    }
    expect(seenPhases.has('anticipation')).toBe(true);
    expect(seenPhases.has('swing')).toBe(true);
    expect(seenPhases.has('follow_through')).toBe(true);

    // Chain to attack2 -> attack3
    expect(startV3Attack(state, 'combo')).toBe(true);
    expect(state.hero.action).toBe('attack2');
    for (let i = 0; i < 25; i += 1) stepV3Slice(state, { moveX: 0 }, 0.02);
    expect(startV3Attack(state, 'combo')).toBe(true);
    expect(state.hero.action).toBe('attack3');
  });

  it('switches all 3 Ori forms and fires distinct signature Skill 1 visuals (AC-3)', () => {
    // Moonlit -> spin360
    const moon = createV3SliceState('moonlit');
    startV3Attack(moon, 'skill1');
    for (let i = 0; i < 10; i += 1) stepV3Slice(moon, { moveX: 0 }, 0.02);
    expect(moon.slashes.some((s) => s.kind === 'spin360')).toBe(true);

    // Fox -> crescent_burst + piercing projectile
    const fox = createV3SliceState('moonlit');
    expect(switchV3Form(fox, 'fox')).toBe(true);
    startV3Attack(fox, 'skill1');
    for (let i = 0; i < 10; i += 1) stepV3Slice(fox, { moveX: 0 }, 0.02);
    expect(fox.slashes.some((s) => s.kind === 'crescent_burst')).toBe(true);
    expect(fox.projectiles.some((p) => p.kind === 'crescent')).toBe(true);

    // Knight -> cross_x
    const knight = createV3SliceState('moonlit');
    expect(switchV3Form(knight, 'knight')).toBe(true);
    startV3Attack(knight, 'skill1');
    for (let i = 0; i < 10; i += 1) stepV3Slice(knight, { moveX: 0 }, 0.02);
    expect(knight.slashes.some((s) => s.kind === 'cross_x')).toBe(true);
  });

  it('grants dash i-frames and knocks out / respawns Shadow Briar after 2.5s (AC-4)', () => {
    const state = createV3SliceState('knight');
    expect(triggerV3Dash(state, 1)).toBe(true);
    expect(state.hero.iframeTimer).toBeGreaterThan(0);

    // Put hero right next to briar_1 and KO it
    const foe = state.enemies[0];
    state.hero.x = foe.x - 1.5;
    state.hero.facing = 1;
    foe.hp = 10;
    state.hero.dashTimer = 0;
    startV3Attack(state, 'skill1');
    for (let i = 0; i < 20; i += 1) stepV3Slice(state, { moveX: 0 }, 0.02);
    expect(foe.alive).toBe(false);

    // Advance past respawn delay
    const ticks = Math.ceil((V3_RESPAWN_DELAY + 0.5) / 0.05);
    for (let i = 0; i < ticks; i += 1) stepV3Slice(state, { moveX: 0 }, 0.05);
    expect(foe.alive).toBe(true);
    expect(foe.hp).toBe(foe.maxHp);
  });
});
