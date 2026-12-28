import { purchaseBonfireUpgrade } from '../domain/bonfireUpgrades';
import {
  createCombatState,
  damageEnemy,
  drainCombatEvents,
  getNextStageId,
  stepCombat,
  switchPlayerForm,
  triggerAttack,
  triggerDash,
  triggerHealPotion,
  triggerSkill1,
  triggerSkill2
} from '../domain/combatSim';
import { getFormStats, getNextFormId } from '../domain/forms';
import {
  applyStageClearToSave,
  createDefaultSaveV2,
  loadSaveV2FromStorage,
  persistSaveV2ToStorage,
  type LocaleId,
  type SaveDataV2
} from '../domain/saveV2';
import type { CombatState, HeroFormId, StageId, UpgradeKey } from '../domain/types';
import { AudioV2 } from '../engine/audioV2';
import { ThreeWorldRenderer } from '../engine/threeWorldRenderer';
import { setV2Locale, tv2 } from '../i18n/i18nV2';
import { clearChildren } from '../ui/dom';
import { createActionHud, type HudHandle } from '../ui/hudAndMobile';
import {
  buildBonfireModal,
  buildResultModal,
  buildSettingsModal,
  buildStageSelectModal,
  buildStoryBannerModal,
  buildTitleOverlay
} from '../ui/overlays';

type ScreenMode = 'title' | 'playing';
type ModalKind = 'none' | 'bonfire' | 'stages' | 'story' | 'settings' | 'result';

export class V2GameController {
  private uiLayer: HTMLElement;
  private renderer: ThreeWorldRenderer;
  private audio = new AudioV2();

  private save: SaveDataV2;
  private hasSave: boolean;
  private state: CombatState;
  private mode: ScreenMode = 'title';
  private modal: ModalKind = 'none';
  private bonfireReturnModal: ModalKind = 'none';
  private resultKind: 'clear' | 'defeat' | 'victory' = 'clear';
  private shownStoryKeys = new Set<string>();
  private pendingStoryText = '';

  private hud: HudHandle;
  private modalLayer: HTMLElement;
  private titleLayer: HTMLElement;

  private keys = new Set<string>();
  private joyX = 0;
  private joyZ = 0;
  private toastText: string | null = null;
  private toastTimer = 0;
  private stageCommitted = false;

  private rafId = 0;
  private lastTs = 0;

