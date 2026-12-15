import { AmbientCritterSystem } from '../domain/ambientCritters';
import { BattleSession, type AttackTimingResult, type CaptureResult } from '../domain/battleEngine';
import {
  createInitialCaretakerState,
  feedCreature,
  observeSpecies,
  type FeedCreatureResult,
  type ObserveResult
} from '../domain/befriendSystem';
import { createCreatureInstance, RosterManager } from '../domain/creatureProgression';
import {
  loadCreatureDataBundle,
  loadStarterVillageBundle,
  type CreatureDataBundle
} from '../domain/dataLoader';
import {
  getMapConfig,
  loadCaretakerWorldBundle,
  type WorldMapsBundle
} from '../domain/mapRegistry';
import {
  advanceGardenProgress,
  collectHarvestBasket,
  harvestPlot,
  plantSeed,
  waterPlot
} from '../domain/sanctuaryGarden';
import {
  discoverMemory,
  findIslandMemory,
  getMemoryProgress
} from '../domain/memoryJournal';
import { advanceWorldClock, cycleWeatherForPeriod, getTimePeriod } from '../domain/worldClock';
import { cookRecipe } from '../domain/cookingSystem';
import { OverworldSimulation, type SimEvent } from '../domain/overworldSim';
import { QuestTracker } from '../domain/questEngine';
import { RoamingCreatureSystem } from '../domain/roamingCreatures';
import {
  createDefaultExpansionHooks,
  parseAndValidateSaveJson,
  serializeSaveDataV1,
  type ExpansionHooksV1,
  type SaveDataV1,
  type SaveSlotId
} from '../domain/saveSystem';
import { buyShopItem, sellShopItem, type ShopTransactionResult } from '../domain/shopSystem';
import type {
  CaretakerStateV1,
  Direction,
  ElementType,
  GameDataBundle,
  GameSettings,
  Locale,
  MapNpcConfig,
  RoamingCreatureRuntime,
  TimingMode,
  WorldWeatherState
} from '../domain/types';
import { AudioEngine, type BgmTrackId } from '../engine/audio';
import { Camera2D } from '../engine/camera';
import type { InputSnapshot } from '../engine/input';
import { ParticlePool } from '../engine/particles';
import { TransitionController } from '../engine/transition';
import { WindField } from '../engine/windField';
import { createI18n, type I18nService } from '../i18n/i18n';
import { SaveStorageService, type SaveStorageAdapter } from './saveStorage';

export type ScreenMode = 'title' | 'overworld' | 'battle';
export type CompanionTab = 'party' | 'bag' | 'dex' | 'memories';

const PHASED_GUARDIAN_BOSS_IDS = new Set([
  'npc_leader_sylva',
  'npc_leader_marina',
  'npc_leader_volt',
  'npc_boss_aetherion'
]);

export class GameSessionController {
  readonly bundle: GameDataBundle;
  readonly worldBundle: WorldMapsBundle;
  readonly creatureBundle: CreatureDataBundle;
  readonly questTracker = new QuestTracker();
  readonly i18n: I18nService;
  readonly sim: OverworldSimulation;
  readonly roster: RosterManager;
  readonly camera: Camera2D;
  readonly particles = new ParticlePool(180);
  readonly wind = new WindField();
  critters: AmbientCritterSystem;
  roaming: RoamingCreatureSystem;
  readonly transition = new TransitionController();
  readonly audio: AudioEngine;
  readonly settings: GameSettings;
  readonly storage: SaveStorageService;

  battle: BattleSession | null = null;
  lastHavenRespawn: { mapId: string; x: number; y: number };
  expansionHooks: ExpansionHooksV1 = createDefaultExpansionHooks();
  caretakerState: CaretakerStateV1 = createInitialCaretakerState();
  playTimeSeconds = 0;
  playerName = 'Lữ Khách';
  mapTerrainVersion = 1;
  readonly shrineSeals = new Set<string>();
  readonly defeatedTrainers = new Set<string>();
  readonly activeQuestIds = new Set<string>();
  readonly completedQuestIds = new Set<string>();

  private screen: ScreenMode = 'title';
  private settingsOpen = false;
  private saveModalOpen = false;
  private shopOpen = false;
  private starterModalOpen = false;
  private victoryModalOpen = false;
  private gardenModalOpen = false;
  private cookingModalOpen = false;
  private befriendTarget: RoamingCreatureRuntime | null = null;
  private companionTab: CompanionTab | null = null;
  private activeTrainerNpc: MapNpcConfig | null = null;
  private smokeTimer = 0;
  private emberTimer = 0;
  private stepDistAccumPx = 0;
  private readonly partyElBuffer = new Set<ElementType>();
  private lastToastMessage: string | null = null;
  private readonly toastListeners = new Set<(msg: string) => void>();
  private readonly stateListeners = new Set<() => void>();

