/**
 * Chill Ori / Ghibli-inspired Web Audio Forest Soundscape & Soft SFX Engine.
 *
 * Replaces the harsh static 3-sine drone in `AudioV2` with:
 *  - Lush procedural 2.8s stereo forest-hall convolution reverb
 *  - Gentle LFO-modulated pink-noise forest breeze
 *  - Warm felt-piano + delicate Celtic harp arpeggios (D Dorian / F Major 9th, ~66 BPM)
 *  - Soft organic SFX (wind whoosh, crystal chime, temple gong bloom)
 *  - Persisted mute toggle (`[M]` key & HUD button)
 */

import type { V4FormId, V7RegionId } from '../domain/explorationTypes';

export type ForestAudioEvent =
  | { type: 'attack_swing'; form: V4FormId }
  | { type: 'hit'; crit: boolean }
  | { type: 'dash'; form: V4FormId }
  | { type: 'form_switch'; form: V4FormId }
  | { type: 'seal_collect' }
  | { type: 'mystery_revealed' }
  | { type: 'gate_awakening' }
  | { type: 'boss_phase2' }
  | { type: 'boss_phase3' }
  | { type: 'boss_staggered' }
  | { type: 'part1_victory' }
  | { type: 'focus_heal' }
  | { type: 'spirit_slam_impact' }
  | { type: 'star_flare_cast' }
  | { type: 'orb_collect' }
  | { type: 'hero_defeated' }
  | { type: 'jump' }
  | { type: 'bash_aim' }
  | { type: 'bash_launch'; deflected: boolean }
  | { type: 'pogo_bounce' }
  | { type: 'perfect_counter' }
  | { type: 'shield_block' }
  | { type: 'chest_open' }
  | { type: 'arena_start' }
  | { type: 'arena_cleared' }
  | { type: 'boss_finisher' }
  | { type: 'quest_completed' };

const MUTE_KEY = 'aetherlings_v4_muted';

// Warm D Dorian / F Major 9th breathing progression (MIDI note numbers)
const CHORD_PROGRESSION: { piano: number[]; harp: number[] }[] = [
  { piano: [50, 57, 60, 64, 67], harp: [69, 72, 76, 79, 81] }, // Dm9
  { piano: [46, 53, 57, 60, 62], harp: [69, 72, 74, 77, 81] }, // Bbmaj9
  { piano: [53, 60, 64, 67, 69], harp: [72, 76, 79, 81, 84] }, // Fmaj9
  { piano: [48, 55, 59, 62, 67], harp: [71, 74, 79, 83, 79] }, // C/G lush
  { piano: [55, 62, 65, 69, 72], harp: [74, 77, 81, 84, 79] }, // Gm9
  { piano: [50, 57, 60, 64, 69], harp: [69, 72, 76, 79, 84] }, // Dm9
  { piano: [57, 64, 67, 72, 74], harp: [72, 76, 79, 83, 81] }, // Am11
  { piano: [48, 55, 62, 64, 67], harp: [74, 76, 79, 84, 76] }  // Csus2/add9
];

// Bioluminescent Fungal Caverns progression (mysterious C minor 9th / Abmaj9)
const CAVERN_PROGRESSIONS: { piano: number[]; harp: number[] }[] = [
  { piano: [48, 55, 58, 62, 63], harp: [72, 75, 79, 82, 74] }, // Cm9
  { piano: [44, 51, 55, 60, 62], harp: [70, 72, 75, 79, 82] }, // Abmaj9
  { piano: [41, 48, 53, 56, 60], harp: [68, 72, 75, 77, 80] }, // Fm9
  { piano: [43, 50, 55, 58, 62], harp: [70, 74, 77, 79, 74] }  // Gm9
];

