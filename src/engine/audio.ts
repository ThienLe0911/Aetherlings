export type BgmTrackId = 'bgm_title_horizon' | 'bgm_village_breeze';

export type SfxCueId =
  | 'sfx_jump_boing'
  | 'sfx_qblock_ding'
  | 'sfx_qblock_empty'
  | 'sfx_ui_confirm'
  | 'sfx_dialogue_blip';

const VILLAGE_MELODY_HZ = [
  349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 392.0,
  329.63, 392.0, 523.25, 587.33, 523.25, 440.0, 392.0, 349.23
];

const TITLE_MELODY_HZ = [523.25, 659.25, 783.99, 987.77, 1174.66, 987.77, 783.99, 659.25];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmVolume: number;
  private sfxVolume: number;
  private unlocked = false;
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
      this.sfxGain = this.ctx.createGain();
      this.bgmGain.gain.value = this.bgmVolume * 0.14;
      this.sfxGain.gain.value = this.sfxVolume * 0.24;
      this.bgmGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.unlocked = true;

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
        this.playSweep('triangle', 230, 510, 0.14, now);
      } else if (cue === 'sfx_qblock_ding') {
        this.playTone('sine', 987.77, 0.08, now);
        this.playTone('sine', 1318.51, 0.22, now + 0.07);
      } else if (cue === 'sfx_qblock_empty') {
        this.playSweep('triangle', 120, 72, 0.1, now);
      } else if (cue === 'sfx_ui_confirm') {
        this.playTone('triangle', 659.25, 0.06, now);
        this.playTone('triangle', 880.0, 0.09, now + 0.05);
      } else if (cue === 'sfx_dialogue_blip') {
        this.playTone('sine', 540, 0.045, now);
      }
    } catch {
      // Ignore audio glitches on restricted devices
    }
  }

  private scheduleBgmLoop(track: BgmTrackId): void {
    if (this.bgmIntervalId !== null) {
      clearInterval(this.bgmIntervalId);
      this.bgmIntervalId = null;
    }
    this.noteIndex = 0;
    const notes = track === 'bgm_title_horizon' ? TITLE_MELODY_HZ : VILLAGE_MELODY_HZ;
    const stepMs = track === 'bgm_title_horizon' ? 320 : 380;

    this.bgmIntervalId = setInterval(() => {
      if (!this.ctx || !this.bgmGain || this.bgmVolume <= 0.001) return;
      const freq = notes[this.noteIndex % notes.length];
      this.noteIndex += 1;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const env = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.55, now + 0.03);
        env.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(env);
        env.connect(this.bgmGain);
        osc.start(now);
        osc.stop(now + 0.36);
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
    env.gain.linearRampToValueAtTime(0.8, startTime + 0.01);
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
    env.gain.setValueAtTime(0.75, startTime);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);
    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + durationSec + 0.02);
  }

  private clamp01(val: number): number {
    if (Number.isNaN(val)) return 0;
    return Math.max(0, Math.min(1, val));
  }
}
