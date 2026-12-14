import { describe, expect, it } from 'vitest';
import { AudioEngine } from '../../src/engine/audio';
import { UnifiedInputController } from '../../src/engine/input';

describe('T-04: Multi-device Unified Input (Keyboard + Multi-touch Virtual D-Pad) & WebAudio Synth (TC-S1-12, TC-S1-13)', () => {
  it('TC-S1-12: clamps volume to [0, 1], does not autoplay before unlock(), and survives headless env without AudioContext', () => {
    const audio = new AudioEngine(0.75, 0.85);
    expect(audio.isUnlocked()).toBe(false);
    expect(audio.getBgmVolume()).toBe(0.75);
    expect(audio.getSfxVolume()).toBe(0.85);

    // Boundary & negative volume inputs
    audio.setBgmVolume(-0.5);
    expect(audio.getBgmVolume()).toBe(0);
    audio.setBgmVolume(1.5);
    expect(audio.getBgmVolume()).toBe(1);

    audio.setSfxVolume(-1);
    expect(audio.getSfxVolume()).toBe(0);
    audio.setSfxVolume(2.2);
    expect(audio.getSfxVolume()).toBe(1);

    // Playing cues before unlock or without hardware AudioContext must never throw
    expect(() => audio.startBgm('bgm_village_breeze')).not.toThrow();
    expect(() => audio.playSfx('sfx_qblock_ding')).not.toThrow();
    expect(audio.isUnlocked()).toBe(false);

    // Unlock safely in Node environment (no AudioContext) without throwing
    expect(() => audio.unlock()).not.toThrow();
  });

  it('TC-S1-13: tracks multi-touch pointers independently across Virtual D-Pad, Dash hold, and Jump tap', () => {
    const input = new UnifiedInputController();

    // Pointer 1 presses D-Pad centered at (80, 200), dragging right to (115, 200)
    input.setTouchDpadVector(1, 35, 0, 42);
    // Pointer 2 holds Dash
    input.setTouchButtonDown('dash', 2);
    // Pointer 3 taps Jump
    input.setTouchButtonDown('jump', 3);

    const frame1 = input.consumeFrame();
    expect(frame1.moveX).toBeGreaterThan(0.7);
    expect(Math.abs(frame1.moveY)).toBeLessThan(0.05);
    expect(frame1.dash).toBe(true);
    expect(frame1.jumpPressed).toBe(true);

    // Release Pointer 3 (Jump) only -> Pointer 1 (moveX) and Pointer 2 (dash) stay active, jumpPressed is edge-triggered false!
    input.setTouchButtonUp('jump', 3);
    const frame2 = input.consumeFrame();
    expect(frame2.moveX).toBeGreaterThan(0.7);
    expect(frame2.dash).toBe(true);
    expect(frame2.jumpPressed).toBe(false);

    // Release Pointer 1 (D-Pad) -> movement stops while Dash stays held until Pointer 2 releases
    input.clearTouchDpad(1);
    const frame3 = input.consumeFrame();
    expect(frame3.moveX).toBe(0);
    expect(frame3.moveY).toBe(0);
    expect(frame3.dash).toBe(true);

    input.setTouchButtonUp('dash', 2);
    const frame4 = input.consumeFrame();
    expect(frame4.dash).toBe(false);
  });

  it('merges keyboard WASD/Arrows + Shift + Space + E cleanly', () => {
    const input = new UnifiedInputController();
    input.onKeyDown('KeyD');
    input.onKeyDown('ShiftLeft');
    input.onKeyDown('Space');

    const f1 = input.consumeFrame();
    expect(f1.moveX).toBe(1);
    expect(f1.dash).toBe(true);
    expect(f1.jumpPressed).toBe(true);

    // Next frame with keys still held: jumpPressed edge is consumed, moveX & dash remain
    const f2 = input.consumeFrame();
    expect(f2.moveX).toBe(1);
    expect(f2.dash).toBe(true);
    expect(f2.jumpPressed).toBe(false);

    input.onKeyUp('KeyD');
    input.onKeyUp('ShiftLeft');
    input.onKeyDown('KeyE');
    const f3 = input.consumeFrame();
    expect(f3.moveX).toBe(0);
    expect(f3.dash).toBe(false);
    expect(f3.interactPressed).toBe(true);
  });
});
