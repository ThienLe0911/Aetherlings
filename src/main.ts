import './styles/main.css';
import { GameSessionController } from './app/gameSession';
import { UnifiedInputController } from './engine/input';
import { GameLoop } from './engine/loop';
import { loadSpriteAssets, WorldRenderer } from './engine/renderer';
import { DialogueBoxView } from './ui/dialogueBox';
import { BattleView } from './ui/battleView';
import { BefriendModalView } from './ui/befriendModal';
import { CompanionMenuView } from './ui/companionMenu';
import { CookingModalView } from './ui/cookingModal';
import { GardenModalView } from './ui/gardenModal';
import { HudView } from './ui/hud';
import { SaveModalView } from './ui/saveModal';
import { SettingsModalView } from './ui/settingsModal';
import { ShopModalView } from './ui/shopModal';
import { StarterModalView } from './ui/starterModal';
import { TitleScreenView } from './ui/titleScreen';
import { VictoryModalView } from './ui/victoryModal';
import { VirtualTouchPad } from './ui/virtualPad';

export interface AetherlingsDebugApi {
  getState: () => {
    screen: string;
    mapId: string;
    locale: string;
    settingsOpen: boolean;
    victoryModalOpen: boolean;
    companionTab: string | null;
    dialogueOpen: boolean;
    dialogueRevealing: boolean;
    dialogueTextVisibleLength: number;
    dialogueLineKey: string | null;
    flags: string[];
    defeatedTrainers: string[];
    player: { x: number; y: number; z: number; facing: string; isDashing: boolean };
    coins: number;
    inventory: Record<string, number>;
    openedBlocks: string[];
    canvasWidth: number;
    canvasHeight: number;
    canvasSmoothing: boolean;
    pixelBufferWidth: number;
    pixelBufferHeight: number;
    pixelSmoothing: boolean;
    lightingPassSmoothing: boolean;
    activeLightCount: number;
    critterCount: number;
    roamingCount: number;
    windTime: number;
    battle: {
      phase: string;
      isTrainerBattle: boolean;
      isCorrupted: boolean;
      purifyProgress: number;
      bossPhase: number;
      phase2BarrierActive: boolean;
      enemySpeciesId: string;
      enemyHp: number;
      enemyMaxHp: number;
      playerSpeciesId: string;
      playerHp: number;
      playerMaxHp: number;
      timingProgress01: number;
      lastTimingGrade: string | null;
    } | null;
    befriendSpeciesId: string | null;
    caretakerState: {
      creatureBonds: Record<string, number>;
      observedSpecies: string[];
      harvestBasket: Record<string, number>;
      discoveredMemories: string[];
      worldTimeMinutes: number;
      weatherState: string;
      returnWaystone: { mapId: string; x: number; y: number; facing: string } | null;
      gardenPlots: Array<{ plotIndex: number; seedId: string | null; cropId: string | null; growthPct: number; watered: boolean }>;
      activeMealBuff: { buffType: string; remainingStepsOrBattles: number } | null;
    };
    gardenModalOpen: boolean;
    cookingModalOpen: boolean;
    roamingList: Array<{ uid: string; speciesId: string; temperament: string; x: number; y: number }>;
    roster: {
      partyCount: number;
      boxCount: number;
      dexSeen: number;
      dexCaught: number;
      partySpecies: string[];
    };
    expansionHooks: {
      part1Cleared: boolean;
      northernAstralGateInspected: boolean;
      astralRelicShards: string[];
      reservedSanctuaryPlotLevel: number;
    };
  };
  teleportTile: (tileX: number, tileY: number, facing?: 'up' | 'down' | 'left' | 'right') => void;
  teleportPx: (x: number, y: number, facing?: 'up' | 'down' | 'left' | 'right') => void;
  startWildBattle: (speciesId: string, level: number, isCorrupted?: boolean) => void;
  giveItem: (itemId: string, quantity: number) => void;
  openCompanionTab: (tab: 'party' | 'bag' | 'dex' | 'memories' | null) => void;
  setWorldTimeMinutes: (minutes: number) => void;
  setWeatherState: (weather: 'clear' | 'breeze' | 'light_rain' | 'firefly_mist') => void;
  discoverMemory: (memoryId: string) => boolean;
  setBattleEnemyHpRatio: (ratio01: number) => void;
  setSaveModalOpen: (open: boolean) => void;
  setShopOpen: (open: boolean) => void;
  setStarterModalOpen: (open: boolean) => void;
  openGardenModal: (open: boolean) => void;
  openCookingModal: (open: boolean) => void;
  switchMap: (mapId: string, tileX?: number, tileY?: number) => void;
  defeatCurrentBattleEnemy: () => void;
  exportSaveJson: () => string;
  importSaveJson: (jsonText: string) => { ok: boolean; errors: string[] };
}

declare global {
  interface Window {
    __AETHERLINGS_DEBUG__?: AetherlingsDebugApi;
  }
}

