import { describe, expect, it } from 'vitest';
import {
  applyPlayerDamage,
  createCombatState,
  spawnEnemyForTest,
  stepCombat,
  switchPlayerForm,
  triggerAttack,
  triggerDash,
  triggerSkill1,
  triggerSkill2
} from '../../src/v2/domain/combatSim';
import { ORI_FORMS } from '../../src/v2/domain/forms';

describe('V2-1: Ori-inspired Forms A/B/C & Real-time Combat Simulation', () => {
  it('switches across moonlit, fox, knight keeping HP ratio and honoring 0.35s cooldown (AC-1)', () => {
    const state = createCombatState('1-1');
    state.player.hp = state.player.maxHp * 0.5;

    const toFox = switchPlayerForm(state, 'fox');
    expect(toFox).toBe(true);
    expect(state.player.form).toBe('fox');
    expect(state.player.hp / state.player.maxHp).toBeCloseTo(0.5, 2);
    expect(state.player.maxHp).toBeLessThan(ORI_FORMS.moonlit.baseMaxHp);

    // Immediate switch blocked by cooldown
    expect(switchPlayerForm(state, 'knight')).toBe(false);
    expect(state.player.form).toBe('fox');

    for (let i = 0; i < 8; i += 1) {
      stepCombat(state, { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0 }, 0.05);
    }
    expect(switchPlayerForm(state, 'knight')).toBe(true);
    expect(state.player.form).toBe('knight');
    expect(state.player.hp / state.player.maxHp).toBeCloseTo(0.5, 2);
    expect(state.player.maxHp).toBeGreaterThan(ORI_FORMS.moonlit.baseMaxHp);
  });

  it('normalizes diagonal movement and clamps to arena bounds and pillars (AC-2)', () => {
    const straight = createCombatState('1-1');
    const diagonal = createCombatState('1-1');
    straight.pillars = [];
    diagonal.pillars = [];
    straight.enemies = [];
    diagonal.enemies = [];

    const startX = straight.player.x;
    const startZ = straight.player.z;
    stepCombat(straight, { moveX: 1, moveZ: 0, aimX: 1, aimZ: 0 }, 0.05);
    stepCombat(diagonal, { moveX: 1, moveZ: 1, aimX: 1, aimZ: 0 }, 0.05);

    const dStraight = Math.hypot(straight.player.x - startX, straight.player.z - startZ);
    const dDiag = Math.hypot(diagonal.player.x - startX, diagonal.player.z - startZ);
    expect(dDiag).toBeCloseTo(dStraight, 4);

    // Clamp at outer arena edge
    for (let i = 0; i < 120; i += 1) {
      stepCombat(straight, { moveX: 1, moveZ: 0, aimX: 1, aimZ: 0 }, 0.05);
    }
    expect(straight.player.x).toBeLessThanOrEqual(straight.arenaRadius - straight.player.radius + 0.001);

    // Push out of pillar collision
    const pillarState = createCombatState('1-1');
    pillarState.enemies = [];
    pillarState.pillars = [{ id: 'p1', x: 2, z: 0, radius: 1.2 }];
    pillarState.player.x = 2.05;
    pillarState.player.z = 0;
    stepCombat(pillarState, { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0 }, 0.016);
    const distFromPillar = Math.hypot(pillarState.player.x - 2, pillarState.player.z);
    expect(distFromPillar).toBeGreaterThanOrEqual(1.2 + pillarState.player.radius - 0.01);
  });

  it('executes 3-hit escalating combo and resets after combo window expires (AC-3)', () => {
    const state = createCombatState('1-1');
    state.pillars = [];
    state.enemies = [];
    const e = spawnEnemyForTest(state, 'stalker', 1.6, 0, 500);

    const hp0 = e.hp;
    expect(triggerAttack(state, 1, 0)).toBe(true);
    const dmg1 = hp0 - e.hp;
    expect(state.player.comboStep).toBe(1);
    expect(dmg1).toBeGreaterThan(0);

    for (let i = 0; i < 6; i += 1) {
      stepCombat(state, { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0 }, 0.05);
    }
    const hp1 = e.hp;
    expect(triggerAttack(state, 1, 0)).toBe(true);
    const dmg2 = hp1 - e.hp;
    expect(state.player.comboStep).toBe(2);
    expect(dmg2).toBeGreaterThan(dmg1);

    for (let i = 0; i < 7; i += 1) {
      stepCombat(state, { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0 }, 0.05);
    }
    const hp2 = e.hp;
    expect(triggerAttack(state, 1, 0)).toBe(true);
    const dmg3 = hp2 - e.hp;
    expect(state.player.comboStep).toBe(3);
    expect(dmg3).toBeGreaterThan(dmg2);

    // Wait beyond combo reset window
    for (let i = 0; i < 22; i += 1) {
      stepCombat(state, { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0 }, 0.05);
    }
    expect(triggerAttack(state, 1, 0)).toBe(true);
    expect(state.player.comboStep).toBe(1);
  });

  it('grants dash i-frames and gives fox longer dash & shorter cooldown than moonlit (AC-4)', () => {
    const moon = createCombatState('1-1');
    const fox = createCombatState('1-1');
    moon.pillars = [];
    fox.pillars = [];
    moon.enemies = [];
    fox.enemies = [];
    switchPlayerForm(fox, 'fox');

    expect(triggerDash(moon, 1, 0)).toBe(true);
    expect(triggerDash(fox, 1, 0)).toBe(true);

    const hpBefore = moon.player.hp;
    const tookDamage = applyPlayerDamage(moon, 35);
    expect(tookDamage).toBe(false);
    expect(moon.player.hp).toBe(hpBefore);

    for (let i = 0; i < 12; i += 1) {
      stepCombat(moon, { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0 }, 0.03);
      stepCombat(fox, { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0 }, 0.03);
    }

    expect(fox.player.x).toBeGreaterThan(moon.player.x);
    expect(fox.player.dashCooldown).toBeLessThan(moon.player.dashCooldown);
  });

  it('triggers distinct form Skill 1 behaviors and universal Runic Burst Skill 2 (AC-5)', () => {
    // Moonlit: 360 AoE Acrobatic Slash hits enemy behind player
    const moon = createCombatState('1-1');
    moon.pillars = [];
    moon.enemies = [];
    const behind = spawnEnemyForTest(moon, 'stalker', -2.4, 0, 200);
    expect(triggerSkill1(moon, 1, 0)).toBe(true);
    expect(behind.hp).toBeLessThan(200);

    // Fox: Crescent Wave spawns piercing projectile
    const fox = createCombatState('1-1');
    fox.pillars = [];
    fox.enemies = [];
    switchPlayerForm(fox, 'fox');
    expect(triggerSkill1(fox, 1, 0)).toBe(true);
    expect(fox.projectiles.some((p) => p.kind === 'crescent')).toBe(true);

    // Knight: Cross-Slash breaks shields much harder than Moonlit
    const knight = createCombatState('1-1');
    knight.pillars = [];
    knight.enemies = [];
    switchPlayerForm(knight, 'knight');
    const shieldedByKnight = spawnEnemyForTest(knight, 'golem', 2.0, 0, 400);
    shieldedByKnight.shield = 120;
    shieldedByKnight.maxShield = 120;
    expect(triggerSkill1(knight, 1, 0)).toBe(true);

    const moonShield = createCombatState('1-1');
    moonShield.pillars = [];
    moonShield.enemies = [];
    const shieldedByMoon = spawnEnemyForTest(moonShield, 'golem', 2.0, 0, 400);
    shieldedByMoon.shield = 120;
    shieldedByMoon.maxShield = 120;
    triggerSkill1(moonShield, 1, 0);

    expect(shieldedByKnight.shield).toBeLessThan(shieldedByMoon.shield);

    // Universal Runic Burst Skill 2
    const burst = createCombatState('1-1');
    burst.pillars = [];
    burst.enemies = [];
    const target = spawnEnemyForTest(burst, 'stalker', 3.2, 0, 300);
    expect(triggerSkill2(burst)).toBe(true);
    expect(target.hp).toBeLessThan(300);
    expect(burst.player.skill2Cooldown).toBeGreaterThan(0);
    expect(triggerSkill2(burst)).toBe(false);
  });

  it('fires auto-targeted Wisp Companion bolts only in moonlit form (AC-6)', () => {
    const moon = createCombatState('1-1');
    moon.pillars = [];
    moon.enemies = [];
    spawnEnemyForTest(moon, 'stalker', 4.5, 0, 200);

    let sawWisp = false;
    for (let i = 0; i < 45; i += 1) {
      stepCombat(moon, { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0 }, 0.05);
      if (moon.projectiles.some((p) => p.kind === 'wisp')) sawWisp = true;
    }
    expect(sawWisp).toBe(true);

    const fox = createCombatState('1-1');
    fox.pillars = [];
    fox.enemies = [];
    switchPlayerForm(fox, 'fox');
    spawnEnemyForTest(fox, 'stalker', 4.5, 0, 200);
    let foxSawWisp = false;
    for (let i = 0; i < 45; i += 1) {
      stepCombat(fox, { moveX: 0, moveZ: 0, aimX: 1, aimZ: 0 }, 0.05);
      if (fox.projectiles.some((p) => p.kind === 'wisp')) foxSawWisp = true;
    }
    expect(foxSawWisp).toBe(false);
  });
});
