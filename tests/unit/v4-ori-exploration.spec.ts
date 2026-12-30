import { describe, expect, it } from 'vitest';
import {
  createV4ExplorationState,
  getCollectedSealCount,
  startV4Attack,
  stepV4Exploration,
  switchV4Form
} from '../../src/v4/domain/explorationSim';
import { ForestAudioEngine } from '../../src/v4/engine/forestAudio';

describe('V4 Ori-Style Exploration & Skeletal Slice Domain', () => {
  it('supports bounds, coyote-time jump, double-jump, and landing on elevated ledges (AC-1)', () => {
    const s = createV4ExplorationState('moonlit');
    expect(s.platforms.length).toBeGreaterThanOrEqual(12);

    // Run off a ledge briefly -> coyote time still lets hero jump!
    s.hero.x = s.platforms[0].x;
    s.hero.y = s.platforms[0].y;
    s.hero.grounded = true;
    stepV4Exploration(s, { moveX: 1 }, 0.04);
    s.hero.grounded = false;
    s.hero.coyoteTimer = 0.06;
    stepV4Exploration(s, { moveX: 0, jumpPressed: true }, 0.02);
    expect(s.hero.vy).toBeGreaterThan(10);

    // Double jump mid-air (natural air-kick, ZERO sprite spin!)
    stepV4Exploration(s, { moveX: 0 }, 0.05);
    stepV4Exploration(s, { moveX: 0, jumpPressed: true }, 0.02);
    expect(s.hero.action).toBe('double_jump');
    expect(s.hero.jumpsRemaining).toBe(0);
    expect(s.hero.doubleJumpSpin).toBe(0);

    // Tight platform bounding box (halfW = width * 0.46) prevents standing on empty air past edge
    const p0 = s.platforms[0];
    s.hero.x = p0.x + p0.width * 0.5 + 0.15;
    s.hero.y = p0.y + 0.05;
    s.hero.vy = -4.0;
    s.hero.grounded = false;
    stepV4Exploration(s, { moveX: 0 }, 0.04);
    expect(s.hero.grounded).toBe(false);
    expect(s.hero.y).toBeLessThan(p0.y);
  });

  it('blocks passage at Bramble Wall until shattered (2 hits Moonlit / 1 hit Knight) (AC-2)', () => {
    const s = createV4ExplorationState('moonlit');
    s.hero.x = s.brambleWall.x - 1.5;
    s.hero.y = 0;
    s.hero.facing = 1;

    // Try walking through intact wall
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 1 }, 0.04);
    expect(s.hero.x).toBeLessThan(s.brambleWall.x);

    // Knight shatters in 1 hit!
    switchV4Form(s, 'knight');
    startV4Attack(s, 'combo');
    for (let i = 0; i < 25; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(s.brambleWall.broken).toBe(true);

    // Now walks right through freely
    for (let i = 0; i < 30; i += 1) stepV4Exploration(s, { moveX: 1 }, 0.04);
    expect(s.hero.x).toBeGreaterThan(s.brambleWall.x);
  });

  it('seals Spirit Gate until 3/3 seals collected, opens at Pedestal, and reveals Sanctuary mystery (AC-3)', () => {
    const s = createV4ExplorationState('moonlit');
    s.hero.x = s.gateX - 1.2;
    s.hero.y = 0;
    for (let i = 0; i < 20; i += 1) stepV4Exploration(s, { moveX: 1 }, 0.04);
    expect(s.hero.x).toBeLessThan(s.gateX);
    expect(s.gateState).toBe('sealed');

    // Collect all 3 seals
    for (const seal of s.seals) {
      s.hero.x = seal.x;
      s.hero.y = seal.y - 1.0;
      stepV4Exploration(s, { moveX: 0 }, 0.02);
    }
    expect(getCollectedSealCount(s)).toBe(3);

    // Approach Pedestal -> awakens gate
    s.hero.x = s.pedestalX;
    s.hero.y = 0;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(s.gateState).toBe('opening');

    for (let i = 0; i < 40; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.05);
    expect(s.gateState).toBe('open');

    // Walk into Sanctuary & touch Memory Heart
    s.hero.x = s.heartX;
    s.hero.y = s.heartY - 1.2;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(s.mysteryRevealed).toBe(true);
  });

  it('executes 3-hit combo, switches forms, fires Moonlit Wisp, and defeats wolves (AC-4)', () => {
    const s = createV4ExplorationState('moonlit');
    const w = s.wolves[0];
    s.hero.x = w.x - 1.8;
    s.hero.y = 0;
    s.hero.facing = 1;

    const hp0 = w.hp;
    startV4Attack(s, 'combo');
    for (let i = 0; i < 22; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(w.hp).toBeLessThan(hp0);

    // Wait for Wisp bolt
    let sawWisp = false;
    for (let i = 0; i < 50; i += 1) {
      stepV4Exploration(s, { moveX: 0 }, 0.04);
      if (s.projectiles.some((p) => p.kind === 'wisp')) sawWisp = true;
    }
    expect(sawWisp).toBe(true);

    // Switch to knight and finish off wolf
    switchV4Form(s, 'knight');
    s.hero.x = w.x - 2.0;
    s.hero.facing = 1;
    w.hp = 10;
    startV4Attack(s, 'skill1');
    for (let i = 0; i < 25; i += 1) stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(w.alive).toBe(false);
  });

  it('supports Tier 0 sunken hollow drop-through, bounce mushrooms, wall-slide/wall-jump, updrafts & feline prowl/crouch (V5.0)', () => {
    const s = createV4ExplorationState('moonlit');

    // Crouch on flat ground
    s.hero.x = -26.0;
    s.hero.y = 0;
    s.hero.vx = 0;
    s.hero.grounded = true;
    stepV4Exploration(s, { moveX: 0, downPressed: true }, 0.03);
    expect(s.hero.action).toBe('crouch');

    // Feline prowl at low speed -> smooth blend into gallop run
    s.hero.vx = 1.4;
    s.hero.gaitBlend = 0.05;
    stepV4Exploration(s, { moveX: 0.3 }, 0.03);
    expect(s.hero.action).toBe('prowl');

    // Drop through root grate bridge into Tier 0 Sunken Root Hollow (y = -4.2)
    s.hero.x = -20.8;
    s.hero.y = 0;
    s.hero.grounded = true;
    stepV4Exploration(s, { moveX: 0, downPressed: true }, 0.03);
    expect(s.hero.grounded).toBe(false);
    expect(s.hero.dropThroughTimer).toBeGreaterThan(0);

    // Bounce Mushroom launches hero skyward out of sunken hollow!
    const bp = s.bouncePads[0];
    s.hero.x = bp.x;
    s.hero.y = bp.y + 0.2;
    s.hero.vy = -2.0;
    stepV4Exploration(s, { moveX: 0 }, 0.02);
    expect(s.hero.vy).toBeGreaterThan(18);
    expect(bp.squishTimer).toBeGreaterThan(0);

    // Airborne wall-slide & wall-jump on mossy climbing tree trunk!
    const cw = s.climbWalls[1];
    s.hero.x = cw.x - 0.8;
    s.hero.y = 5.0;
    s.hero.vy = -8.0;
    s.hero.grounded = false;
    stepV4Exploration(s, { moveX: 1 }, 0.03);
    expect(s.hero.action).toBe('wall_slide');
    expect(s.hero.vy).toBeGreaterThanOrEqual(-3.0);

    stepV4Exploration(s, { moveX: 0, jumpPressed: true }, 0.03);
    expect(s.hero.vy).toBeGreaterThan(12);
    expect(s.hero.vx).toBeLessThan(0);

    // Wind updraft accelerates airborne fox upward
    const ud = s.updrafts[1];
    s.hero.x = ud.x;
    s.hero.y = 3.0;
    s.hero.vy = 0;
    s.hero.grounded = false;
    stepV4Exploration(s, { moveX: 0 }, 0.04);
    expect(s.hero.vy).toBeGreaterThan(0);
  });

  it('handles ForestAudioEngine mute toggle, safe headless playback & disposal (V7.0)', () => {
    const audio = new ForestAudioEngine();
    const initial = audio.isMuted();
    expect(audio.toggleMute()).toBe(!initial);
    audio.setMuted(false);
    expect(audio.isMuted()).toBe(false);
    audio.unlock();
    audio.playEvent({ type: 'form_switch', form: 'knight' });
    audio.playEvent({ type: 'attack_swing', form: 'moonlit' });
    audio.playEvent({ type: 'hit', crit: true });
    audio.playEvent({ type: 'gate_awakening' });
    audio.dispose();
    expect(() => audio.playEvent({ type: 'jump' })).not.toThrow();
  });

  it('supports variable jump height (short-hop vs hold) and snappy capped descent (V7.1)', () => {
    const shortS = createV4ExplorationState('moonlit');
    const fullS = createV4ExplorationState('moonlit');
    shortS.hero.x = -26; fullS.hero.x = -26;
    shortS.hero.y = 0; fullS.hero.y = 0;
    shortS.hero.grounded = true; fullS.hero.grounded = true;

    let maxShortY = 0;
    let maxFullY = 0;
    for (let i = 0; i < 45; i += 1) {
      stepV4Exploration(shortS, { moveX: 0, jumpPressed: i === 0, jumpHeld: false }, 0.02);
      stepV4Exploration(fullS, { moveX: 0, jumpPressed: i === 0, jumpHeld: true }, 0.02);
      maxShortY = Math.max(maxShortY, shortS.hero.y);
      maxFullY = Math.max(maxFullY, fullS.hero.y);
    }
    expect(maxFullY).toBeGreaterThan(maxShortY + 0.7);

    // Terminal velocity clamps cleanly at -24.0 during long drops
    const dropS = createV4ExplorationState('moonlit');
    dropS.hero.x = -26;
    dropS.hero.y = 50;
    dropS.hero.grounded = false;
    dropS.hero.vy = -10;
    for (let i = 0; i < 40; i += 1) stepV4Exploration(dropS, { moveX: 0 }, 0.02);
    expect(dropS.hero.vy).toBeGreaterThanOrEqual(-24.0);
  });

  it('keeps facing right when jumping right past the first mossy trunk cw_w1 (V7.2.1 regression)', () => {
    const s = createV4ExplorationState('moonlit');
    s.hero.x = -33.0;
    s.hero.y = 0;
    s.hero.facing = 1;
    s.hero.grounded = true;

    for (let i = 0; i < 28; i += 1) {
      stepV4Exploration(s, { moveX: 1, jumpPressed: i === 0, jumpHeld: true }, 0.016);
      expect(s.hero.facing).toBe(1);
      if (s.hero.vy > -0.5) {
        expect(s.hero.action).not.toBe('wall_slide');
      }
    }
  });
});