// Misty Marsh progression (brooding E Aeolian)
const MARSH_PROGRESSIONS: { piano: number[]; harp: number[] }[] = [
  { piano: [52, 59, 62, 64, 66], harp: [71, 74, 76, 79, 83] }, // Em9
  { piano: [48, 55, 59, 62, 64], harp: [67, 71, 74, 76, 79] }, // Cmaj9
  { piano: [45, 52, 55, 59, 62], harp: [67, 71, 74, 76, 81] }, // Am11
  { piano: [47, 54, 57, 62, 66], harp: [69, 74, 78, 81, 74] }  // Bm11
];

// Skyroot Spire progression (soaring F# Lydian starlight)
const SPIRE_PROGRESSIONS: { piano: number[]; harp: number[] }[] = [
  { piano: [54, 61, 66, 70, 73], harp: [78, 80, 82, 85, 89] }, // F#maj9
  { piano: [56, 63, 68, 71, 75], harp: [78, 82, 83, 87, 90] }, // G#m9
  { piano: [59, 66, 70, 73, 76], harp: [78, 82, 85, 89, 85] }, // Bmaj9#11
  { piano: [52, 59, 64, 68, 71], harp: [76, 80, 83, 87, 83] }  // Emaj9
];

// Elderwood Sanctum progression (solemn C# Minor cathedral eclipse)
const SANCTUM_PROGRESSIONS: { piano: number[]; harp: number[] }[] = [
  { piano: [49, 56, 61, 64, 68], harp: [73, 76, 80, 85, 88] }, // C#m9
  { piano: [45, 52, 57, 61, 64], harp: [73, 76, 81, 85, 81] }, // Amaj9
  { piano: [47, 54, 59, 63, 66], harp: [71, 75, 78, 83, 87] }, // Bmaj9
  { piano: [44, 51, 56, 59, 63], harp: [71, 75, 80, 83, 87] }  // G#m9
];

// Dynamic Boss tension progression (driving D minor ostinato!)
const BOSS_PROGRESSIONS: { piano: number[]; harp: number[] }[] = [
  { piano: [38, 45, 50, 53, 57], harp: [62, 65, 69, 74, 77] },
  { piano: [34, 41, 46, 50, 53], harp: [62, 65, 70, 74, 76] },
  { piano: [36, 43, 48, 52, 55], harp: [64, 67, 72, 76, 79] },
  { piano: [33, 40, 45, 49, 52], harp: [61, 64, 69, 73, 76] }
];