  constructor(initialLocale: Locale = 'vi', storageAdapter?: SaveStorageAdapter) {
    this.bundle = loadStarterVillageBundle();
    this.worldBundle = loadCaretakerWorldBundle();
    this.creatureBundle = loadCreatureDataBundle();
    this.i18n = createI18n(initialLocale);
    this.storage = new SaveStorageService(storageAdapter);
    this.settings = {
      locale: this.i18n.getLocale(),
      bgmVolume: 0.75,
      sfxVolume: 0.85,
      timingMode: 'standard'
    };
    this.audio = new AudioEngine(this.settings.bgmVolume, this.settings.sfxVolume);
    this.sim = new OverworldSimulation(
      getMapConfig(this.worldBundle, 'starter_village'),
      this.worldBundle.mapItems.mapObjects
    );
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
    this.roaming = new RoamingCreatureSystem(this.sim.map, this.worldBundle.mapItems.mapObjects);
    this.sim.setRoamingCreatures(this.roaming.getStates());
    this.syncPartyElements();
    this.camera = new Camera2D(
      480,
      270,
      this.bundle.map.width * this.bundle.map.tileSize,
      this.bundle.map.height * this.bundle.map.tileSize
    );
    this.camera.snapTo(this.sim.player.x, this.sim.player.y);
    this.syncQuestsFromFlags();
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
    if (open) {
      this.starterModalOpen = false;
    }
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

  startWildBattle(
    speciesId: string,
    level: number,
    rng?: () => number,
    isCorrupted = false
  ): BattleSession {
    this.companionTab = null;
    this.befriendTarget = null;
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
      isCorrupted,
      mealBuffType: this.caretakerState.activeMealBuff?.buffType ?? null,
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
    rng?: () => number,
    bossPhaseCount = 1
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
      mealBuffType: this.caretakerState.activeMealBuff?.buffType ?? null,
      bossPhaseCount,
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
    if ((postPhase === 'victory' || postPhase === 'purified') && this.battle.lastExpResult) {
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

  choosePurifyBattle(): boolean {
    if (!this.battle) return false;
    const ok = this.battle.choosePurify();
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
      if (this.lastHavenRespawn.mapId !== this.sim.map.id) {
        this.switchToMap(
          this.lastHavenRespawn.mapId,
          this.lastHavenRespawn.x,
          this.lastHavenRespawn.y,
          'down'
        );
      } else {
        const ts = this.sim.map.tileSize;
        this.sim.setPlayerPositionPx(
          this.lastHavenRespawn.x * ts + ts * 0.5,
          this.lastHavenRespawn.y * ts + ts * 0.5,
          'down'
        );
        this.camera.snapTo(this.sim.player.x, this.sim.player.y);
      }
      this.pushToast(this.i18n.t('battle.defeat_retreat'));
    } else if (resolution === 'victory' && this.activeTrainerNpc) {
      const npc = this.activeTrainerNpc;
      this.defeatedTrainers.add(npc.id);
      this.sim.defeatedTrainers.add(npc.id);
      const rewardCoins = npc.rewardCoins ?? 0;
      this.sim.coins += rewardCoins;
      if (npc.setsFlagOnWin) {
        this.sim.worldFlags.add(npc.setsFlagOnWin);
      }
      if (npc.givesItemIdOnWin) {
        this.sim.inventory[npc.givesItemIdOnWin] =
          (this.sim.inventory[npc.givesItemIdOnWin] ?? 0) + 1;
        if (npc.givesItemIdOnWin.endsWith('_seal')) {
          this.shrineSeals.add(npc.givesItemIdOnWin);
        }
      }
      if (npc.triggersPart1Finale) {
        this.expansionHooks.part1Cleared = true;
        this.victoryModalOpen = true;
      }
      this.syncQuestsFromFlags();
      this.pushToast(
        this.i18n.t('battle.trainer_victory_toast', {
          name: this.i18n.t(npc.nameKey),
          coins: rewardCoins
        })
      );
      this.saveToSlot('auto');
    } else if (resolution === 'purified') {
      const spId = this.battle.enemy.speciesId;
      const curBond = this.caretakerState.creatureBonds[spId] ?? 0;
      this.caretakerState.creatureBonds[spId] = Math.min(100, curBond + 40);
      this.syncPartyElements();
      this.saveToSlot('auto');
      this.pushToast(this.i18n.t('battle.purified_toast'));
    }
    if (resolution === 'victory' || resolution === 'purified' || resolution === 'captured') {
      const bt = this.caretakerState.activeMealBuff?.buffType;
      if (bt === 'guard_boost' || bt === 'exp_boost' || bt === 'stamina_regen') {
        this.consumeMealBuffCharge(bt);
        this.saveToSlot('auto');
      }
    }
    this.activeTrainerNpc = null;
    this.battle = null;
    this.screen = 'overworld';
    this.audio.startBgm((this.sim.map.bgmId as BgmTrackId) || 'bgm_village_breeze');
    this.emitStateChange();
  }

  getAreaTitle(): string {
    return this.i18n.t(this.sim.map.nameKey);
  }

  getObjectiveText(): string {
    const active = this.questTracker.getActiveObjective(this.sim.worldFlags);
    if (active) {
      return this.i18n.t(active.step.objectiveKey);
    }
    if (this.sim.worldFlags.has('flag_part1_cleared') || this.expansionHooks.part1Cleared) {
      return this.i18n.t('quest.part1_master_complete');
    }
    if (this.sim.worldFlags.has('flag_badge_tidal')) {
      return this.i18n.t('quest.act2_complete');
    }
    return this.i18n.t('quest.act1_complete');
  }

  getOpenedBlockUids(): string[] {
    return Array.from(this.sim.globalOpenedObjects);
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

  isSaveModalOpen(): boolean {
    return this.saveModalOpen;
  }

  setSaveModalOpen(open: boolean): void {
    if (this.saveModalOpen === open) return;
    if (open && this.screen === 'battle') return;
    this.saveModalOpen = open;
    if (open) {
      this.companionTab = null;
      this.shopOpen = false;
    }
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
  }

  isShopOpen(): boolean {
    return this.shopOpen;
  }

  setShopOpen(open: boolean): void {
    if (this.shopOpen === open) return;
    if (open && this.screen !== 'overworld') return;
    this.shopOpen = open;
    if (open) {
      this.companionTab = null;
      this.saveModalOpen = false;
      this.starterModalOpen = false;
    }
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
  }

  isStarterModalOpen(): boolean {
    return this.starterModalOpen;
  }

  isVictoryModalOpen(): boolean {
    return this.victoryModalOpen;
  }

  getBefriendTarget(): RoamingCreatureRuntime | null {
    return this.befriendTarget;
  }

  closeBefriendModal(): void {
    if (!this.befriendTarget) return;
    this.befriendTarget = null;
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
  }

  isGardenModalOpen(): boolean {
    return this.gardenModalOpen;
  }

  setGardenModalOpen(open: boolean): void {
    if (this.gardenModalOpen === open) return;
    this.gardenModalOpen = open;
    if (open) {
      this.cookingModalOpen = false;
      this.saveModalOpen = false;
      this.shopOpen = false;
      this.companionTab = null;
    }
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
  }

  isCookingModalOpen(): boolean {
    return this.cookingModalOpen;
  }

  setCookingModalOpen(open: boolean): void {
    if (this.cookingModalOpen === open) return;
    this.cookingModalOpen = open;
    if (open) {
      this.gardenModalOpen = false;
      this.saveModalOpen = false;
      this.shopOpen = false;
      this.companionTab = null;
    }
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
  }

  teleportToSanctuary(): boolean {
    if (this.sim.map.id === 'sanctuary_garden' || !this.sim.map.isSafeHaven) {
      this.audio.playSfx('sfx_qblock_empty');
      return false;
    }
    this.caretakerState.returnWaystone = {
      mapId: this.sim.map.id,
      x: this.sim.player.x,
      y: this.sim.player.y,
      facing: this.sim.player.facing
    };
    if (!this.sim.worldFlags.has('flag_received_starter_seeds')) {
      this.sim.worldFlags.add('flag_received_starter_seeds');
      this.sim.inventory.meadow_berry_seed = (this.sim.inventory.meadow_berry_seed ?? 0) + 2;
    }
    this.switchToMap('sanctuary_garden', 12, 7, 'down');
    this.audio.playSfx('sfx_capture_success');
    this.particles.emitQBlockBurst(this.sim.player.x, this.sim.player.y - 6);
    this.saveToSlot('auto');
    this.pushToast(this.i18n.t('sanctuary.teleported_toast'));
    this.emitStateChange();
    return true;
  }

  returnFromSanctuary(): boolean {
    if (this.sim.map.id !== 'sanctuary_garden') {
      return false;
    }
    const rw = this.caretakerState.returnWaystone;
    this.gardenModalOpen = false;
    this.cookingModalOpen = false;
    if (rw && this.worldBundle.maps[rw.mapId]) {
      this.switchToMap(rw.mapId);
      this.sim.setPlayerPositionPx(rw.x, rw.y, rw.facing);
      this.camera.snapTo(rw.x, rw.y);
    } else {
      this.switchToMap('starter_village', 12, 12, 'down');
    }
    this.caretakerState.returnWaystone = null;
    this.audio.playSfx('sfx_ui_confirm');
    this.saveToSlot('auto');
    this.pushToast(this.i18n.t('sanctuary.returned_toast'));
    this.emitStateChange();
    return true;
  }

  plantGardenSeed(plotIndex: number, seedId: string) {
    const res = plantSeed(this.caretakerState, plotIndex, seedId, this.sim.inventory);
    if (res.ok) {
      this.audio.playSfx('sfx_qblock_ding');
      this.saveToSlot('auto');
      this.emitStateChange();
    } else {
      this.audio.playSfx('sfx_qblock_empty');
    }
    return res;
  }

  waterGardenPlot(plotIndex: number) {
    const res = waterPlot(this.caretakerState, plotIndex);
    if (res.ok) {
      this.audio.playSfx('sfx_heal_haven');
      this.saveToSlot('auto');
      this.emitStateChange();
    } else {
      this.audio.playSfx('sfx_qblock_empty');
    }
    return res;
  }

  harvestGardenPlot(plotIndex: number) {
    const res = harvestPlot(
      this.caretakerState,
      plotIndex,
      this.sim.inventory,
      this.roster.box,
      this.creatureBundle.creatures.creatures
    );
    if (res.ok) {
      this.audio.playSfx('sfx_capture_success');
      this.saveToSlot('auto');
      this.emitStateChange();
    } else {
      this.audio.playSfx('sfx_qblock_empty');
    }
    return res;
  }

  collectGardenBasket(): Record<string, number> {
    const collected = collectHarvestBasket(this.caretakerState, this.sim.inventory);
    const total = Object.values(collected).reduce((s, n) => s + n, 0);
    if (total > 0) {
      this.audio.playSfx('sfx_capture_success');
      this.saveToSlot('auto');
      this.pushToast(this.i18n.t('garden.basket_collected_toast', { count: total }));
      this.emitStateChange();
    } else {
      this.audio.playSfx('sfx_qblock_empty');
    }
    return collected;
  }

  cookCampfireRecipe(recipeId: string) {
    const res = cookRecipe(recipeId, this.sim.inventory, this.caretakerState, this.roster);
    if (res.ok && res.recipe) {
      this.audio.playSfx('sfx_heal_haven');
      this.particles.emitQBlockBurst(this.sim.player.x, this.sim.player.y - 6);
      this.saveToSlot('auto');
      this.pushToast(
        this.i18n.t('cooking.cooked_toast', { name: this.i18n.t(res.recipe.nameKey) })
      );
      this.emitStateChange();
    } else {
      this.audio.playSfx('sfx_qblock_empty');
    }
    return res;
  }

  discoverIslandMemory(memoryId: string): boolean {
    const res = discoverMemory(this.caretakerState, memoryId);
    if (!res.ok) return false;
    if (res.newlyDiscovered) {
      const mem = findIslandMemory(memoryId);
      const prog = getMemoryProgress(this.caretakerState);
      this.audio.playSfx('sfx_capture_success');
      this.particles.emitQBlockBurst(this.sim.player.x, this.sim.player.y - 6);
      this.saveToSlot('auto');
      this.pushToast(
        this.i18n.t('memory.discovered_toast', {
          title: mem ? this.i18n.t(mem.titleKey) : memoryId,
          count: prog.discovered,
          total: prog.total
        })
      );
      this.emitStateChange();
    }
    return true;
  }

  setWorldTimeMinutes(minutes: number): void {
    this.caretakerState.worldTimeMinutes = ((minutes % 1440) + 1440) % 1440;
    this.emitStateChange();
  }

  setWeatherState(weather: WorldWeatherState): void {
    this.caretakerState.weatherState = weather;
    this.emitStateChange();
  }

  observeActiveBefriendTarget(): ObserveResult | null {
    if (!this.befriendTarget) return null;
    const spec =
      this.creatureBundle.creatures.creatures.find(
        (c) => c.id === this.befriendTarget!.speciesId
      ) ?? this.creatureBundle.creatures.creatures[0];
    const primaryEl = spec.elements[0] ?? 'grass';
    const res = observeSpecies(
      this.befriendTarget.speciesId,
      this.befriendTarget.behavior,
      this.caretakerState,
      primaryEl
    );
    this.roster.markSeen(this.befriendTarget.speciesId);
    this.audio.playSfx('sfx_qblock_ding');
    this.saveToSlot('auto');
    this.emitStateChange();
    return res;
  }

  feedActiveBefriendTarget(itemId: string): FeedCreatureResult {
    if (!this.befriendTarget) {
      return {
        ok: false,
        errorKey: 'befriend.no_food',
        isFavorite: false,
        bondDelta: 0,
        bondAfter: 0,
        befriended: false,
        sentToBox: false
      };
    }
    const spec =
      this.creatureBundle.creatures.creatures.find(
        (c) => c.id === this.befriendTarget!.speciesId
      ) ?? this.creatureBundle.creatures.creatures[0];
    const primaryEl = spec.elements[0] ?? 'grass';
    const mult =
      this.caretakerState.activeMealBuff?.buffType === 'bond_boost' &&
      this.caretakerState.activeMealBuff.remainingStepsOrBattles > 0
        ? 1.5
        : 1.0;

    const res = feedCreature({
      speciesId: this.befriendTarget.speciesId,
      level: this.befriendTarget.level,
      primaryElement: primaryEl,
      itemId,
      inventory: this.sim.inventory,
      state: this.caretakerState,
      roster: this.roster,
      speciesCatalog: this.creatureBundle.creatures.creatures,
      movesCatalog: this.creatureBundle.moves.moves,
      itemsCatalog: this.bundle.items.items,
      bondMultiplier: mult
    });

    if (res.ok) {
      if (mult > 1.0) {
        this.consumeMealBuffCharge('bond_boost');
      }
      this.audio.playSfx(res.befriended ? 'sfx_capture_success' : 'sfx_qblock_ding');
      if (res.befriended) {
        const name = this.i18n.t(spec.nameKey);
        this.roaming.removeCreature(this.befriendTarget.uid);
        this.sim.setRoamingCreatures(this.roaming.getStates());
        this.syncPartyElements();
        this.pushToast(this.i18n.t('befriend.recruited_toast', { name }));
        this.befriendTarget = null;
      }
      this.saveToSlot('auto');
      this.emitStateChange();
    } else {
      this.audio.playSfx('sfx_qblock_empty');
    }
    return res;
  }

  setVictoryModalOpen(open: boolean): void {
    if (this.victoryModalOpen === open) return;
    this.victoryModalOpen = open;
    if (open) {
      this.companionTab = null;
      this.saveModalOpen = false;
      this.shopOpen = false;
      this.starterModalOpen = false;
    }
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
  }

  setStarterModalOpen(open: boolean): void {
    if (this.starterModalOpen === open) return;
    if (open && this.screen !== 'overworld') return;
    this.starterModalOpen = open;
    if (open) {
      this.companionTab = null;
      this.saveModalOpen = false;
      this.shopOpen = false;
    }
    this.audio.playSfx('sfx_ui_confirm');
    this.emitStateChange();
  }

  chooseStarter(speciesId: 'pyrokit' | 'aquafin' | 'verdapaw'): boolean {
    const spec = this.creatureBundle.creatures.creatures.find((c) => c.id === speciesId);
    if (!spec) return false;

    const prevId = this.roster.party[0]?.speciesId ?? 'pyrokit';
    const starter = createCreatureInstance(spec, this.creatureBundle.moves.moves, 5);
    this.roster.party[0] = starter;
    this.roster.replaceStarterDex(prevId, speciesId);
    if (!this.sim.worldFlags.has('flag_chosen_starter')) {
      this.sim.inventory.aether_orb = (this.sim.inventory.aether_orb ?? 0) + 5;
    }
    this.sim.worldFlags.add('flag_chosen_starter');
    this.sim.dialogue.close();
    this.syncPartyElements();
    this.syncQuestsFromFlags();
    this.starterModalOpen = false;
    this.audio.playSfx('sfx_capture_success');
    this.saveToSlot('auto');
    this.pushToast(
      this.i18n.t('starter.chosen_toast', { name: this.i18n.t(spec.nameKey) })
    );
    this.emitStateChange();
    return true;
  }

  switchToMap(
    mapId: string,
    tileX?: number,
    tileY?: number,
    facing?: Direction
  ): void {
    const nextMap = getMapConfig(this.worldBundle, mapId);
    this.sim.loadMap(nextMap, this.worldBundle.mapItems.mapObjects, tileX, tileY, facing);
    this.critters = new AmbientCritterSystem(this.sim.map);
    this.roaming = new RoamingCreatureSystem(this.sim.map, this.worldBundle.mapItems.mapObjects);
    this.sim.setRoamingCreatures(this.roaming.getStates());
    this.camera.setMapBounds(
      this.sim.map.width * this.sim.map.tileSize,
      this.sim.map.height * this.sim.map.tileSize
    );
    this.camera.snapTo(this.sim.player.x, this.sim.player.y);
    this.mapTerrainVersion += 1;
    if (this.screen === 'overworld') {
      this.audio.startBgm((this.sim.map.bgmId as BgmTrackId) || 'bgm_village_breeze');
    }
    this.emitStateChange();
  }

  private syncPartyElements(): void {
    this.partyElBuffer.clear();
    for (const member of this.roster.party) {
      const spec = this.creatureBundle.creatures.creatures.find((c) => c.id === member.speciesId);
      if (!spec) continue;
      for (const el of spec.elements) {
        this.partyElBuffer.add(el);
      }
    }
    this.sim.setPartyElements(this.partyElBuffer);
  }

  private syncQuestsFromFlags(): void {
    const { activeQuestIds, completedQuestIds } = this.questTracker.getActiveAndCompletedIds(
      this.sim.worldFlags
    );
    this.activeQuestIds.clear();
    for (const id of activeQuestIds) this.activeQuestIds.add(id);
    this.completedQuestIds.clear();
    for (const id of completedQuestIds) this.completedQuestIds.add(id);
  }

  buyShopItemById(itemId: string, quantity = 1): ShopTransactionResult {
    const item = this.bundle.items.items.find((i) => i.id === itemId);
    if (!item) {
      return { ok: false, coins: this.sim.coins, errorKey: 'shop.error_invalid_qty' };
    }
    const res = buyShopItem(this.sim.coins, this.sim.inventory, item, quantity);
    if (res.ok) {
      this.sim.coins = res.coins;
      this.audio.playSfx('sfx_shop_coin');
      this.emitStateChange();
    } else {
      this.audio.playSfx('sfx_qblock_empty');
    }
    return res;
  }

  sellShopItemById(itemId: string, quantity = 1): ShopTransactionResult {
    const item = this.bundle.items.items.find((i) => i.id === itemId);
    if (!item) {
      return { ok: false, coins: this.sim.coins, errorKey: 'shop.error_invalid_qty' };
    }
    const res = sellShopItem(this.sim.coins, this.sim.inventory, item, quantity);
    if (res.ok) {
      this.sim.coins = res.coins;
      this.audio.playSfx('sfx_shop_coin');
      this.emitStateChange();
    } else {
      this.audio.playSfx('sfx_qblock_empty');
    }
    return res;
  }

  buildSaveSnapshot(): SaveDataV1 {
    const ts = this.sim.map.tileSize;
    const dex = this.roster.exportDexIds();
    const sealSet = new Set<string>(this.shrineSeals);
    for (const key of Object.keys(this.sim.inventory)) {
      if (key.endsWith('_seal') && this.sim.inventory[key] > 0) {
        sealSet.add(key);
      }
    }

    return {
      schemaVersion: 1,
      savedAtIso: new Date().toISOString(),
      playTimeSeconds: Math.round(this.playTimeSeconds),
      settings: structuredClone(this.settings),
      player: {
        name: this.playerName,
        coins: this.sim.coins,
        mapId: this.sim.map.id,
        x: Math.floor(this.sim.player.x / ts),
        y: Math.floor(this.sim.player.y / ts),
        facing: this.sim.player.facing,
        lastHavenRespawn: structuredClone(this.lastHavenRespawn),
        shrineSeals: Array.from(sealSet)
      },
      party: structuredClone(this.roster.party),
      sanctuaryBox: structuredClone(this.roster.box),
      dex,
      inventory: structuredClone(this.sim.inventory),
      worldState: {
        flags: Array.from(this.sim.worldFlags),
        openedMapObjects: this.getOpenedBlockUids(),
        defeatedTrainers: Array.from(this.defeatedTrainers),
        activeQuestIds: Array.from(this.activeQuestIds),
        completedQuestIds: Array.from(this.completedQuestIds)
      },
      expansionHooks: structuredClone(this.expansionHooks),
      caretakerState: structuredClone(this.caretakerState)
    };
  }

  applySaveSnapshot(data: SaveDataV1): void {
    this.setLocale(data.settings.locale);
    this.setBgmVolume(data.settings.bgmVolume);
    this.setSfxVolume(data.settings.sfxVolume);
    this.setTimingMode(data.settings.timingMode);

    this.playTimeSeconds = data.playTimeSeconds;
    this.playerName = data.player.name;
    this.shrineSeals.clear();
    for (const s of data.player.shrineSeals) this.shrineSeals.add(s);

    this.sim.coins = data.player.coins;
    for (const k of Object.keys(this.sim.inventory)) {
      delete this.sim.inventory[k];
    }
    for (const [k, qty] of Object.entries(data.inventory)) {
      if (qty > 0) {
        this.sim.inventory[k] = qty;
      }
    }

    this.sim.worldFlags.clear();
    for (const f of data.worldState.flags) {
      this.sim.worldFlags.add(f);
    }
    this.sim.globalOpenedObjects.clear();
    for (const uid of data.worldState.openedMapObjects) {
      this.sim.globalOpenedObjects.add(uid);
    }
    this.defeatedTrainers.clear();
    this.sim.defeatedTrainers.clear();
    for (const t of data.worldState.defeatedTrainers) {
      this.defeatedTrainers.add(t);
      this.sim.defeatedTrainers.add(t);
    }
    this.activeQuestIds.clear();
    for (const q of data.worldState.activeQuestIds) this.activeQuestIds.add(q);
    this.completedQuestIds.clear();
    for (const q of data.worldState.completedQuestIds) this.completedQuestIds.add(q);

    const targetMapId = this.worldBundle.maps[data.player.mapId] ? data.player.mapId : 'starter_village';
    this.switchToMap(targetMapId, data.player.x, data.player.y, data.player.facing);
    this.lastHavenRespawn = structuredClone(data.player.lastHavenRespawn);
    this.expansionHooks = structuredClone(data.expansionHooks);
    this.caretakerState = data.caretakerState
      ? structuredClone(data.caretakerState)
      : createInitialCaretakerState();

    this.roster.restoreSnapshotState(
      data.party,
      data.sanctuaryBox,
      data.dex.seenIds,
      data.dex.caughtIds
    );
    this.sim.setDexCount(this.roster.getDexCounts().seen);
    this.syncPartyElements();
    this.syncQuestsFromFlags();

    this.battle = null;
    this.activeTrainerNpc = null;
    this.saveModalOpen = false;
    this.shopOpen = false;
    this.starterModalOpen = false;
    this.victoryModalOpen = false;
    this.gardenModalOpen = false;
    this.cookingModalOpen = false;
    this.befriendTarget = null;
    this.companionTab = null;
    this.settingsOpen = false;
    this.sim.dialogue.close();

    if (this.screen === 'title') {
      this.audio.unlock();
      this.screen = 'overworld';
      this.audio.startBgm((this.sim.map.bgmId as BgmTrackId) || 'bgm_village_breeze');
    }
    this.camera.snapTo(this.sim.player.x, this.sim.player.y);
    this.emitStateChange();
  }

  hasAnySave(): boolean {
    return this.storage.hasAnySave();
  }

  saveToSlot(slotId: SaveSlotId): boolean {
    const ok = this.storage.saveToSlot(slotId, this.buildSaveSnapshot());
    if (ok && slotId !== 'auto') {
      this.audio.playSfx('sfx_ui_confirm');
      this.pushToast(this.i18n.t('save.saved_toast'));
    }
    this.emitStateChange();
    return ok;
  }

  loadFromSlot(slotId: SaveSlotId): boolean {
    const data = this.storage.loadFromSlot(slotId);
    if (!data) return false;
    this.applySaveSnapshot(data);
    this.audio.playSfx('sfx_ui_confirm');
    this.pushToast(this.i18n.t('save.loaded_toast'));
    return true;
  }

  continueLatestSave(): boolean {
    const latest = this.storage.getLatestAvailableSlot();
    if (!latest) return false;
    return this.loadFromSlot(latest);
  }

  exportSaveJson(): string {
    return serializeSaveDataV1(this.buildSaveSnapshot());
  }

  importSaveJson(jsonText: string): { ok: boolean; errors: string[] } {
    const check = parseAndValidateSaveJson(jsonText);
    if (!check.valid) {
      this.audio.playSfx('sfx_qblock_empty');
      return { ok: false, errors: check.errors };
    }
    this.applySaveSnapshot(check.data);
    this.storage.saveToSlot('auto', check.data);
    this.audio.playSfx('sfx_ui_confirm');
    this.pushToast(this.i18n.t('save.import_ok'));
    return { ok: true, errors: [] };
  }

  tick(dtSeconds: number, input?: InputSnapshot): SimEvent[] {
    if (this.screen === 'overworld' || this.screen === 'battle') {
      this.playTimeSeconds += dtSeconds;
    }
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
      this.sim.map.weatherParticle,
      this.wind.getGlobalGust()
    );

    if (input?.settingsPressed && !this.transition.isActive()) {
      if (this.victoryModalOpen) {
        this.setVictoryModalOpen(false);
      } else if (this.gardenModalOpen) {
        this.setGardenModalOpen(false);
      } else if (this.cookingModalOpen) {
        this.setCookingModalOpen(false);
      } else if (this.befriendTarget) {
        this.closeBefriendModal();
      } else if (this.starterModalOpen) {
        this.setStarterModalOpen(false);
      } else if (this.saveModalOpen) {
        this.setSaveModalOpen(false);
      } else if (this.shopOpen) {
        this.setShopOpen(false);
      } else if (this.companionTab !== null) {
        this.setCompanionTab(null);
      } else {
        this.setSettingsOpen(!this.settingsOpen);
      }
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
      this.saveModalOpen ||
      this.shopOpen ||
      this.starterModalOpen ||
      this.victoryModalOpen ||
      this.gardenModalOpen ||
      this.cookingModalOpen ||
      this.befriendTarget !== null ||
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

    if (
      this.screen === 'overworld' &&
      !this.settingsOpen &&
      !this.saveModalOpen &&
      !this.shopOpen &&
      !this.starterModalOpen &&
      !this.victoryModalOpen &&
      !this.gardenModalOpen &&
      !this.cookingModalOpen &&
      this.befriendTarget === null &&
      this.companionTab === null &&
      !this.sim.dialogue.isOpen()
    ) {
      this.roaming.step(dtSeconds);
      this.sim.setRoamingCreatures(this.roaming.getStates());
      const prevMin = Math.floor(this.caretakerState.worldTimeMinutes);
      const prevPeriod = getTimePeriod(this.caretakerState.worldTimeMinutes);
      const nextPeriod = advanceWorldClock(this.caretakerState, dtSeconds);
      if (nextPeriod !== prevPeriod) {
        this.caretakerState.weatherState = cycleWeatherForPeriod(nextPeriod, Math.random());
        this.emitStateChange();
      } else if (Math.floor(this.caretakerState.worldTimeMinutes) !== prevMin) {
        this.emitStateChange();
      }
    }
    this.sim.setDexCount(this.roster.getDexCounts().seen);
    this.syncPartyElements();
    const prevPxX = this.sim.player.x;
    const prevPxY = this.sim.player.y;
    const events = this.sim.step(dtSeconds, activeInput);
    const movedDist = Math.hypot(this.sim.player.x - prevPxX, this.sim.player.y - prevPxY);
    if (movedDist > 0 && movedDist < 64) {
      this.stepDistAccumPx += movedDist;
      const stepsEarned = Math.floor(this.stepDistAccumPx / 16);
      if (stepsEarned > 0) {
        this.stepDistAccumPx -= stepsEarned * 16;
        const adv = advanceGardenProgress(
          this.caretakerState,
          stepsEarned,
          this.roster.box,
          this.creatureBundle.creatures.creatures
        );
        const harvestedTotal = Object.values(adv.autoHarvested).reduce((s, n) => s + n, 0);
        if (harvestedTotal > 0) {
          this.saveToSlot('auto');
          this.pushToast(this.i18n.t('garden.auto_harvest_toast', { count: harvestedTotal }));
          this.emitStateChange();
        }
      }
    }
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
      } else if (ev.type === 'haven_rested') {
        this.roster.healAllParty();
        this.lastHavenRespawn = { mapId: ev.mapId, x: ev.x, y: ev.y };
        this.particles.emitQBlockBurst(this.sim.player.x, this.sim.player.y - 6);
        this.audio.playSfx('sfx_heal_haven');
        this.saveToSlot('auto');
        this.pushToast(this.i18n.t('haven.rested_toast'));
        this.emitStateChange();
      } else if (ev.type === 'shop_opened') {
        this.setShopOpen(true);
      } else if (ev.type === 'garden_board_opened') {
        this.setGardenModalOpen(true);
      } else if (ev.type === 'cooking_fire_opened') {
        this.setCookingModalOpen(true);
      } else if (ev.type === 'waystone_interacted') {
        if (this.sim.map.id === 'sanctuary_garden') {
          this.returnFromSanctuary();
        } else {
          this.teleportToSanctuary();
        }
        return events;
      } else if (ev.type === 'starter_ceremony_requested') {
        this.setStarterModalOpen(true);
      } else if (ev.type === 'portal_triggered') {
        const portal = ev.portal;
        this.audio.playSfx('sfx_ui_confirm');
        this.transition.start(portal.transition, 420, () => {
          this.switchToMap(
            portal.targetMapId,
            portal.targetX,
            portal.targetY,
            portal.targetFacing
          );
        });
        return events;
      } else if (ev.type === 'floor_switch_activated') {
        this.mapTerrainVersion += 1;
        this.audio.playSfx('sfx_qblock_ding');
        this.particles.emitQBlockBurst(this.sim.player.x, this.sim.player.y - 6);
        this.syncQuestsFromFlags();
        this.saveToSlot('auto');
        this.emitStateChange();
      } else if (ev.type === 'trainer_battle_requested') {
        this.activeTrainerNpc = ev.npc;
        const phaseCount = PHASED_GUARDIAN_BOSS_IDS.has(ev.npc.id) ? 2 : 1;
        this.startTrainerBattle(ev.npc.nameKey, ev.npc.trainerTeam ?? [], undefined, phaseCount);
        return events;
      } else if (ev.type === 'memory_echo_interacted') {
        this.discoverIslandMemory(ev.memoryId);
        this.emitStateChange();
      } else if (ev.type === 'astral_monument_inspected') {
        if (!ev.setsExpansionHook || ev.setsExpansionHook === 'northernAstralGateInspected') {
          this.expansionHooks.northernAstralGateInspected = true;
        }
        if (
          ev.shardId &&
          !this.expansionHooks.astralRelicShards.includes(ev.shardId)
        ) {
          this.expansionHooks.astralRelicShards.push(ev.shardId);
        }
        this.audio.playSfx('sfx_capture_success');
        this.particles.emitQBlockBurst(this.sim.player.x, this.sim.player.y - 6);
        this.syncQuestsFromFlags();
        this.saveToSlot('auto');
        this.pushToast(this.i18n.t('astral.monument_toast'));
        this.emitStateChange();
      } else if (ev.type === 'field_skill_used') {
        this.mapTerrainVersion += 1;
        this.audio.playSfx('sfx_qblock_ding');
        this.particles.emitQBlockBurst(this.sim.player.x, this.sim.player.y - 6);
        this.syncQuestsFromFlags();
        this.saveToSlot('auto');
        this.pushToast(this.i18n.t('field_skill.used_toast'));
        this.emitStateChange();
      } else if (ev.type === 'field_skill_missing_element') {
        this.audio.playSfx('sfx_qblock_empty');
      } else if (ev.type === 'roaming_creature_interacted') {
        this.roster.markSeen(ev.creature.speciesId);
        this.befriendTarget = ev.creature;
        this.audio.playSfx('sfx_ui_confirm');
        this.emitStateChange();
      } else if (ev.type === 'roaming_corrupted_encounter') {
        const sp = this.creatureBundle.creatures.creatures.find(
          (c) => c.id === ev.creature.speciesId
        );
        const name = sp ? this.i18n.t(sp.nameKey) : ev.creature.speciesId;
        this.roaming.removeCreature(ev.creature.uid);
        this.sim.setRoamingCreatures(this.roaming.getStates());
        this.pushToast(this.i18n.t('roaming.corrupted_encounter_toast', { name }));
        this.startWildBattle(ev.creature.speciesId, ev.creature.level, undefined, true);
        return events;
      } else if (ev.type === 'side_quest_completed') {
        this.audio.playSfx(ev.silentToast ? 'sfx_qblock_ding' : 'sfx_capture_success');
        this.particles.emitQBlockBurst(this.sim.player.x, this.sim.player.y - 6);
        this.syncQuestsFromFlags();
        this.saveToSlot('auto');
        if (ev.silentToast && ev.rewardsItemId) {
          const itemCfg = this.bundle.items.items.find((i) => i.id === ev.rewardsItemId);
          const itemName = itemCfg ? this.i18n.t(itemCfg.nameKey) : ev.rewardsItemId;
          this.pushToast(this.i18n.t('quest.got_item_toast', { item: itemName }));
        } else {
          this.pushToast(this.i18n.t('quest.side_completed_toast'));
        }
        this.emitStateChange();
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

  private consumeMealBuffCharge(expectedType: 'bond_boost' | 'guard_boost' | 'exp_boost' | 'stamina_regen'): void {
    const buff = this.caretakerState.activeMealBuff;
    if (!buff || buff.buffType !== expectedType) return;
    const next = buff.remainingStepsOrBattles - 1;
    if (next <= 0) {
      this.caretakerState.activeMealBuff = null;
    } else {
      buff.remainingStepsOrBattles = next;
    }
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