async function bootstrap(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#world-canvas');
  const uiLayer = document.querySelector<HTMLElement>('#ui-layer');
  if (!canvas || !uiLayer) {
    throw new Error('Missing #world-canvas or #ui-layer mount elements');
  }

  const baseUrl = import.meta.env.BASE_URL;
  const creaturesSheetUrl = new URL(`${baseUrl}assets/sprites/creatures_sheet.png`, window.location.href).href;
  document.documentElement.style.setProperty('--creatures-sheet-url', `url("${creaturesSheetUrl}")`);
  const assets = await loadSpriteAssets(`${baseUrl}assets/sprites`);
  const session = new GameSessionController('vi');
  const input = new UnifiedInputController();
  input.attachKeyboard(window);

  // Unlock WebAudio safely on first user gesture
  const unlockOnce = () => {
    session.audio.unlock();
  };
  window.addEventListener('pointerdown', unlockOnce, { once: true, passive: true });
  window.addEventListener('keydown', unlockOnce, { once: true, passive: true });

  const renderer = new WorldRenderer(canvas, assets);
  new TitleScreenView(uiLayer, session);
  new HudView(uiLayer, session);
  new BattleView(uiLayer, session);
  new CompanionMenuView(uiLayer, session);
  new SaveModalView(uiLayer, session);
  new ShopModalView(uiLayer, session);
  new StarterModalView(uiLayer, session);
  new VictoryModalView(uiLayer, session);
  new BefriendModalView(uiLayer, session);
  new GardenModalView(uiLayer, session);
  new CookingModalView(uiLayer, session);
  new DialogueBoxView(uiLayer, session);
  new SettingsModalView(uiLayer, session);
  const virtualPad = new VirtualTouchPad(uiLayer, input, session.i18n);

  window.addEventListener('keydown', (ev) => {
    if (
      ev.key === 'Tab' &&
      session.getScreen() === 'overworld' &&
      !session.isSettingsOpen() &&
      !session.isSaveModalOpen() &&
      !session.isShopOpen() &&
      !session.isStarterModalOpen() &&
      !session.isVictoryModalOpen() &&
      !session.isGardenModalOpen() &&
      !session.isCookingModalOpen() &&
      !session.getBefriendTarget() &&
      !session.sim.dialogue.isOpen()
    ) {
      ev.preventDefault();
      session.audio.unlock();
      session.setCompanionTab(session.getCompanionTab() ? null : 'party');
    }
  });

  session.onStateChange(() => {
    const showPad =
      session.getScreen() === 'overworld' &&
      !session.isSettingsOpen() &&
      !session.isSaveModalOpen() &&
      !session.isShopOpen() &&
      !session.isStarterModalOpen() &&
      !session.isVictoryModalOpen() &&
      !session.isGardenModalOpen() &&
      !session.isCookingModalOpen() &&
      !session.getBefriendTarget() &&
      session.getCompanionTab() === null;
    virtualPad.setGameplayVisible(showPad);
  });
  virtualPad.setGameplayVisible(false);

  const loop = new GameLoop(
    (dtSec) => {
      const snap = input.consumeFrame();
      session.tick(dtSec, snap);
      virtualPad.setInteractHighlight(session.sim.getNearbyInteractableHint());
    },
    (realDeltaSec) => {
      if (session.getScreen() === 'battle' && session.battle) {
        renderer.renderBattle(realDeltaSec, session.battle, session.wind, session.transition);
      } else {
        renderer.render(
          realDeltaSec,
          session.sim.map,
          session.sim.player,
          session.sim.objects,
          session.camera,
          session.particles,
          session.transition,
          session.wind,
          session.critters.getStates(),
          session.mapTerrainVersion,
          session.roaming.getStates(),
          session.caretakerState,
          session.roster.box
        );
      }
    }
  );

  window.__AETHERLINGS_DEBUG__ = {
    getState: () => {
      const ctx = canvas.getContext('2d');
      const tel = renderer.getTelemetry();
      const b = session.battle;
      const dex = session.roster.getDexCounts();
      return {
        screen: session.getScreen(),
        mapId: session.sim.map.id,
        locale: session.i18n.getLocale(),
        settingsOpen: session.isSettingsOpen(),
        victoryModalOpen: session.isVictoryModalOpen(),
        companionTab: session.getCompanionTab(),
        dialogueOpen: session.sim.dialogue.isOpen(),
        dialogueRevealing: session.sim.dialogue.isRevealing(),
        dialogueTextVisibleLength: session.sim.dialogue.getRevealedChars(),
        dialogueLineKey: session.sim.dialogue.getCurrentLineKey(),
        flags: Array.from(session.sim.worldFlags),
        defeatedTrainers: Array.from(session.defeatedTrainers),
        player: {
          x: session.sim.player.x,
          y: session.sim.player.y,
          z: session.sim.player.z,
          facing: session.sim.player.facing,
          isDashing: session.sim.player.isDashing
        },
        coins: session.sim.coins,
        inventory: { ...session.sim.inventory },
        openedBlocks: session.getOpenedBlockUids(),
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        canvasSmoothing: ctx ? ctx.imageSmoothingEnabled : true,
        pixelBufferWidth: tel.pixelBufferWidth,
        pixelBufferHeight: tel.pixelBufferHeight,
        pixelSmoothing: tel.pixelSmoothing,
        lightingPassSmoothing: tel.lightingPassSmoothing,
        activeLightCount: tel.activeLightCount,
        critterCount: session.critters.getStates().length,
        roamingCount: session.roaming.getStates().length,
        windTime: session.wind.getTime(),
        battle: b
          ? {
              phase: b.phase,
              isTrainerBattle: b.isTrainerBattle,
              isCorrupted: b.isCorrupted,
              purifyProgress: b.purifyProgress,
              bossPhase: b.bossPhase,
              phase2BarrierActive: b.phase2BarrierActive,
              enemySpeciesId: b.enemy.speciesId,
              enemyHp: b.enemy.hp,
              enemyMaxHp: b.enemy.maxHp,
              playerSpeciesId: b.getActivePlayer().speciesId,
              playerHp: b.getActivePlayer().hp,
              playerMaxHp: b.getActivePlayer().maxHp,
              timingProgress01: b.timingProgress01,
              lastTimingGrade: b.lastTimingGrade
            }
          : null,
        befriendSpeciesId: session.getBefriendTarget()?.speciesId ?? null,
        gardenModalOpen: session.isGardenModalOpen(),
        cookingModalOpen: session.isCookingModalOpen(),
        caretakerState: {
          creatureBonds: { ...session.caretakerState.creatureBonds },
          observedSpecies: [...session.caretakerState.observedSpecies],
          harvestBasket: { ...session.caretakerState.harvestBasket },
          discoveredMemories: [...session.caretakerState.discoveredMemories],
          worldTimeMinutes: session.caretakerState.worldTimeMinutes,
          weatherState: session.caretakerState.weatherState,
          returnWaystone: session.caretakerState.returnWaystone
            ? { ...session.caretakerState.returnWaystone }
            : null,
          gardenPlots: session.caretakerState.gardenPlots.map((p) => ({ ...p })),
          activeMealBuff: session.caretakerState.activeMealBuff
            ? { ...session.caretakerState.activeMealBuff }
            : null
        },
        roamingList: session.roaming.getStates().map((r) => ({
          uid: r.uid,
          speciesId: r.speciesId,
          temperament: r.temperament,
          x: r.x,
          y: r.y
        })),
        roster: {
          partyCount: session.roster.party.length,
          boxCount: session.roster.box.length,
          dexSeen: dex.seen,
          dexCaught: dex.caught,
          partySpecies: session.roster.party.map((m) => m.speciesId)
        },
        expansionHooks: structuredClone(session.expansionHooks)
      };
    },
    teleportTile: (tileX, tileY, facing) => {
      session.setStarterModalOpen(false);
      const ts = session.sim.map.tileSize;
      session.sim.setPlayerPositionPx(tileX * ts + ts * 0.5, tileY * ts + ts * 0.5, facing);
      session.camera.snapTo(session.sim.player.x, session.sim.player.y);
    },
    teleportPx: (x, y, facing) => {
      session.setStarterModalOpen(false);
      session.sim.setPlayerPositionPx(x, y, facing);
      session.camera.snapTo(session.sim.player.x, session.sim.player.y);
    },
    startWildBattle: (speciesId, level, isCorrupted) => {
      session.startWildBattle(speciesId, level, undefined, Boolean(isCorrupted));
    },
    giveItem: (itemId, quantity) => {
      session.sim.inventory[itemId] = (session.sim.inventory[itemId] ?? 0) + quantity;
    },
    openCompanionTab: (tab) => {
      session.setCompanionTab(tab);
    },
    setWorldTimeMinutes: (minutes) => {
      session.setWorldTimeMinutes(minutes);
    },
    setWeatherState: (weather) => {
      session.setWeatherState(weather);
    },
    discoverMemory: (memoryId) => session.discoverIslandMemory(memoryId),
    setBattleEnemyHpRatio: (ratio01) => {
      if (!session.battle) return;
      session.battle.enemy.hp = Math.max(
        1,
        Math.round(session.battle.enemy.maxHp * Math.max(0.05, Math.min(1, ratio01)))
      );
    },
    setSaveModalOpen: (open) => {
      session.setSaveModalOpen(open);
    },
    setShopOpen: (open) => {
      session.setShopOpen(open);
    },
    setStarterModalOpen: (open) => {
      session.setStarterModalOpen(open);
    },
    openGardenModal: (open) => {
      session.setGardenModalOpen(open);
    },
    openCookingModal: (open) => {
      session.setCookingModalOpen(open);
    },
    switchMap: (mapId, tileX, tileY) => {
      session.switchToMap(mapId, tileX, tileY);
    },
    defeatCurrentBattleEnemy: () => {
      if (!session.battle) return;
      session.battle.enemy.hp = 1;
      if (session.battle.phase !== 'attack_timing') {
        session.battle.phase = 'command_select';
        session.battle.getActivePlayer().stamina = session.battle.getActivePlayer().maxStamina;
        session.battle.chooseMove(0);
      }
      session.triggerBattleTiming();
    },
    exportSaveJson: () => session.exportSaveJson(),
    importSaveJson: (jsonText) => session.importSaveJson(jsonText)
  };

  loop.start();
}

void bootstrap();
