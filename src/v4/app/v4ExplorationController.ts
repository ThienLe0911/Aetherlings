import { ForestAudioEngine } from '../engine/forestAudio';
import {
  V4_FORMS,
  V4_ZONE_NAMES,
  createV4ExplorationState,
  drainV4Events,
  getCollectedSealCount,
  startV4Attack,
  stepV4Exploration,
  switchV4Form,
  triggerV4Dash
} from '../domain/explorationSim';
import type { V4ExplorationState, V4FormId } from '../domain/explorationTypes';
import { OriWorldRenderer } from '../engine/oriWorldRenderer';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}

export class V4ExplorationController {
  private uiLayer: HTMLElement;
  private renderer: OriWorldRenderer;
  private audio = new ForestAudioEngine();
  private state: V4ExplorationState;

  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchDown = false;
  private qJump = false;
  private qAtk = false;
  private qSkill = false;
  private qDash = false;

  private formLabel: HTMLElement;
  private zoneLabel: HTMLElement;
  private hpFill: HTMLElement;
  private sealDots: HTMLElement[] = [];
  private sealText: HTMLElement;
  private whisperBox: HTMLElement;
  private whisperTitle: HTMLElement;
  private whisperBody: HTMLElement;
  private camBtn: HTMLButtonElement;
  private audioBtn: HTMLButtonElement;
  private formBtns = new Map<V4FormId, HTMLButtonElement>();

  private rafId = 0;
  private lastTs = 0;
  private loopPaused = false;

