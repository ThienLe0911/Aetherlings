import { describe, expect, it } from 'vitest';
import { loadStarterVillageBundle } from '../../src/domain/dataLoader';
import { OverworldSimulation } from '../../src/domain/overworldSim';

describe('T-03: Mystery ? Block strike, NPC Dialogue lock & Safe East Gate block (TC-S1-09, TC-S1-10)', () => {
  it('TC-S1-09: awards Mystery ? Block items/coins exactly once on jump strike and rejects duplicate rewards', () => {
    const bundle = loadStarterVillageBundle();
    const sim = new OverworldSimulation(bundle.map, bundle.mapItems.mapObjects);
    const dt = 1 / 60;

    // Position player directly at village_qblock_courtyard (x=20, y=17)
    sim.setPlayerPositionPx(20 * 16 + 8, 17 * 16 + 10);

    let dingEvents = 0;
    for (let i = 0; i < 35; i++) {
      const events = sim.step(dt, {
        moveX: 0,
        moveY: 0,
        dash: false,
        jumpPressed: i === 0,
        interactPressed: false
      });
      dingEvents += events.filter((e) => e.type === 'qblock_opened').length;
    }

    expect(dingEvents).toBe(1);
    expect(sim.coins).toBe(50);
    expect(sim.inventory['aether_orb']).toBe(3);

    // Land completely, then jump and hit the exact same block a second time
    let secondRewardEvents = 0;
    let emptyBumpEvents = 0;
    for (let i = 0; i < 35; i++) {
      const events = sim.step(dt, {
        moveX: 0,
        moveY: 0,
        dash: false,
        jumpPressed: i === 0,
        interactPressed: false
      });
      secondRewardEvents += events.filter((e) => e.type === 'qblock_opened').length;
      emptyBumpEvents += events.filter((e) => e.type === 'qblock_empty').length;
    }

    expect(secondRewardEvents).toBe(0);
    expect(emptyBumpEvents).toBe(1);
    expect(sim.coins).toBe(50);
    expect(sim.inventory['aether_orb']).toBe(3);
  });

  it('TC-S1-10: locks player movement during NPC dialogue and safely pushes back at locked East Gate', () => {
    const bundle = loadStarterVillageBundle();
    const sim = new OverworldSimulation(bundle.map, bundle.mapItems.mapObjects);
    const dt = 1 / 60;

    // Stand 1 tile south of Professor Linh (19, 10) facing UP -> at (19, 11)
    sim.setPlayerPositionPx(19 * 16 + 8, 11 * 16 + 8, 'up');

    sim.step(dt, {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: true
    });

    expect(sim.dialogue.isOpen()).toBe(true);
    expect(sim.dialogue.getCurrentLineKey()).toBe('npc.prof_linh.line1');
    const lockedX = sim.player.x;
    const lockedY = sim.player.y;

    // Try walking left while dialogue is open -> position MUST NOT drift!
    for (let i = 0; i < 15; i++) {
      sim.step(dt, {
        moveX: -1,
        moveY: 0,
        dash: true,
        jumpPressed: false,
        interactPressed: false
      });
    }
    expect(sim.player.x).toBe(lockedX);
    expect(sim.player.y).toBe(lockedY);

    // Advance through line 2 and close dialogue
    sim.dialogue.advanceOrClose();
    expect(sim.dialogue.getCurrentLineKey()).toBe('npc.prof_linh.line2');
    sim.dialogue.advanceOrClose();
    expect(sim.dialogue.isOpen()).toBe(false);

    // Walk eastward into the East Gate portal at x=39, y=14 without flag_chosen_starter
    sim.setPlayerPositionPx(38 * 16 + 10, 14 * 16 + 8, 'right');
    for (let i = 0; i < 25; i++) {
      sim.step(dt, {
        moveX: 1,
        moveY: 0,
        dash: false,
        jumpPressed: false,
        interactPressed: false
      });
    }

    expect(sim.dialogue.isOpen()).toBe(true);
    expect(sim.dialogue.getCurrentLineKey()).toBe('portal.east_gate.locked_slice1');
    // Safely pushed back west of tile 39 inside the village
    expect(sim.player.x).toBeLessThan(39 * 16);
  });
});
