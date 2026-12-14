import { AudioEngine } from '../engine/audio';
import { Camera2D } from '../engine/camera';
import type { InputSnapshot } from '../engine/input';
import { ParticlePool } from '../engine/particles';
import { TransitionController } from '../engine/transition';
import { createI18n, type I18nService } from '../i18n/i18n';
import { loadStarterVillageBundle } from './dataLoader';
import { OverworldSimulation, type SimEvent } from './overworldSim';
import type { GameDataBundle, GameSettings, Locale, TimingMode } from './types';

export type ScreenMode = 'title' | 'overworld';

export class GameSessionController {
  readonly bundle: GameDataBundle;
  readonly i18n: I18nService;
  readonly sim: OverworldSimulation;
  readonly camera: Camera2D;
  readonly particles = new ParticlePool(96);
  readonly transition = new TransitionController();
  readonly audio: AudioEngine;
  readonly settings: GameSettings;

  private screen: ScreenMode = 'title';
  private settingsOpen = false;
  private lastToastMessage: string | null = null;
  private readonly toastListeners = new Set<(msg: string) => void>();
  private readonly stateListeners = new Set<() => void>();

  constructor(initialLocale: Locale = 'vi') {
    this.bundle = loadStarterVillageBundle();
    this.i18n = createI18n(initialLocale);
    this.settings = {
      locale: initialLocale,
      bgmVolume: 0.75,
      sfxVolume: 0.85,
      timingMode: 'standard'
    };
    this.audio = new AudioEngine(this.settings.bgmVolume, this.settings.sfxVolume);
    this.sim = new OverworldSimulation(this.bundle.map, this.bundle.mapItems.mapObjects);
    this.camera = new Camera2D(
      480,
      270,
      this.bundle.map.width * this.bundle.map.tileSize,
      this.bundle.map.height * this.bundle.map.tileSize
    );
    this.camera.snapTo(this.sim.player.x, this.sim.player.y);
    this.audio.startBgm('bgm_title_horizon');
  }

  getScreen(): ScreenMode {
    return this.screen;
  }

  isSettingsOpen(): boolean {
    return this.settingsOpen;
  }

  setSettingsOpen(open: boolean): void {
    if (this.settingsOpen === open) return;
    this.settingsOpen = open;
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
  }

  setLocale(locale: Locale): void {
    this.settings.locale = locale;
    this.i18n.setLocale(locale);
    this.emitStateChange();
  }

  setBgmVolume(vol: number): void {
    this.audio.setBgmVolume(vol);
    this.settings.bgmVolume = this.audio.getBgmVolume();
    this.emitStateChange();
  }

  setSfxVolume(vol: number): void {
    this.audio.setSfxVolume(vol);
    this.settings.sfxVolume = this.audio.getSfxVolume();
    this.emitStateChange();
  }

  setTimingMode(mode: TimingMode): void {
    this.settings.timingMode = mode;
    this.emitStateChange();
  }

  getAreaTitle(): string {
    return this.i18n.t(this.sim.map.nameKey);
  }

  getOpenedBlockUids(): string[] {
    return this.sim.objects.filter((o) => o.opened).map((o) => o.config.uid);
  }

  getLastToast(): string | null {
    return this.lastToastMessage;
  }

  onToast(fn: (msg: string) => void): () => void {
    this.toastListeners.add(fn);
    return () => this.toastListeners.delete(fn);
  }

  onStateChange(fn: () => void): () => void {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  startNewJourney(): void {
    if (this.screen === 'overworld' || this.transition.isActive()) return;
    this.audio.unlock();
    this.audio.playSfx('sfx_ui_confirm');
    this.transition.start('iris', 620, () => {
      this.screen = 'overworld';
      this.camera.snapTo(this.sim.player.x, this.sim.player.y);
      this.audio.startBgm('bgm_village_breeze');
      this.emitStateChange();
    });
  }

  tick(dtSeconds: number, input?: InputSnapshot): SimEvent[] {
    this.transition.update(dtSeconds * 1000);
    this.particles.update(
      dtSeconds,
      this.camera.renderX(),
      this.camera.renderY(),
      this.sim.map.weatherParticle === 'drifting_petals'
    );

    if (input?.settingsPressed && this.screen === 'overworld') {
      this.setSettingsOpen(!this.settingsOpen);
    }

    if (this.screen !== 'overworld' || this.settingsOpen || this.transition.isActive()) {
      return [];
    }

    const activeInput: InputSnapshot = input ?? {
      moveX: 0,
      moveY: 0,
      dash: false,
      jumpPressed: false,
      interactPressed: false,
      settingsPressed: false
    };

    const wasDialogueOpen = this.sim.dialogue.isOpen();
    const prevLine = this.sim.dialogue.getCurrentLineKey();

    const events = this.sim.step(dtSeconds, activeInput);
    this.camera.follow(this.sim.player.x, this.sim.player.y, dtSeconds);

    for (const ev of events) {
      if (ev.type === 'jump_started') {
        this.audio.playSfx('sfx_jump_boing');
      } else if (ev.type === 'dash_dust') {
        this.particles.emitDashDust(ev.x, ev.y);
      } else if (ev.type === 'qblock_opened') {
        this.audio.playSfx('sfx_qblock_ding');
        this.particles.emitQBlockBurst(ev.x, ev.y);
        const itemCfg = this.bundle.items.items.find((i) => i.id === ev.reward.itemId);
        const itemName = itemCfg ? this.i18n.t(itemCfg.nameKey) : ev.reward.itemId;
        const msg = this.i18n.t('hud.qblock_toast', {
          qty: ev.reward.quantity,
          item: itemName,
          coins: ev.reward.coins
        });
        this.pushToast(msg);
        this.emitStateChange();
      } else if (ev.type === 'qblock_empty') {
        this.audio.playSfx('sfx_qblock_empty');
        this.pushToast(this.i18n.t('hud.qblock_empty'));
      } else if (ev.type === 'dialogue_opened' || ev.type === 'portal_blocked') {
        this.audio.playSfx('sfx_dialogue_blip');
        this.emitStateChange();
      }
    }

    if (
      wasDialogueOpen !== this.sim.dialogue.isOpen() ||
      prevLine !== this.sim.dialogue.getCurrentLineKey()
    ) {
      if (wasDialogueOpen) {
        this.audio.playSfx('sfx_dialogue_blip');
      }
      this.emitStateChange();
    }

    return events;
  }

  private pushToast(msg: string): void {
    this.lastToastMessage = msg;
    for (const fn of this.toastListeners) {
      fn(msg);
    }
  }

  private emitStateChange(): void {
    for (const fn of this.stateListeners) {
      fn();
    }
  }
}
