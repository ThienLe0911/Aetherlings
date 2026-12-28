import { AudioV2 } from '../../v2/engine/audioV2';
import {
  V3_FORMS,
  createV3SliceState,
  drainV3Events,
  startV3Attack,
  stepV3Slice,
  switchV3Form,
  triggerV3Dash
} from '../domain/sliceSim';
import type { V3FormId, V3SliceState } from '../domain/sliceTypes';
import { WideForestRenderer } from '../engine/wideForestRenderer';

function mk<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}

export class V3SliceController {
  private uiLayer: HTMLElement;
  private renderer: WideForestRenderer;
  private audio = new AudioV2();
  private state: V3SliceState;

  private keys = new Set<string>();
  private queuedJump = false;
  private queuedAttack = false;
  private queuedSkill1 = false;
  private queuedDash = false;
  private touchMoveX = 0;

  private demoQueue: Array<{ delay: number; action: () => void }> = [];
  private demoTimer = 0;

  private formLabel: HTMLElement;
  private hpFill: HTMLElement;
  private comboLabel: HTMLElement;
  private camBtn: HTMLButtonElement;
  private formButtons = new Map<V3FormId, HTMLButtonElement>();

  private rafId = 0;
  private lastTs = 0;

  constructor(canvas: HTMLCanvasElement, uiLayer: HTMLElement) {
    this.uiLayer = uiLayer;
    this.renderer = new WideForestRenderer(canvas);
    this.state = createV3SliceState('moonlit');

    // Minimal clean glass HUD
    const topBar = mk('div', 'v3-top-bar');

    const heroHud = mk('div', 'v3-glass-pill v3-hero-hud');
    const heroHeader = mk('div', 'v3-hero-header');
    this.formLabel = mk('span', undefined, V3_FORMS.moonlit.name);
    const badge = mk('span', 'v3-badge', 'V3 DEMO');
    heroHeader.append(this.formLabel, badge);

    const hpTrack = mk('div', 'v3-hp-track');
    this.hpFill = mk('div', 'v3-hp-fill');
    this.hpFill.style.width = '100%';
    hpTrack.append(this.hpFill);

    this.comboLabel = mk('div', 'v3-combo', '');
    heroHud.append(heroHeader, hpTrack, this.comboLabel);

    const rightControls = mk('div', 'v3-right-controls');
    this.camBtn = mk('button', 'v3-btn', 'Góc Rộng [V]');
    this.camBtn.dataset.testid = 'v3-btn-cam';
    this.camBtn.addEventListener('click', () => this.toggleCamera());

    const demoBtn = mk('button', 'v3-btn v3-btn-demo', 'Demo Đòn Đánh');
    demoBtn.dataset.testid = 'v3-btn-demo';
    demoBtn.addEventListener('click', () => this.playDemoSequence());

    rightControls.append(this.camBtn, demoBtn);

    (['moonlit', 'fox', 'knight'] as V3FormId[]).forEach((fid) => {
      const f = V3_FORMS[fid];
      const b = mk('button', `v3-btn${fid === 'moonlit' ? ' active' : ''}`, `${f.name} [${f.order}]`);
      b.dataset.form = fid;
      b.dataset.testid = `v3-form-${fid}`;
      b.addEventListener('click', () => this.doSwitchForm(fid));
      rightControls.append(b);
      this.formButtons.set(fid, b);
    });

    topBar.append(heroHud, rightControls);

    const legend = mk(
      'div',
      'v3-bottom-legend',
      'A/D Di chuyển • W/Space Nhảy (x2) • J / Click Trái Combo 3 đòn • E Tuyệt Chiêu • Shift Lướt • 1/2/3 Đổi Dạng • V Góc Cam'
    );
    const tag = mk('div', 'v3-slice-tag', 'Vertical Slice • Chờ duyệt animation & góc nhìn');

    // Mobile Touch Controls
    const mobilePad = mk('div', 'v3-mobile-pad');
    mobilePad.dataset.testid = 'v3-mobile-pad';
    const leftPad = mk('div', 'v3-pad-left');
    const rightPad = mk('div', 'v3-pad-right');

    const bindHold = (btn: HTMLButtonElement, dir: number) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        this.touchMoveX = dir;
      });
      const release = () => {
        if (this.touchMoveX === dir) this.touchMoveX = 0;
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    };
    const leftBtn = mk('button', 'v3-touch', '◀');
    const rightBtn = mk('button', 'v3-touch', '▶');
    bindHold(leftBtn, -1);
    bindHold(rightBtn, 1);
    leftPad.append(leftBtn, rightBtn);

    const mkAction = (label: string, testId: string, cls: string, fn: () => void) => {
      const b = mk('button', `v3-touch ${cls}`, label);
      b.dataset.testid = testId;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        fn();
      });
      return b;
    };
    rightPad.append(
      mkAction('NHẢY', 'v3-touch-jump', '', () => {
        this.queuedJump = true;
      }),
      mkAction('LƯỚT', 'v3-touch-dash', '', () => {
        this.queuedDash = true;
      }),
      mkAction('CHIÊU', 'v3-touch-skill', '', () => {
        this.queuedSkill1 = true;
      }),
      mkAction('ĐÁNH', 'v3-touch-attack', 'primary', () => {
        this.queuedAttack = true;
      })
    );
    mobilePad.append(leftPad, rightPad);

    while (this.uiLayer.firstChild) this.uiLayer.removeChild(this.uiLayer.firstChild);
    this.uiLayer.append(topBar, legend, tag, mobilePad);

    // Events
    canvas.addEventListener('pointerdown', this.handleCanvasClick);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    this.handleResize();
    this.exposeDebugHook();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private exposeDebugHook(): void {
    (window as unknown as Record<string, unknown>).__AETHERLINGS_V3_DEBUG__ = {
      getState: () => ({
        x: this.state.hero.x,
        y: this.state.hero.y,
        form: this.state.hero.form,
        action: this.state.hero.action,
        attackPhase: this.state.hero.attackPhase,
        attackProgress: this.state.hero.attackProgress,
        comboCount: this.state.comboCount,
        wideMode: this.renderer.isWideMode()
      }),
      switchForm: (f: V3FormId) => {
        this.state.hero.formSwitchCooldown = 0;
        return this.doSwitchForm(f);
      },
      setCameraWide: (wide: boolean) => {
        this.renderer.setWideMode(wide);
        this.camBtn.textContent = wide ? 'Góc Rộng [V]' : 'Cận Cảnh [V]';
      },
      positionNearEnemy: (offset = -2.3) => {
        const foe = this.state.enemies[0];
        if (foe) {
          this.state.hero.x = foe.x + offset;
          this.state.hero.y = 0;
          this.state.hero.facing = 1;
          this.state.hero.grounded = true;
          this.state.hero.skill1Cooldown = 0;
        }
      },
      triggerAttack: (kind: 'combo' | 'skill1' = 'combo') => {
        this.state.hero.skill1Cooldown = 0;
        return startV3Attack(this.state, kind);
      },
      stepFrames: (count: number, dt = 0.016) => {
        for (let i = 0; i < count; i += 1) {
          stepV3Slice(this.state, { moveX: 0 }, dt);
          this.renderer.render(this.state, dt);
        }
      }
    };
  }

  private toggleCamera(): void {
    const next = !this.renderer.isWideMode();
    this.renderer.setWideMode(next);
    this.camBtn.textContent = next ? 'Góc Rộng [V]' : 'Cận Cảnh [V]';
  }

  private doSwitchForm(form: V3FormId): boolean {
    this.audio.unlock();
    const ok = switchV3Form(this.state, form);
    if (ok) {
      this.syncFormButtons();
    }
    return ok;
  }

  private syncFormButtons(): void {
    const cur = this.state.hero.form;
    this.formLabel.textContent = V3_FORMS[cur].name;
    for (const [fid, btn] of this.formButtons.entries()) {
      btn.classList.toggle('active', fid === cur);
    }
  }

  private playDemoSequence(): void {
    this.audio.unlock();
    const foe = this.state.enemies[0];
    if (foe && foe.alive) {
      this.state.hero.x = foe.x - 2.4;
      this.state.hero.facing = 1;
    }
    this.state.hero.skill1Cooldown = 0;
    this.demoTimer = 0;
    this.demoQueue = [
      { delay: 0.0, action: () => startV3Attack(this.state, 'combo') },
      { delay: 0.28, action: () => startV3Attack(this.state, 'combo') },
      { delay: 0.56, action: () => startV3Attack(this.state, 'combo') },
      { delay: 0.96, action: () => startV3Attack(this.state, 'skill1') }
    ];
  }

  private handleCanvasClick = (e: PointerEvent): void => {
    if (e.button === 0 && e.pointerType === 'mouse') {
      this.audio.unlock();
      this.queuedAttack = true;
    }
  };

  private handleResize = (): void => {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.touchMoveX = 0;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const k = e.key.toLowerCase();
    const fresh = !this.keys.has(k);
    this.keys.add(k);
    if (!fresh) return;

    if (k === ' ' || k === 'w' || k === 'arrowup') {
      e.preventDefault();
      this.queuedJump = true;
    } else if (k === 'j') {
      this.queuedAttack = true;
    } else if (k === 'e' || k === 'u') {
      this.queuedSkill1 = true;
    } else if (k === 'shift' || k === 'k') {
      e.preventDefault();
      this.queuedDash = true;
    } else if (k === '1') {
      this.doSwitchForm('moonlit');
    } else if (k === '2') {
      this.doSwitchForm('fox');
    } else if (k === '3') {
      this.doSwitchForm('knight');
    } else if (k === 'q') {
      const order: V3FormId[] = ['moonlit', 'fox', 'knight'];
      const next = order[(order.indexOf(this.state.hero.form) + 1) % 3];
      this.doSwitchForm(next);
    } else if (k === 'v') {
      this.toggleCamera();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private getMoveX(): number {
    let x = this.touchMoveX;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    return Math.max(-1, Math.min(1, x));
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    if (this.demoQueue.length > 0) {
      this.demoTimer += dt;
      while (this.demoQueue.length > 0 && this.demoTimer >= this.demoQueue[0].delay) {
        const item = this.demoQueue.shift()!;
        item.action();
      }
    }

    const input = {
      moveX: this.getMoveX(),
      jumpPressed: this.queuedJump,
      attackPressed: this.queuedAttack,
      skill1Pressed: this.queuedSkill1,
      dashPressed: this.queuedDash
    };
    this.queuedJump = false;
    this.queuedAttack = false;
    this.queuedSkill1 = false;
    this.queuedDash = false;

    if (input.dashPressed) {
      triggerV3Dash(this.state, input.moveX);
    }
    stepV3Slice(this.state, { ...input, dashPressed: false }, dt);

    // Map V3 events to soft WebAudio cues
    const evs = drainV3Events(this.state);
    for (const ev of evs) {
      if (ev.type === 'attack_swing') {
        this.audio.handleEvent({ type: 'slash', form: ev.form, comboStep: ev.action === 'attack3' ? 3 : ev.action === 'attack2' ? 2 : 1 });
      } else if (ev.type === 'hit') {
        this.audio.handleEvent({ type: 'enemy_hit', enemyId: ev.enemyId, amount: ev.amount, crit: ev.crit, shieldHit: false, x: ev.x, z: ev.y });
      } else if (ev.type === 'dash') {
        this.audio.handleEvent({ type: 'dash', form: ev.form });
      } else if (ev.type === 'form_switch') {
        this.audio.handleEvent({ type: 'form_switch', form: ev.form });
      }
    }

    // Update compact HUD
    const h = this.state.hero;
    this.hpFill.style.width = `${Math.max(0, (h.hp / h.maxHp) * 100)}%`;
    this.comboLabel.textContent = this.state.comboCount > 1 ? `COMBO ×${this.state.comboCount}` : '';
    this.syncFormButtons();

    this.renderer.render(this.state, dt);
    this.rafId = requestAnimationFrame(this.loop);
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.audio.dispose();
    this.renderer.dispose();
  }
}
