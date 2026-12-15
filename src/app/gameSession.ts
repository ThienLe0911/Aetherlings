import { AmbientCritterSystem } from '../domain/ambientCritters';
import { BattleSession, type AttackTimingResult, type CaptureResult } from '../domain/battleEngine';
import { RosterManager } from '../domain/creatureProgression';
import {
  loadCreatureDataBundle,
  loadStarterVillageBundle,
  type CreatureDataBundle
} from '../domain/dataLoader';
import { OverworldSimulation, type SimEvent } from '../domain/overworldSim';
import type { GameDataBundle, GameSettings, Locale, TimingMode } from '../domain/types';
import { AudioEngine } from '../engine/audio';
import { Camera2D } from '../engine/camera';
import type { InputSnapshot } from '../engine/input';
import { ParticlePool } from '../engine/particles';
import { TransitionController } from '../engine/transition';
import { WindField } from '../engine/windField';
import { createI18n, type I18nService } from '../i18n/i18n';

export type ScreenMode = 'title' | 'overworld' | 'battle';
export type CompanionTab = 'party' | 'bag' | 'dex';

export class GameSessionController {
  readonly bundle: GameDataBundle;
  readonly creatureBundle: CreatureDataBundle;
  readonly i18n: I18nService;
  readonly sim: OverworldSimulation;
  readonly roster: RosterManager;
  readonly camera: Camera2D;
  readonly particles = new ParticlePool(180);
  readonly wind = new WindField();
  readonly critters: AmbientCritterSystem;
  readonly transition = new TransitionController();
  readonly audio: AudioEngine;
  readonly settings: GameSettings;

  battle: BattleSession | null = null;
  lastHavenRespawn: { mapId: string; x: number; y: number };

  private screen: ScreenMode = 'title';
  private settingsOpen = false;
  private companionTab: CompanionTab | null = null;
  private smokeTimer = 0;
  private emberTimer = 0;
  private lastToastMessage: string | null = null;
  private readonly toastListeners = new Set<(msg: string) => void>();
  private readonly stateListeners = new Set<() => void>();

  constructor(initialLocale: Locale = 'vi') {
    this.bundle = loadStarterVillageBundle();
    this.creatureBundle = loadCreatureDataBundle();
    this.i18n = createI18n(initialLocale);
    this.settings = {
      locale: this.i18n.getLocale(),
      bgmVolume: 0.75,
      sfxVolume: 0.85,
      timingMode: 'standard'
    };
    this.audio = new AudioEngine(this.settings.bgmVolume, this.settings.sfxVolume);
    this.sim = new OverworldSimulation(this.bundle.map, this.bundle.mapItems.mapObjects);
    this.roster = new RosterManager(
      this.creatureBundle.creatures.creatures,
      this.creatureBundle.moves.moves,
      'pyrokit',
      5
    );
    this.lastHavenRespawn = {
      mapId: this.bundle.map.id,
      x: this.bundle.map.spawn.x,
      y: this.bundle.map.spawn.y
    };
    this.critters = new AmbientCritterSystem(this.bundle.map);
    this.camera = new Camera2D(
      480,
      270,
      this.bundle.map.width * this.bundle.map.tileSize,
      this.bundle.map.height * this.bundle.map.tileSize
    );
    this.camera.snapTo(this.sim.player.x, this.sim.player.y);
    this.audio.setNatureBedEnabled(true);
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
    const prev = this.i18n.getLocale();
    this.i18n.setLocale(locale);
    const next = this.i18n.getLocale();
    this.settings.locale = next;
    if (prev !== next) {
      this.emitStateChange();
    }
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
    this.battle?.setTimingMode(mode);
    this.emitStateChange();
  }

  getCompanionTab(): CompanionTab | null {
    return this.companionTab;
  }

  setCompanionTab(tab: CompanionTab | null): void {
    if (this.companionTab === tab) return;
    if (this.screen === 'battle') return;
    if (tab !== null && this.sim.dialogue.isOpen()) return;
    this.companionTab = tab;
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
  }

  startWildBattle(speciesId: string, level: number, rng?: () => number): BattleSession {
    this.companionTab = null;
    this.settingsOpen = false;
    this.sim.dialogue.close();
    this.battle = BattleSession.startWildBattle({
      roster: this.roster,
      speciesCatalog: this.creatureBundle.creatures.creatures,
      movesCatalog: this.creatureBundle.moves.moves,
      itemsCatalog: this.bundle.items.items,
      enemySpeciesId: speciesId,
      enemyLevel: level,
      timingMode: this.settings.timingMode,
      rng
    });
    this.screen = 'battle';
    this.audio.startBgm('bgm_battle_pulse');
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
    return this.battle;
  }