  constructor(canvas: HTMLCanvasElement, uiLayer: HTMLElement) {
    this.uiLayer = uiLayer;

    const loaded = loadSaveV2FromStorage(this.getStorage());
    this.save = loaded.save;
    this.hasSave = loaded.exists;
    setV2Locale(this.save.locale);
    this.audio.setEnabled(this.save.soundEnabled);

    this.renderer = new ThreeWorldRenderer(canvas);
    this.renderer.setBloomEnabled(this.save.bloomEnabled);

    this.state = createCombatState(this.save.lastStageId, this.save.preferredForm, this.save.upgrades);

    this.hud = createActionHud({
      onFormSwitch: (form) => this.doSwitchForm(form),
      onCycleForm: () => this.doSwitchForm(getNextFormId(this.state.player.form)),
      onAttack: () => {
        this.audio.unlock();
        triggerAttack(this.state);
      },
      onDash: () => {
        this.audio.unlock();
        triggerDash(this.state, this.getMoveVector().x || undefined, this.getMoveVector().z || undefined);
      },
      onSkill1: () => {
        this.audio.unlock();
        triggerSkill1(this.state);
      },
      onSkill2: () => {
        this.audio.unlock();
        triggerSkill2(this.state);
      },
      onHeal: () => {
        this.audio.unlock();
        triggerHealPotion(this.state);
      },
      onBonfire: () => this.openModal('bonfire'),
      onSettings: () => this.openModal('settings'),
      onJoystickChange: (x, z) => {
        this.joyX = x;
        this.joyZ = z;
      }
    });

    this.titleLayer = document.createElement('div');
    this.modalLayer = document.createElement('div');
    clearChildren(this.uiLayer);
    this.uiLayer.append(this.hud.root, this.hud.mobileRoot, this.titleLayer, this.modalLayer);

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.exposeDebugHook();
    this.renderUi();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private exposeDebugHook(): void {
    (window as unknown as Record<string, unknown>).__AETHERLINGS_V2_DEBUG__ = {
      getState: () => ({
        mode: this.mode,
        modal: this.modal,
        stageId: this.state.stage.id,
        form: this.state.player.form,
        hp: this.state.player.hp,
        maxHp: this.state.player.maxHp,
        x: this.state.player.x,
        z: this.state.player.z,
        phase: this.state.phase,
        waveIndex: this.state.waveIndex,
        enemies: this.state.enemies.length,
        portalActive: this.state.portalActive,
        essences: this.save.essences,
        essencesEarned: this.state.essencesEarned,
        webgl: this.renderer.isWebGLActive(),
        boss: this.state.enemies.find((e) => e.isBoss)
          ? {
              id: this.state.enemies.find((e) => e.isBoss)!.bossId,
              hp: this.state.enemies.find((e) => e.isBoss)!.hp,
              maxHp: this.state.enemies.find((e) => e.isBoss)!.maxHp,
              phase: this.state.enemies.find((e) => e.isBoss)!.phase,
              shield: this.state.enemies.find((e) => e.isBoss)!.shield
            }
          : null
      }),
      switchForm: (form: HeroFormId) => {
        this.state.player.formSwitchCooldown = 0;
        return this.doSwitchForm(form);
      },
      startStage: (stageId: StageId) => this.startStage(stageId, false),
      clearWave: () => {
        for (const e of [...this.state.enemies]) {
          damageEnemy(this.state, e, 99999, 99999, 1, 0);
        }
      },
      triggerBossPhase2: () => {
        const boss = this.state.enemies.find((e) => e.isBoss);
        if (boss) {
          damageEnemy(this.state, boss, Math.ceil(boss.maxHp * 0.55), 0, 1, 0);
        }
      },
      grantEssences: (amount: number) => {
        this.save.essences += amount;
        persistSaveV2ToStorage(this.save, this.getStorage());
      },
      enterPortal: () => {
        if (this.state.portalActive) {
          this.state.player.x = this.state.portalX;
          this.state.player.z = this.state.portalZ;
        }
      }
    };
  }

  private getStorage(): Storage | undefined {
    try {
      return window.localStorage;
    } catch {
      return undefined;
    }
  }

  private clearInputs(): void {
    this.keys.clear();
    this.joyX = 0;
    this.joyZ = 0;
  }

  private handleWindowBlur = (): void => {
    this.clearInputs();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) this.clearInputs();
  };

  private handleResize = (): void => {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.mode !== 'playing' || this.modal !== 'none') return;
    this.audio.unlock();
    const k = e.key.toLowerCase();
    this.keys.add(k);

