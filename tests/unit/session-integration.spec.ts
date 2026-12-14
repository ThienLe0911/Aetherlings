import { describe, expect, it } from 'vitest';
import { GameSessionController } from '../../src/domain/gameSession';

describe('T-05: Full Session Integration — Title -> Iris Transition -> HUD/Settings VI<->EN preservation (TC-S1-11)', () => {
  it('TC-S1-11: preserves exact player (x, y), inventory, coins and opened ? block state across VI -> EN -> VI switches and locks world while Settings is open', () => {
    const session = new GameSessionController('vi');
    expect(session.getScreen()).toBe('title');

    // Start new journey -> triggers Iris transition <= 800ms into overworld
    session.startNewJourney();
    session.tick(0.4); // 400ms -> past midpoint -> enters overworld
    expect(session.getScreen()).toBe('overworld');
    session.tick(0.4); // 800ms -> transition finished

    // Move player to (20, 17) to strike village_qblock_courtyard, then stand at tile (18, 14)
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

    // Place at (18, 14) => (296, 232)
    session.sim.setPlayerPositionPx(18 * 16 + 8, 14 * 16 + 8);
    const savedX = session.sim.player.x;
    const savedY = session.sim.player.y;

    // Open Settings modal -> movement inputs must NOT move player!
    session.setSettingsOpen(true);
    session.tick(1 / 60, {
      moveX: 1,
      moveY: 1,
      dash: true,
      jumpPressed: true,
      interactPressed: false,
      settingsPressed: false
    });
    expect(session.sim.player.x).toBe(savedX);
    expect(session.sim.player.y).toBe(savedY);

    // Switch VI -> EN -> check translations & state preservation
    session.setLocale('en');
    expect(session.getAreaTitle()).toBe('Origin Village');
    expect(session.sim.player.x).toBe(savedX);
    expect(session.sim.player.y).toBe(savedY);
    expect(session.sim.coins).toBe(50);
    expect(session.sim.inventory['aether_orb']).toBe(3);
    expect(session.getOpenedBlockUids()).toContain('village_qblock_courtyard');

    // Switch EN -> VI
    session.setLocale('vi');
    expect(session.getAreaTitle()).toBe('Làng Khởi Nguyên');
    expect(session.sim.player.x).toBe(savedX);
    expect(session.sim.player.y).toBe(savedY);

    session.setSettingsOpen(false);
  });
});