  startTrainerBattle(
    trainerNameKey: string,
    enemyParty: Array<{ speciesId: string; level: number }>,
    rng?: () => number
  ): BattleSession {
    this.companionTab = null;
    this.settingsOpen = false;
    this.sim.dialogue.close();
    this.battle = BattleSession.startTrainerBattle({
      roster: this.roster,
      speciesCatalog: this.creatureBundle.creatures.creatures,
      movesCatalog: this.creatureBundle.moves.moves,
      itemsCatalog: this.bundle.items.items,
      trainerNameKey,
      enemyParty,
      timingMode: this.settings.timingMode,
      rng
    });
    this.screen = 'battle';
    this.audio.startBgm('bgm_battle_pulse');
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
    return this.battle;
  }

  triggerBattleTiming(): AttackTimingResult | null {
    if (!this.battle) return null;
    if (
      this.battle.phase !== 'attack_timing' &&
      this.battle.phase !== 'enemy_guard_timing'
    ) {
      return null;
    }
    const prevLevel = this.battle.getActivePlayer().level;
    const res = this.battle.submitActionTiming(false);
    if (res.grade === 'perfect') {
      this.audio.playSfx('sfx_timing_perfect');
    } else if (res.grade === 'good') {
      this.audio.playSfx('sfx_timing_good');
    } else {
      this.audio.playSfx('sfx_hit_impact');
    }
    const postPhase: string = this.battle.phase;
    if (postPhase === 'victory' && this.battle.lastExpResult) {
      if (
        this.battle.lastExpResult.evolvedTo ||
        this.battle.lastExpResult.leveledUpTo > prevLevel
      ) {
        this.audio.playSfx('sfx_level_up');
      }
    }
    this.emitStateChange();
    return res;
  }

  throwBattleOrb(itemId: string): CaptureResult | null {
    if (!this.battle) return null;
    const prevLevel = this.battle.getActivePlayer().level;
    this.audio.playSfx('sfx_orb_throw');
    const res = this.battle.chooseCaptureOrb(itemId, this.sim.inventory);
    if (res.captured) {
      this.audio.playSfx('sfx_capture_success');
      if (
        this.battle.lastExpResult &&
        (this.battle.lastExpResult.evolvedTo ||
          this.battle.lastExpResult.leveledUpTo > prevLevel)
      ) {
        this.audio.playSfx('sfx_level_up');
      }
    }
    this.emitStateChange();
    return res;
  }

  selectBattleMove(moveIndex: number): boolean {
    if (!this.battle) return false;
    const ok = this.battle.chooseMove(moveIndex);
    if (ok) {
      this.audio.playSfx('sfx_ui_confirm');
      this.emitStateChange();
    }
    return ok;
  }

  selectBasicStrike(): boolean {
    if (!this.battle) return false;
    const ok = this.battle.chooseBasicStrike();
    if (ok) {
      this.audio.playSfx('sfx_ui_confirm');
      this.emitStateChange();
    }
    return ok;
  }

  useBattleMedicine(itemId: string, partyIndex: number): boolean {
    if (!this.battle) return false;
    const ok = this.battle.chooseMedicineItem(itemId, partyIndex, this.sim.inventory);
    if (ok) {
      this.audio.playSfx('sfx_ui_confirm');
      this.emitStateChange();
    }
    return ok;
  }

  switchBattleCreature(partyIndex: number): boolean {
    if (!this.battle) return false;
    const ok = this.battle.chooseSwitchCreature(partyIndex);
    if (ok) {
      this.audio.playSfx('sfx_ui_confirm');
      this.emitStateChange();
    }
    return ok;
  }

  runFromBattle(): boolean {
    if (!this.battle) return false;
    const ok = this.battle.chooseRun();
    this.audio.playSfx(ok ? 'sfx_ui_confirm' : 'sfx_qblock_empty');
    this.emitStateChange();
    return ok;
  }

  useOverworldMedicine(itemId: string, partyIndex: number): boolean {
    const ok = this.roster.useMedicineItem(
      itemId,
      partyIndex,
      this.sim.inventory,
      this.bundle.items.items
    );
    if (ok) {
      this.audio.playSfx('sfx_ui_confirm');
      this.emitStateChange();
    }
    return ok;
  }

  equipHeldItem(partyIndex: number, itemId: string | null): boolean {
    const ok = this.roster.equipHeldItem(
      partyIndex,
      itemId,
      this.sim.inventory,
      this.bundle.items.items
    );
    if (ok) {
      this.audio.playSfx('sfx_ui_confirm');
      this.emitStateChange();
    }
    return ok;
  }

