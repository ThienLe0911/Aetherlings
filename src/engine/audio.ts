export type BgmTrackId = 'bgm_title_horizon' | 'bgm_village_breeze' | 'bgm_battle_pulse';

export type SfxCueId =
  | 'sfx_jump_boing'
  | 'sfx_qblock_ding'
  | 'sfx_qblock_empty'
  | 'sfx_ui_confirm'
  | 'sfx_dialogue_blip'
  | 'sfx_timing_perfect'
  | 'sfx_timing_good'
  | 'sfx_hit_impact'
  | 'sfx_orb_throw'
  | 'sfx_capture_success'
  | 'sfx_level_up'
  | 'sfx_heal_haven'
  | 'sfx_shop_coin';

// Warm pentatonic Kalimba / Acoustic chill phrases (Fmaj9 -> Dm9 -> Bbmaj7 -> C6)
const VILLAGE_KALIMBA_HZ = [
  349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0,
  293.66, 440.0, 523.25, 659.25, 523.25, 440.0, 349.23, 392.0
];

const TITLE_KALIMBA_HZ = [523.25, 659.25, 783.99, 987.77, 880.0, 783.99, 659.25, 587.33];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private natureGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private natureSource: AudioBufferSourceNode | null = null;

  private bgmVolume: number;
  private sfxVolume: number;
  private unlocked = false;
  private natureBedEnabled = true;
  private desiredBgm: BgmTrackId | null = null;
  private bgmIntervalId: ReturnType<typeof setInterval> | null = null;
  private noteIndex = 0;

  constructor(bgmVolume = 0.75, sfxVolume = 0.85) {
    this.bgmVolume = this.clamp01(bgmVolume);
    this.sfxVolume = this.clamp01(sfxVolume);
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  isNatureBedEnabled(): boolean {
    return this.natureBedEnabled;
  }

  setNatureBedEnabled(enabled: boolean): void {
    this.natureBedEnabled = enabled;
    if (this.natureGain && this.ctx) {
      const target = enabled ? this.bgmVolume * 0.085 : 0;
      this.natureGain.gain.setValueAtTime(target, this.ctx.currentTime);
    }
  }

  getBgmVolume(): number {
    return this.bgmVolume;
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setBgmVolume(val: number): void {
    this.bgmVolume = this.clamp01(val);
    if (this.bgmGain && this.ctx) {
      this.bgmGain.gain.setValueAtTime(this.bgmVolume * 0.14, this.ctx.currentTime);
    }
    if (this.natureGain && this.ctx) {
      const natureLevel = this.natureBedEnabled ? this.bgmVolume * 0.085 : 0;
      this.natureGain.gain.setValueAtTime(natureLevel, this.ctx.currentTime);
    }
  }

  setSfxVolume(val: number): void {
    this.sfxVolume = this.clamp01(val);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setValueAtTime(this.sfxVolume * 0.24, this.ctx.currentTime);
    }
  }

  unlock(): void {
    if (this.unlocked) return;
    try {
      const g = globalThis as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const Ctor = g.AudioContext ?? g.webkitAudioContext;
      if (!Ctor) return;

      this.ctx = new Ctor();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.bgmGain = this.ctx.createGain();
      this.natureGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVolume * 0.14;
      this.natureGain.gain.value = this.natureBedEnabled ? this.bgmVolume * 0.085 : 0;
      this.sfxGain.gain.value = this.sfxVolume * 0.24;

      this.bgmGain.connect(this.ctx.destination);
      this.natureGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.unlocked = true;

      this.startNatureBed();
      if (this.desiredBgm) {
        this.scheduleBgmLoop(this.desiredBgm);
      }
    } catch {
      this.unlocked = false;
    }
  }

  startBgm(track: BgmTrackId): void {
    if (this.desiredBgm === track && this.bgmIntervalId !== null) return;
    this.desiredBgm = track;
    if (!this.unlocked) return;
    this.scheduleBgmLoop(track);
  }

  stopBgm(): void {
    this.desiredBgm = null;
    if (this.bgmIntervalId !== null) {
      clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }
  }

  playSfx(cue: SfxCueId): void {
    if (!this.unlocked || !this.ctx || !this.sfxGain || this.sfxVolume <= 0.001) return;
    try {
      const now = this.ctx.currentTime;
      if (cue === 'sfx_jump_boing') {
        this.playSweep('sine', 240, 490, 0.13, now);
      } else if (cue === 'sfx_qblock_ding') {
        // Crystalline Ancient Relic chime (B5 -> D#6 -> F#6)
        this.playTone('sine', 987.77, 0.16, now);
        this.playTone('sine', 1244.51, 0.2, now + 0.06);
        this.playTone('sine', 1479.98, 0.32, now + 0.12);
      } else if (cue === 'sfx_qblock_empty') {
        this.playSweep('triangle', 140, 82, 0.1, now);
      } else if (cue === 'sfx_ui_confirm') {
        this.playTone('sine', 659.25, 0.07, now);
        this.playTone('sine', 880.0, 0.1, now + 0.05);
      } else if (cue === 'sfx_dialogue_blip') {
        this.playTone('sine', 520, 0.04, now);
      } else if (cue === 'sfx_timing_perfect') {
        this.playTone('sine', 880, 0.09, now);
        this.playTone('sine', 1318.51, 0.16, now + 0.05);
      } else if (cue === 'sfx_timing_good') {
        this.playTone('triangle', 659.25, 0.1, now);
      } else if (cue === 'sfx_hit_impact') {
        this.playSweep('sawtooth', 180, 55, 0.14, now);
      } else if (cue === 'sfx_orb_throw') {
        this.playSweep('sine', 340, 720, 0.16, now);
      } else if (cue === 'sfx_capture_success') {
        this.playTone('sine', 523.25, 0.11, now);
        this.playTone('sine', 659.25, 0.11, now + 0.09);
        this.playTone('sine', 783.99, 0.14, now + 0.18);
        this.playTone('sine', 1046.5, 0.28, now + 0.28);
      } else if (cue === 'sfx_level_up') {
        this.playTone('triangle', 587.33, 0.11, now);
        this.playTone('triangle', 739.99, 0.11, now + 0.08);
        this.playTone('triangle', 880, 0.12, now + 0.16);
        this.playTone('sine', 1174.66, 0.28, now + 0.24);
      } else if (cue === 'sfx_heal_haven') {
        this.playTone('sine', 523.25, 0.12, now);
        this.playTone('sine', 659.25, 0.12, now + 0.09);
        this.playTone('sine', 783.99, 0.18, now + 0.18);
        this.playTone('sine', 1046.5, 0.26, now + 0.27);
      } else if (cue === 'sfx_shop_coin') {
        this.playTone('sine', 1174.66, 0.06, now);
        this.playTone('sine', 1567.98, 0.12, now + 0.06);
      }
    } catch {
      // Ignore audio glitches on restricted devices
    }
  }

  private startNatureBed(): void {
    if (!this.ctx || !this.natureGain || this.natureSource) return;
    try {
      const sr = this.ctx.sampleRate;
      const len = sr * 3;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.96 * b0 + white * 0.04;
        b1 = 0.85 * b1 + b0 * 0.15;
        data[i] = b1 * 0.9;
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 520;
      filter.Q.value = 0.65;

      // Gentle breathing LFO modulating wind sweep
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 210;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      src.connect(filter);
      filter.connect(this.natureGain);
      lfo.start();
      src.start();
      this.natureSource = src;
    } catch {
      // Safe fallback
    }
  }

  private scheduleBgmLoop(track: BgmTrackId): void {
    if (this.bgmIntervalId !== null) {
      clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }
    this.noteIndex = 0;
    const notes =
      track === 'bgm_title_horizon'
        ? TITLE_KALIMBA_HZ
        : track === 'bgm_battle_pulse'
          ? [329.63, 392.0, 440.0, 493.88, 523.25, 493.88, 440.0, 392.0]
          : VILLAGE_KALIMBA_HZ;
    const stepMs =
      track === 'bgm_title_horizon' ? 420 : track === 'bgm_battle_pulse' ? 280 : 480;

    this.bgmIntervalId = setInterval(() => {
      if (!this.ctx || !this.bgmGain || this.bgmVolume <= 0.001) return;
      const freq = notes[this.noteIndex % notes.length];
      this.noteIndex += 1;
      try {
        const now = this.ctx.currentTime;
        // Warm Kalimba pluck: fundamental sine + soft octave overtone
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        const overGain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, now);
        overGain.gain.setValueAtTime(0.16, now);

        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.55, now + 0.018);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.56);

        osc.connect(env);
        overtone.connect(overGain);
        overGain.connect(env);
        env.connect(this.bgmGain);

        osc.start(now);
        overtone.start(now);
        osc.stop(now + 0.58);
        overtone.stop(now + 0.58);
      } catch {
        // Safe guard
      }
    }, stepMs);
  }

  private playTone(
    type: OscillatorType,
    freq: number,
    durationSec: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(0.72, startTime + 0.01);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private playSweep(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    durationSec: number,
    startTime: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + durationSec);
    env.gain.setValueAtTime(0.65, startTime);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private clamp01(val: number): number {
    if (typeof val !== 'number' || Number.isNaN(val)) return 0;
    return Math.max(0, Math.min(1, val));
  }
}