    if (k === ' ' || k === 'j') {
      e.preventDefault();
      triggerAttack(this.state);
    } else if (k === 'shift' || k === 'k') {
      e.preventDefault();
      const mv = this.getMoveVector();
      triggerDash(this.state, mv.x || undefined, mv.z || undefined);
    } else if (k === 'e' || k === 'u') {
      triggerSkill1(this.state);
    } else if (k === 'r' || k === 'i') {
      triggerSkill2(this.state);
    } else if (k === 'f') {
      triggerHealPotion(this.state);
    } else if (k === '1') {
      this.doSwitchForm('moonlit');
    } else if (k === '2') {
      this.doSwitchForm('fox');
    } else if (k === '3') {
      this.doSwitchForm('knight');
    } else if (k === 'q') {
      this.doSwitchForm(getNextFormId(this.state.player.form));
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private getMoveVector(): { x: number; z: number } {
    let x = this.joyX;
    let z = this.joyZ;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) z -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) z += 1;
    return { x, z };
  }

  private doSwitchForm(form: HeroFormId): boolean {
    this.audio.unlock();
    const ok = switchPlayerForm(this.state, form);
    if (ok) {
      this.save.preferredForm = form;
      persistSaveV2ToStorage(this.save, this.getStorage());
    }
    return ok;
  }

  private showToast(text: string, duration = 2.2): void {
    this.toastText = text;
    this.toastTimer = duration;
  }

  private startStage(stageId: StageId, showStory = true): void {
    this.audio.unlock();
    this.clearInputs();
    this.mode = 'playing';
    this.modal = 'none';
    this.bonfireReturnModal = 'none';
    this.stageCommitted = false;
    this.state = createCombatState(stageId, this.save.preferredForm, this.save.upgrades);
    this.save.lastStageId = stageId;
    persistSaveV2ToStorage(this.save, this.getStorage());

    const storyKey = this.state.stage.storyBannerKey;
    if (showStory && storyKey && !this.shownStoryKeys.has(storyKey)) {
      this.shownStoryKeys.add(storyKey);
      this.pendingStoryText = tv2(storyKey);
      this.modal = 'story';
    }
    this.renderUi();
  }

  private openModal(kind: ModalKind): void {
    if (kind !== 'none') this.clearInputs();
    if (kind === 'bonfire' && this.modal === 'result') {
      this.bonfireReturnModal = 'result';
    } else if (kind !== 'bonfire') {
      this.bonfireReturnModal = 'none';
    }
    this.modal = kind;
    this.renderUi();
  }

  private buyUpgrade(key: UpgradeKey): void {
    const res = purchaseBonfireUpgrade(this.save.upgrades, this.save.essences, key);
    if (!res.ok) return;
    this.save.upgrades = res.upgrades;
    this.save.essences = res.essences;
    this.hasSave = true;
    persistSaveV2ToStorage(this.save, this.getStorage());

    // Apply upgraded stats to active player cleanly
    this.state.upgrades = { ...res.upgrades };
    const ratio = this.state.player.maxHp > 0 ? this.state.player.hp / this.state.player.maxHp : 1;
    const stats = getFormStats(this.state.player.form, res.upgrades);
    this.state.player.maxHp = stats.maxHp;
    this.state.player.hp = Math.max(1, Math.min(stats.maxHp, Math.round(stats.maxHp * ratio)));
    this.state.player.atk = stats.atk;
    this.state.player.def = stats.def;
    this.state.player.moveSpeed = stats.moveSpeed;
    this.state.player.maxPotions = stats.maxPotions;
    this.state.player.potions = Math.min(stats.maxPotions, this.state.player.potions + (key === 'potionLevel' ? 1 : 0));
    this.renderUi();
  }

  private renderUi(): void {
    clearChildren(this.titleLayer);
    clearChildren(this.modalLayer);

    const isTitle = this.mode === 'title';
    this.hud.root.style.display = isTitle ? 'none' : 'block';
    this.hud.setMobileVisible(!isTitle && this.modal === 'none');

    if (isTitle && this.modal === 'none') {
      this.titleLayer.append(
        buildTitleOverlay({
          hasSave: this.hasSave,
          onNewGame: () => {
            this.save = createDefaultSaveV2();
            this.hasSave = true;
            setV2Locale(this.save.locale);
            this.audio.setEnabled(this.save.soundEnabled);
            this.renderer.setBloomEnabled(this.save.bloomEnabled);
            persistSaveV2ToStorage(this.save, this.getStorage());
            this.shownStoryKeys.clear();
            this.startStage('1-1', true);
          },
          onContinue: () => this.startStage(this.save.lastStageId, false),
          onStageSelect: () => this.openModal('stages'),
          onBonfire: () => this.openModal('bonfire'),
          onSettings: () => this.openModal('settings')
        })
      );
    }

    if (this.modal === 'bonfire') {
      this.modalLayer.append(
        buildBonfireModal(
          this.save,
          (k) => this.buyUpgrade(k),
          () => {
            const ret = this.bonfireReturnModal;
            this.bonfireReturnModal = 'none';
            this.openModal(ret);
          }
        )
      );
    } else if (this.modal === 'stages') {
      this.modalLayer.append(
        buildStageSelectModal(this.save, (id) => this.startStage(id, true), () => this.openModal('none'))
      );
    } else if (this.modal === 'story') {
      this.modalLayer.append(
        buildStoryBannerModal(this.pendingStoryText, () => this.openModal('none'))
      );
    } else if (this.modal === 'settings') {
      this.modalLayer.append(
        buildSettingsModal(this.save, {
          onLocale: (loc: LocaleId) => {
            this.save.locale = loc;
            setV2Locale(loc);
            persistSaveV2ToStorage(this.save, this.getStorage());
            this.renderUi();
          },
          onToggleSound: () => {
            this.save.soundEnabled = !this.save.soundEnabled;
            this.audio.setEnabled(this.save.soundEnabled);
            persistSaveV2ToStorage(this.save, this.getStorage());
            this.renderUi();
          },
          onToggleBloom: () => {
            this.save.bloomEnabled = !this.save.bloomEnabled;
            this.renderer.setBloomEnabled(this.save.bloomEnabled);
            persistSaveV2ToStorage(this.save, this.getStorage());
            this.renderUi();
          },
          onImportSave: (imported) => {
            this.save = imported;
            this.hasSave = true;
            setV2Locale(imported.locale);
            this.audio.setEnabled(imported.soundEnabled);
            this.renderer.setBloomEnabled(imported.bloomEnabled);
            persistSaveV2ToStorage(imported, this.getStorage());
            this.renderUi();
          },
          onReset: () => {
            this.save = createDefaultSaveV2();
            this.hasSave = false;
            setV2Locale(this.save.locale);
            this.audio.setEnabled(this.save.soundEnabled);
            this.renderer.setBloomEnabled(this.save.bloomEnabled);
            persistSaveV2ToStorage(this.save, this.getStorage());
            this.mode = 'title';
            this.modal = 'none';
            this.state = createCombatState('1-1', 'moonlit', this.save.upgrades);
            this.renderUi();
          },
          onClose: () => this.openModal('none')
        })
      );
    } else if (this.modal === 'result') {
      const nextStageId = getNextStageId(this.state.stage.id);
      this.modalLayer.append(
        buildResultModal({
          kind: this.resultKind,
          essencesEarned: this.state.essencesEarned,
          hasNextStage: nextStageId !== null,
          onNext: () => {
            if (nextStageId) this.startStage(nextStageId, true);
          },
          onRetry: () => this.startStage(this.state.stage.id, false),
          onBonfire: () => this.openModal('bonfire'),
          onTitle: () => {
            this.mode = 'title';
            this.modal = 'none';
            this.renderUi();
          }
        })
      );
    }
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer <= 0) this.toastText = null;
    }

    if (this.mode === 'playing' && this.modal === 'none') {
      const mv = this.getMoveVector();
      stepCombat(this.state, { moveX: mv.x, moveZ: mv.z }, dt);
      const events = drainCombatEvents(this.state);
      for (const ev of events) {
        this.audio.handleEvent(ev);
        if (ev.type === 'boss_phase2') this.showToast(tv2('hud.boss_phase2'), 2.6);
        if (ev.type === 'shield_break') this.showToast(tv2('hud.shield_broken'), 1.8);
        if (ev.type === 'wave_clear' && this.state.portalActive) this.showToast(tv2('hud.portal_open'), 2.8);
        if (ev.type === 'stage_clear' && !this.stageCommitted) {
          this.stageCommitted = true;
          this.save = applyStageClearToSave(this.save, this.state.stage.id, this.state.essencesEarned, this.state.kills);
          this.hasSave = true;
          persistSaveV2ToStorage(this.save, this.getStorage());
          this.resultKind = this.state.stage.id === '4-3' ? 'victory' : 'clear';
          this.openModal('result');
        }
        if (ev.type === 'player_defeat') {
          this.resultKind = 'defeat';
          this.openModal('result');
        }
      }
      this.hud.sync(this.state, this.stageCommitted ? this.save.essences - this.state.essencesEarned : this.save.essences, this.toastText);
    } else if (this.mode === 'title') {
      // Gentle living background forest animation
      this.state.time += dt;
      this.state.wispAngle += dt * 1.8;
    }

    this.renderer.render(this.state, dt);
    this.rafId = requestAnimationFrame(this.loop);
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.audio.dispose();
    this.renderer.dispose();
  }
}