  swapPartyLead(partyIndex: number): boolean {
    const ok = this.roster.swapPartySlots(0, partyIndex);
    if (ok) {
      this.audio.playSfx('sfx_ui_confirm');
      this.emitStateChange();
    }
    return ok;
  }

  movePartyMemberToBox(partyIndex: number): boolean {
    const ok = this.roster.movePartyToBox(partyIndex);
    if (ok) {
      this.audio.playSfx('sfx_ui_confirm');
      this.emitStateChange();
    }
    return ok;
  }

  moveBoxMemberToParty(boxIndex: number): boolean {
    const ok = this.roster.moveBoxToParty(boxIndex);
    if (ok) {
      this.audio.playSfx('sfx_ui_confirm');
      this.emitStateChange();
    }
    return ok;
  }

  finishBattle(): void {
    if (!this.battle) return;
    const resolution = this.battle.checkBattleResolution();
    if (resolution === 'defeat_safe_retreat') {
      this.roster.healAllParty();
      const ts = this.sim.map.tileSize;
      this.sim.setPlayerPositionPx(
        this.lastHavenRespawn.x * ts + ts * 0.5,
        this.lastHavenRespawn.y * ts + ts * 0.5,
        'down'
      );
      this.camera.snapTo(this.sim.player.x, this.sim.player.y);
      this.pushToast(this.i18n.t('battle.defeat_retreat'));
    }
    this.battle = null;
    this.screen = 'overworld';
    this.audio.startBgm('bgm_village_breeze');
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
    this.wind.advance(dtSeconds);
    this.transition.update(dtSeconds * 1000);
    if (this.screen === 'overworld') {
      this.critters.step(dtSeconds);
    }
    if (this.sim.map.id === 'starter_village') {
      this.smokeTimer += dtSeconds;
      if (this.smokeTimer >= 0.45) {
        this.smokeTimer = 0;
        this.particles.emitChimneySmoke(9 * 16 + 10, 4 * 16 - 4);
      }
    }
    this.emberTimer += dtSeconds;
    if (this.emberTimer >= 0.24 && this.sim.map.decorProps) {
      this.emberTimer = 0;
      const ts = this.sim.map.tileSize;
      for (const prop of this.sim.map.decorProps) {
        if (prop.kind === 'campfire' || prop.kind === 'brazier') {
          if (Math.random() > 0.35) {
            this.particles.emitFireEmber((prop.x + 0.5) * ts, (prop.y + 0.45) * ts);
          }
        }
      }
    }
    this.particles.update(
      dtSeconds,
      this.camera.renderX(),
      this.camera.renderY(),
      this.sim.map.weatherParticle === 'drifting_petals',
      this.wind.getGlobalGust()
    );

    if (input?.settingsPressed && !this.transition.isActive()) {
      this.setSettingsOpen(!this.settingsOpen);
    }

    if (this.screen === 'battle' && this.battle && !this.settingsOpen && !this.transition.isActive()) {
      const prevPhase = this.battle.phase;
      if (
        (input?.jumpPressed || input?.interactPressed) &&
        (this.battle.phase === 'attack_timing' || this.battle.phase === 'enemy_guard_timing')
      ) {
        this.triggerBattleTiming();
      } else {
        this.battle.update(dtSeconds * 1000);
        if (prevPhase !== this.battle.phase) {
          this.emitStateChange();
        }
      }
      return [];
    }

    if (
      this.screen !== 'overworld' ||
      this.settingsOpen ||
      this.companionTab !== null ||
      this.transition.isActive()
    ) {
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
    const wasRevealing = this.sim.dialogue.isRevealing();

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
      } else if (ev.type === 'wild_encounter') {
        this.startWildBattle(ev.speciesId, ev.level);
        return events;
      }
    }

    const nextLine = this.sim.dialogue.getCurrentLineKey();
    if (this.sim.dialogue.isOpen() && nextLine && (!wasDialogueOpen || nextLine !== prevLine)) {
      this.sim.dialogue.beginLineReveal(this.i18n.t(nextLine).length, 48);
    }

    const revealChanged = this.sim.dialogue.updateReveal(dtSeconds);
    if (
      wasDialogueOpen !== this.sim.dialogue.isOpen() ||
      prevLine !== nextLine ||
      wasRevealing !== this.sim.dialogue.isRevealing() ||
      revealChanged
    ) {
      if (wasDialogueOpen && prevLine !== nextLine) {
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
