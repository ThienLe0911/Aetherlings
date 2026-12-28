import type { CombatEvent } from '../domain/types';

export class AudioV2 {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private unlocked = false;
  private ambientGain: GainNode | null = null;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(enabled ? 0.03 : 0, this.ctx.currentTime, 0.2);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    if (this.unlocked) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      this.unlocked = true;
      this.startAmbientPad();
    } catch {
      this.ctx = null;
    }
  }

  private startAmbientPad(): void {
    if (!this.ctx) return;
    const gain = this.ctx.createGain();
    gain.gain.value = this.enabled ? 0.028 : 0;
    gain.connect(this.ctx.destination);
    this.ambientGain = gain;

    const freqs = [110, 164.81, 196.0];
    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      osc.connect(filter);
      filter.connect(gain);
      osc.start();
    }
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public handleEvent(ev: CombatEvent): void {
    if (!this.enabled) return;
    switch (ev.type) {
      case 'slash':
        this.tone(ev.comboStep === 3 ? 520 : 380, 140, 0.12, 'triangle', 0.09);
        break;
      case 'dash':
        this.tone(620, 220, 0.14, 'sine', 0.08);
        break;
      case 'form_switch':
        this.tone(ev.form === 'moonlit' ? 523 : ev.form === 'fox' ? 659 : 440, 880, 0.18, 'sine', 0.09);
        break;
      case 'skill1':
        this.tone(640, 260, 0.22, 'sawtooth', 0.07);
        break;
      case 'skill2':
        this.tone(240, 920, 0.35, 'triangle', 0.11);
        break;
      case 'enemy_hit':
        this.tone(ev.crit ? 420 : 280, 95, 0.09, 'square', ev.crit ? 0.08 : 0.05);
        break;
      case 'shield_break':
        this.tone(920, 180, 0.3, 'sawtooth', 0.11);
        break;
      case 'boss_phase2':
        this.tone(180, 520, 0.5, 'sawtooth', 0.12);
        break;
      case 'player_hit':
        this.tone(190, 75, 0.18, 'sawtooth', 0.11);
        break;
      case 'player_heal':
        this.tone(440, 880, 0.26, 'sine', 0.09);
        break;
      case 'pickup':
        this.tone(740, 1180, 0.11, 'sine', 0.06);
        break;
      case 'stage_clear':
        this.tone(523, 784, 0.36, 'triangle', 0.11);
        break;
      default:
        break;
    }
  }

  public dispose(): void {
    this.ambientGain = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.unlocked = false;
  }
}
