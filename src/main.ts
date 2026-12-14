import './styles/main.css';
import { GameSessionController } from './domain/gameSession';
import { UnifiedInputController } from './engine/input';
import { GameLoop } from './engine/loop';
import { loadSpriteAssets, WorldRenderer } from './engine/renderer';
import { DialogueBoxView } from './ui/dialogueBox';
import { HudView } from './ui/hud';
import { SettingsModalView } from './ui/settingsModal';
import { TitleScreenView } from './ui/titleScreen';
import { VirtualTouchPad } from './ui/virtualPad';

export interface AetherlingsDebugApi {
  getState: () => {
    screen: string;
    locale: string;
    settingsOpen: boolean;
    dialogueOpen: boolean;
    dialogueLineKey: string | null;
    player: { x: number; y: number; z: number; facing: string; isDashing: boolean };
    coins: number;
    inventory: Record<string, number>;
    openedBlocks: string[];
    canvasSmoothing: boolean;
  };
  teleportTile: (tileX: number, tileY: number, facing?: 'up' | 'down' | 'left' | 'right') => void;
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

  const assets = await loadSpriteAssets('/assets/sprites');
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
  new DialogueBoxView(uiLayer, session);
  new SettingsModalView(uiLayer, session);
  const virtualPad = new VirtualTouchPad(uiLayer, input, session.i18n);

  session.onStateChange(() => {
    const showPad = session.getScreen() === 'overworld' && !session.isSettingsOpen();
    virtualPad.setGameplayVisible(showPad);
  });
  virtualPad.setGameplayVisible(false);

  const loop = new GameLoop(
    (dtSec) => {
      const snap = input.consumeFrame();
      session.tick(dtSec, snap);
      virtualPad.setInteractHighlight(session.sim.getNearbyInteractableHint());
    },
    () => {
      renderer.render(
        1 / 60,
        session.sim.map,
        session.sim.player,
        session.sim.objects,
        session.camera,
        session.particles,
        session.transition
      );
    }
  );

  window.__AETHERLINGS_DEBUG__ = {
    getState: () => {
      const ctx = canvas.getContext('2d');
      return {
        screen: session.getScreen(),
        locale: session.i18n.getLocale(),
        settingsOpen: session.isSettingsOpen(),
        dialogueOpen: session.sim.dialogue.isOpen(),
        dialogueLineKey: session.sim.dialogue.getCurrentLineKey(),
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
        canvasSmoothing: ctx ? ctx.imageSmoothingEnabled : false
      };
    },
    teleportTile: (tileX, tileY, facing) => {
      const ts = session.sim.map.tileSize;
      session.sim.setPlayerPositionPx(tileX * ts + ts * 0.5, tileY * ts + ts * 0.5, facing);
      session.camera.snapTo(session.sim.player.x, session.sim.player.y);
    }
  };

  loop.start();
}

void bootstrap();