const BAR_DURATION_SEC = 4.4;

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function readPersistedMute(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function writePersistedMute(muted: boolean): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export class ForestAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private wetBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private breezeNodes: AudioNode[] = [];
  private schedulerId: ReturnType<typeof setInterval> | null = null;
  private nextBarTime = 0;
  private barIndex = 0;
  private muted: boolean = readPersistedMute();
  private regionMood: V7RegionId = 'ancient_canopy';
  private bossBattleActive = false;
  private disposed = false;

  public setRegionMood(regionId: V7RegionId): void {
    this.regionMood = regionId;
    this.barIndex = 0;
  }

  public setBossBattle(active: boolean): void {
    if (this.bossBattleActive !== active) {
      this.bossBattleActive = active;
      this.barIndex = 0;
    }
  }

  public isBossBattleActive(): boolean {
    return this.bossBattleActive;
  }

  public getRegionMood(): V7RegionId {
    return this.regionMood;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    writePersistedMute(muted);
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, now, 0.16);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (this.disposed || typeof window === 'undefined') return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.85;
      master.connect(ctx.destination);
      this.masterGain = master;

      const dry = ctx.createGain();
      dry.gain.value = 0.65;
      dry.connect(master);
      this.dryBus = dry;

      const wet = ctx.createGain();
      wet.gain.value = 0.42;
      const convolver = ctx.createConvolver();
      convolver.buffer = this.buildForestImpulse(ctx, 2.8);
      wet.connect(convolver);
      convolver.connect(master);
      this.wetBus = wet;

      this.noiseBuffer = this.buildPinkNoise(ctx, 4.0);
      this.startForestBreeze(ctx);

      this.nextBarTime = ctx.currentTime + 0.25;
      this.barIndex = 0;
      this.scheduleAhead();
      this.schedulerId = setInterval(() => this.scheduleAhead(), 750);
    } catch {
      this.ctx = null;
    }
  }

  private buildForestImpulse(ctx: AudioContext, seconds: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i += 1) {
        const u = i / len;
        const env = Math.pow(1 - u, 2.6) * (0.25 + 0.75 * Math.min(1, i / (rate * 0.04)));
        const white = Math.random() * 2 - 1;
        // Soft lowpass smoothing so reverb tail feels warm & mossy
        last = last * 0.72 + white * 0.28;
        data[i] = last * env * 0.55;
      }
    }
    return buf;
  }

  private buildPinkNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = buf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.08) * 1.4));
      }
    }
    return buf;
  }

  private startForestBreeze(ctx: AudioContext): void {
    if (!this.noiseBuffer || !this.wetBus || !this.dryBus) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 410;
    filter.Q.value = 0.9;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 170;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const g = ctx.createGain();
    g.gain.value = 0.024;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.dryBus);
    g.connect(this.wetBus);

    src.start();
    lfo.start();
    this.breezeNodes.push(src, filter, lfo, lfoGain, g);
  }

  private getActiveProgression(): { piano: number[]; harp: number[] }[] {
    if (this.bossBattleActive) return BOSS_PROGRESSIONS;
    if (this.regionMood === 'fungal_caverns') return CAVERN_PROGRESSIONS;
    if (this.regionMood === 'misty_marsh') return MARSH_PROGRESSIONS;
    if (this.regionMood === 'skyroot_spire') return SPIRE_PROGRESSIONS;
    if (this.regionMood === 'elderwood_sanctum') return SANCTUM_PROGRESSIONS;
    return CHORD_PROGRESSION;
  }

  private scheduleAhead(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.disposed) return;
    const lookahead = 1.6;
    const prog = this.getActiveProgression();
    const barDur = this.bossBattleActive ? 2.4 : BAR_DURATION_SEC;
    while (this.nextBarTime < this.ctx.currentTime + lookahead) {
      if (!this.muted) {
        this.scheduleBar(this.nextBarTime, this.barIndex % prog.length);
      }
      this.nextBarTime += barDur;
      this.barIndex = (this.barIndex + 1) % prog.length;
    }
  }

  private scheduleBar(t0: number, idx: number): void {
    const prog = this.getActiveProgression();
    const chord = prog[idx % prog.length];
    if (this.bossBattleActive) {
      // Driving heartbeat bass pulse + urgent harp stabs for Boss battles!
      [0, 0.6, 1.2, 1.8].forEach((off, b) => {
        this.playFeltPiano(midiToHz(chord.piano[0]), t0 + off, 0.42, b === 0 ? 0.08 : 0.055, 0);
      });
      [0.15, 0.45, 0.75, 1.05, 1.35, 1.65, 1.95, 2.18].forEach((off, i) => {
        const note = chord.harp[(i + idx) % chord.harp.length];
        this.playHarp(midiToHz(note), t0 + off, 0.65, 0.03, Math.sin(i) * 0.4);
      });
      return;
    }
    // Warm staggered felt-piano chord swell
    chord.piano.forEach((midi, i) => {
      const start = t0 + i * 0.095;
      const pan = (i - 2) * 0.16;
      this.playFeltPiano(midiToHz(midi), start, 3.8, i === 0 ? 0.048 : 0.032, pan);
    });

    // Delicate sparse Celtic harp / celesta melody floating over the chord
    const slots = [0.65, 1.35, 2.05, 2.85, 3.55];
    slots.forEach((offset, i) => {
      const skip = (idx + i) % 3 === 1 && i === 3;
      if (skip) return;
      const note = chord.harp[(i + idx) % chord.harp.length];
      const pan = Math.sin(i * 1.4 + idx) * 0.45;
      this.playHarp(midiToHz(note), t0 + offset, 2.2, 0.026, pan);
    });
  }

  private playFeltPiano(freq: number, start: number, dur: number, vol: number, pan = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.wetBus) return;

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, start);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, start);
    const overtoneGain = ctx.createGain();
    overtoneGain.gain.value = 0.18;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1080, start);
    filter.frequency.exponentialRampToValueAtTime(340, start + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc1.connect(filter);
    osc2.connect(overtoneGain);
    overtoneGain.connect(filter);
    filter.connect(env);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, start);
      env.connect(panner);
      panner.connect(this.dryBus);
      panner.connect(this.wetBus);
    } else {
      env.connect(this.dryBus);
      env.connect(this.wetBus);
    }

    osc1.start(start);
    osc2.start(start);
    osc1.stop(start + dur + 0.08);
    osc2.stop(start + dur + 0.08);
  }

  private playHarp(freq: number, start: number, dur: number, vol: number, pan = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.dryBus || !this.wetBus) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);

    const shimmer = ctx.createOscillator();
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(freq * 2.002, start);
    const sGain = ctx.createGain();
    sGain.gain.value = 0.08;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(vol, start + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(env);
    shimmer.connect(sGain);
    sGain.connect(env);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, start);
      env.connect(panner);
      panner.connect(this.dryBus);
      panner.connect(this.wetBus);
    } else {
      env.connect(this.dryBus);
      env.connect(this.wetBus);
    }

    osc.start(start);
    shimmer.start(start);
    osc.stop(start + dur + 0.06);
    shimmer.stop(start + dur + 0.06);
  }

  private playWhoosh(startFreq: number, endFreq: number, dur: number, vol: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer || !this.dryBus || !this.wetBus) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + dur);
    filter.Q.value = 1.6;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.dryBus);
    env.connect(this.wetBus);
    src.start(now, Math.random() * 2.0, dur + 0.05);
  }

  public playEvent(ev: ForestAudioEvent): void {
    if (this.muted || this.disposed || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    switch (ev.type) {
      case 'attack_swing':
        this.playWhoosh(ev.form === 'knight' ? 540 : 720, 220, 0.16, 0.085);
        this.playHarp(midiToHz(ev.form === 'knight' ? 67 : 74), now, 0.24, 0.022, 0.1);
        break;
      case 'dash':
        this.playWhoosh(1200, 320, 0.22, 0.095);
        this.playHarp(midiToHz(79), now, 0.35, 0.018, -0.1);
        break;
      case 'jump':
        this.playWhoosh(360, 740, 0.14, 0.045);
        break;
      case 'hit': {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(ev.crit ? 195 : 150, now);
        osc.frequency.exponentialRampToValueAtTime(64, now + 0.12);
        g.gain.setValueAtTime(ev.crit ? 0.08 : 0.055, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
        osc.connect(g);
        g.connect(this.dryBus!);
        osc.start(now);
        osc.stop(now + 0.15);
        if (ev.crit) this.playHarp(midiToHz(86), now + 0.02, 0.55, 0.028, 0.15);
        break;
      }
      case 'form_switch': {
        const notes = ev.form === 'moonlit' ? [74, 81, 86] : [72, 79, 84];
        notes.forEach((m, i) => this.playHarp(midiToHz(m), now + i * 0.065, 1.35, 0.032, (i - 1) * 0.25));
        break;
      }
      case 'seal_collect':
      case 'mystery_revealed':
        [69, 74, 76, 81, 86].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + i * 0.085, 2.2, 0.034, (i - 2) * 0.2)
        );
        break;
      case 'gate_awakening':
        this.playFeltPiano(midiToHz(50), now, 4.2, 0.065, 0);
        [62, 69, 74, 79, 86].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + 0.18 + i * 0.14, 3.0, 0.036, (i - 2) * 0.24)
        );
        break;
      case 'focus_heal':
        [69, 73, 76, 81].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + i * 0.075, 1.5, 0.032, 0)
        );
        break;
      case 'boss_phase2':
        this.playFeltPiano(midiToHz(38), now, 2.2, 0.095, 0);
        this.playWhoosh(980, 180, 0.45, 0.11);
        break;
      case 'boss_phase3':
        this.playFeltPiano(midiToHz(37), now, 2.8, 0.11, 0);
        this.playFeltPiano(midiToHz(49), now + 0.12, 2.4, 0.09, 0);
        this.playWhoosh(1200, 150, 0.65, 0.12);
        break;
      case 'part1_victory':
        [61, 68, 73, 76, 80, 85, 88].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + i * 0.11, 3.6, 0.042, (i - 3) * 0.16)
        );
        this.playFeltPiano(midiToHz(49), now, 4.8, 0.085, 0);
        break;
      case 'boss_staggered':
        [86, 81, 74].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + i * 0.06, 1.4, 0.04, (i - 1) * 0.3)
        );
        break;
      case 'spirit_slam_impact':
        this.playFeltPiano(midiToHz(36), now, 1.2, 0.09, 0);
        this.playWhoosh(800, 110, 0.28, 0.11);
        break;
      case 'star_flare_cast':
        [74, 81, 86, 93].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + i * 0.04, 1.8, 0.038, (i - 1.5) * 0.2)
        );
        break;
      case 'orb_collect':
        this.playHarp(midiToHz(88 + Math.floor(Math.random() * 5)), now, 0.35, 0.018, 0);
        break;
      case 'hero_defeated':
        this.playFeltPiano(midiToHz(45), now, 2.4, 0.07, 0);
        this.playFeltPiano(midiToHz(41), now + 0.35, 2.4, 0.06, 0);
        break;
      case 'bash_aim':
        this.playHarp(midiToHz(86), now, 0.25, 0.025, 0);
        break;
      case 'bash_launch':
        this.playWhoosh(ev.deflected ? 1400 : 950, 320, 0.24, 0.11);
        this.playHarp(midiToHz(ev.deflected ? 93 : 88), now, 0.55, 0.04, 0);
        break;
      case 'pogo_bounce':
        this.playWhoosh(480, 920, 0.14, 0.07);
        this.playHarp(midiToHz(81), now, 0.22, 0.028, 0);
        break;
      case 'perfect_counter':
        this.playFeltPiano(midiToHz(62), now, 1.4, 0.085, 0);
        [74, 81, 86, 93].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + i * 0.035, 1.1, 0.045, (i - 1.5) * 0.25)
        );
        break;
      case 'shield_block':
        this.playFeltPiano(midiToHz(79), now, 0.18, 0.06, 0.1);
        this.playWhoosh(1800, 900, 0.09, 0.06);
        break;
      case 'chest_open':
      case 'quest_completed':
        [74, 78, 81, 86, 90].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + i * 0.065, 1.8, 0.038, (i - 2) * 0.2)
        );
        break;
      case 'arena_start':
        this.playFeltPiano(midiToHz(38), now, 1.8, 0.09, 0);
        this.playWhoosh(620, 140, 0.4, 0.1);
        break;
      case 'arena_cleared':
        [62, 69, 74, 78, 86].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + i * 0.08, 2.2, 0.04, (i - 2) * 0.22)
        );
        break;
      case 'boss_finisher':
        this.playFeltPiano(midiToHz(38), now, 3.2, 0.12, 0);
        this.playWhoosh(1300, 90, 0.85, 0.14);
        [69, 74, 81, 86, 93].forEach((m, i) =>
          this.playHarp(midiToHz(m), now + 0.18 + i * 0.09, 2.8, 0.045, (i - 2) * 0.2)
        );
        break;
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.schedulerId !== null) {
      clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.breezeNodes = [];
    this.masterGain = null;
    this.dryBus = null;
    this.wetBus = null;
    this.noiseBuffer = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