  constructor(canvas: HTMLCanvasElement, uiLayer: HTMLElement) {
    this.uiLayer = uiLayer;
    this.state = createV4ExplorationState('moonlit');
    this.renderer = new OriWorldRenderer(canvas, this.state);

    const top = el('div', 'v4-top');
    const status = el('div', 'v4-pill v4-status');
    const row = el('div', 'v4-status-row');
    this.formLabel = el('span', undefined, V4_FORMS.moonlit.name);
    this.zoneLabel = el('span', 'v4-zone', V4_ZONE_NAMES.moonlit_brook);
    row.append(this.formLabel, this.zoneLabel);

    const hpTrack = el('div', 'v4-hp-track');
    this.hpFill = el('div', 'v4-hp-fill');
    this.hpFill.style.width = '100%';
    hpTrack.append(this.hpFill);

    const sealRow = el('div', 'v4-seals');
    sealRow.dataset.testid = 'v4-seals-hud';
    for (let i = 0; i < 3; i += 1) {
      const dot = el('span', 'v4-seal-dot');
      this.sealDots.push(dot);
      sealRow.append(dot);
    }
    this.sealText = el('span', undefined, '0/3 Ấn Linh Hồn');
    sealRow.append(this.sealText);
    status.append(row, hpTrack, sealRow);

    const controls = el('div', 'v4-controls');
    this.camBtn = el('button', 'v4-btn', 'Vừa [V]');
    this.camBtn.dataset.testid = 'v4-btn-cam';
    this.camBtn.addEventListener('click', () => this.toggleCam());

    this.audioBtn = el('button', 'v4-btn', this.audio.isMuted() ? 'Im [M]' : 'Nhạc [M]');
    this.audioBtn.dataset.testid = 'v4-btn-audio';
    this.audioBtn.addEventListener('click', () => this.toggleAudio());

    const resetBtn = el('button', 'v4-btn', 'Chơi Lại');
    resetBtn.addEventListener('click', () => {
      this.state = createV4ExplorationState(this.state.hero.form);
      this.syncHud();
    });
    controls.append(this.camBtn, this.audioBtn, resetBtn);

    (['moonlit', 'fox', 'knight'] as V4FormId[]).forEach((fid) => {
      const b = el('button', `v4-btn${fid === 'moonlit' ? ' active' : ''}`, `${V4_FORMS[fid].name} [${V4_FORMS[fid].order}]`);
      b.dataset.form = fid;
      b.dataset.testid = `v4-form-${fid}`;
      b.addEventListener('click', () => this.doSwitch(fid));
      controls.append(b);
      this.formBtns.set(fid, b);
    });
    top.append(status, controls);

    this.whisperBox = el('div', 'v4-whisper visible');
    this.whisperBox.dataset.testid = 'v4-whisper';
    this.whisperTitle = el('div', 'v4-whisper-title', this.state.whisperTitle ?? '');
    this.whisperBody = el('div', 'v4-whisper-text', this.state.whisperText ?? '');
    this.whisperBox.append(this.whisperTitle, this.whisperBody);

    const legend = el(
      'div',
      'v4-legend',
      'A/D Đi • S/↓ Cúi/Rơi hầm • W/Space Nhảy kép/Bám cây • J/Click Đánh • E Chiêu • Shift Lướt • 1/2/3 Dạng • V Cam • M Nhạc'
    );

    // Mobile controls
    const mob = el('div', 'v4-mobile');
    mob.dataset.testid = 'v4-mobile';
    const pl = el('div', 'v4-pad-l');
    const pr = el('div', 'v4-pad-r');

    const bindMove = (b: HTMLButtonElement, d: number) => {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        this.touchMoveX = d;
      });
      const rel = () => {
        if (this.touchMoveX === d) this.touchMoveX = 0;
      };
      b.addEventListener('pointerup', rel);
      b.addEventListener('pointercancel', rel);
      b.addEventListener('pointerleave', rel);
    };
    const lb = el('button', 'v4-touch', '◀');
    const rb = el('button', 'v4-touch', '▶');
    const db = el('button', 'v4-touch', '▼');
    db.dataset.testid = 'v4-touch-down';
    db.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      this.touchDown = true;
    });
    const relDown = () => (this.touchDown = false);
    db.addEventListener('pointerup', relDown);
    db.addEventListener('pointercancel', relDown);
    db.addEventListener('pointerleave', relDown);
    bindMove(lb, -1);
    bindMove(rb, 1);
    pl.append(lb, db, rb);

    const mkAct = (txt: string, id: string, cls: string, fn: () => void) => {
      const b = el('button', `v4-touch ${cls}`, txt);
      b.dataset.testid = id;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.unlock();
        fn();
      });
      return b;
    };
    pr.append(
      mkAct('NHẢY', 'v4-touch-jump', '', () => (this.qJump = true)),
      mkAct('LƯỚT', 'v4-touch-dash', '', () => (this.qDash = true)),
      mkAct('CHIÊU', 'v4-touch-skill', '', () => (this.qSkill = true)),
      mkAct('ĐÁNH', 'v4-touch-attack', 'primary', () => (this.qAtk = true))
    );
    mob.append(pl, pr);

    while (this.uiLayer.firstChild) this.uiLayer.removeChild(this.uiLayer.firstChild);
    this.uiLayer.append(top, this.whisperBox, legend, mob);

    canvas.addEventListener('pointerdown', this.handleCanvasPointer);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    this.handleResize();
    this.exposeDebug();
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private exposeDebug(): void {
    (window as unknown as Record<string, unknown>).__AETHERLINGS_V4_DEBUG__ = {
      getState: () => ({
        x: this.state.hero.x,
        y: this.state.hero.y,
        form: this.state.hero.form,
        zone: this.state.zone,
        action: this.state.hero.action,
        attackPhase: this.state.hero.attackPhase,
        seals: getCollectedSealCount(this.state),
        gateState: this.state.gateState,
        brambleBroken: this.state.brambleWall.broken,
        mysteryRevealed: this.state.mysteryRevealed,
        modelsReady: this.renderer.areModelsReady()
      }),
      teleport: (x: number, y = 0, facing: 1 | -1 = 1) => {
        this.state.hero.x = x;
        this.state.hero.y = y;
        this.state.hero.vx = 0;
        this.state.hero.vy = 0;
        this.state.hero.grounded = y === 0;
        this.state.hero.facing = facing;
      },
      switchForm: (f: V4FormId) => {
        this.state.hero.formSwitchCooldown = 0;
        return this.doSwitch(f);
      },
      setCameraWide: (wide: boolean) => {
        this.renderer.setWideMode(wide);
        this.syncCamLabel();
      },
      setZoomLevel: (level: 0 | 1 | 2) => {
        this.renderer.setZoomLevel(level);
        this.syncCamLabel();
      },
      getZoomLevel: () => this.renderer.getZoomLevel(),
      collectAllSeals: () => {
        this.state.seals.forEach((s) => (s.collected = true));
      },
      triggerAction: (kind: 'jump' | 'attack' | 'skill1' | 'dash') => {
        if (kind === 'jump') this.qJump = true;
        else if (kind === 'dash') triggerV4Dash(this.state, 1);
        else startV4Attack(this.state, kind === 'attack' ? 'combo' : 'skill1');
      },
      setPaused: (paused: boolean) => {
        this.loopPaused = paused;
      },
      step: (frames: number, moveX = 0, dt = 0.016, downPressed = false) => {
        for (let i = 0; i < frames; i += 1) {
          stepV4Exploration(this.state, { moveX, downPressed }, dt);
          this.renderer.render(this.state, dt, i === frames - 1);
        }
        this.syncHud();
      }
    };
  }

  private syncCamLabel(): void {
    const lvl = this.renderer.getZoomLevel();
    this.camBtn.textContent = lvl === 0 ? 'Vừa [V]' : lvl === 1 ? 'Toàn Cảnh [V]' : 'Cận Cảnh [V]';
  }

  private toggleCam(): void {
    this.renderer.cycleZoom();
    this.syncCamLabel();
  }

  private toggleAudio(): void {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.audioBtn.textContent = muted ? 'Im [M]' : 'Nhạc [M]';
  }

  private doSwitch(f: V4FormId): boolean {
    this.audio.unlock();
    const ok = switchV4Form(this.state, f);
    if (ok) this.syncHud();
    return ok;
  }

  private syncHud(): void {
    const h = this.state.hero;
    this.formLabel.textContent = V4_FORMS[h.form].name;
    this.zoneLabel.textContent = V4_ZONE_NAMES[this.state.zone];
    this.hpFill.style.width = `${Math.max(0, (h.hp / h.maxHp) * 100)}%`;

    const c = getCollectedSealCount(this.state);
    this.sealDots.forEach((d, idx) => d.classList.toggle('lit', idx < c));
    this.sealText.textContent = `${c}/3 Ấn Linh Hồn`;

    for (const [fid, btn] of this.formBtns.entries()) {
      btn.classList.toggle('active', h.form === fid);
    }

    if (this.state.whisperText) {
      this.whisperBox.classList.add('visible');
      this.whisperTitle.textContent = this.state.whisperTitle ?? '';
      this.whisperBody.textContent = this.state.whisperText;
    } else {
      this.whisperBox.classList.remove('visible');
    }
  }

  private handleCanvasPointer = (e: PointerEvent): void => {
    if (e.button === 0 && e.pointerType === 'mouse') {
      this.audio.unlock();
      this.qAtk = true;
    }
  };

  private handleResize = (): void => {
    this.renderer.resize(window.innerWidth, window.innerHeight);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.touchMoveX = 0;
    this.touchDown = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const k = e.key.toLowerCase();
    const fresh = !this.keys.has(k);
    this.keys.add(k);
    if (!fresh) return;

    if (k === ' ' || k === 'w' || k === 'arrowup') {
      e.preventDefault();
      this.qJump = true;
    } else if (k === 'j') {
      this.qAtk = true;
    } else if (k === 'e' || k === 'u') {
      this.qSkill = true;
    } else if (k === 'shift' || k === 'k') {
      e.preventDefault();
      this.qDash = true;
    } else if (k === '1') this.doSwitch('moonlit');
    else if (k === '2') this.doSwitch('fox');
    else if (k === '3') this.doSwitch('knight');
    else if (k === 'q') {
      const ord: V4FormId[] = ['moonlit', 'fox', 'knight'];
      this.doSwitch(ord[(ord.indexOf(this.state.hero.form) + 1) % 3]);
    } else if (k === 'v') {
      this.toggleCam();
    } else if (k === 'm') {
      this.toggleAudio();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.key.toLowerCase());
  };

  private loop = (ts: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    if (this.loopPaused) {
      this.rafId = requestAnimationFrame(this.loop);
      return;
    }

    let mx = this.touchMoveX;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;
    const downHeld = this.touchDown || this.keys.has('s') || this.keys.has('arrowdown');

    stepV4Exploration(
      this.state,
      {
        moveX: Math.max(-1, Math.min(1, mx)),
        jumpPressed: this.qJump,
        downPressed: downHeld,
        attackPressed: this.qAtk,
        skill1Pressed: this.qSkill,
        dashPressed: this.qDash
      },
      dt
    );
    this.qJump = false;
    this.qAtk = false;
    this.qSkill = false;
    this.qDash = false;

    for (const ev of drainV4Events(this.state)) {
      if (ev.type === 'attack_swing') this.audio.playEvent({ type: 'attack_swing', form: ev.form });
      else if (ev.type === 'hit') this.audio.playEvent({ type: 'hit', crit: ev.crit });
      else if (ev.type === 'dash') this.audio.playEvent({ type: 'dash', form: ev.form });
      else if (ev.type === 'form_switch') this.audio.playEvent({ type: 'form_switch', form: ev.form });
      else if (ev.type === 'seal_collect') this.audio.playEvent({ type: 'seal_collect' });
      else if (ev.type === 'mystery_revealed') this.audio.playEvent({ type: 'mystery_revealed' });
      else if (ev.type === 'gate_awakening') this.audio.playEvent({ type: 'gate_awakening' });
    }

    this.syncHud();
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
