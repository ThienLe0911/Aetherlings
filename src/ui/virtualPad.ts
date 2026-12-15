import type { TouchActionButton, UnifiedInputController } from '../engine/input';
import type { I18nService } from '../i18n/i18n';

export class VirtualTouchPad {
  readonly root: HTMLElement;
  private readonly dpadBase: HTMLElement;
  private readonly dpadKnob: HTMLElement;
  private readonly skillBtn: HTMLButtonElement;
  private readonly jumpBtn: HTMLButtonElement;
  private readonly dashBtn: HTMLButtonElement;
  private readonly interactBtn: HTMLButtonElement;
  private readonly input: UnifiedInputController;
  private readonly i18n: I18nService;

  constructor(container: HTMLElement, input: UnifiedInputController, i18n: I18nService) {
    this.input = input;
    this.i18n = i18n;

    this.root = document.createElement('div');
    this.root.className = 'virtual-controls';
    this.root.dataset.testid = 'virtual-controls';

    // Left Virtual D-Pad
    this.dpadBase = document.createElement('div');
    this.dpadBase.className = 'virtual-dpad';
    this.dpadBase.dataset.testid = 'virtual-dpad';
    this.dpadBase.innerHTML = `
      <span class="dpad-arrow dpad-up">▲</span>
      <span class="dpad-arrow dpad-down">▼</span>
      <span class="dpad-arrow dpad-left">◀</span>
      <span class="dpad-arrow dpad-right">▶</span>
    `;
    this.dpadKnob = document.createElement('div');
    this.dpadKnob.className = 'virtual-dpad-knob';
    this.dpadBase.appendChild(this.dpadKnob);

    // Right Action Cluster
    const actionCluster = document.createElement('div');
    actionCluster.className = 'virtual-actions';

    this.skillBtn = this.createActionBtn('skill', 'touch-btn-skill', 'btn-skill');
    this.interactBtn = this.createActionBtn('interact', 'touch-btn-interact', 'btn-interact');
    this.dashBtn = this.createActionBtn('dash', 'touch-btn-dash', 'btn-dash');
    this.jumpBtn = this.createActionBtn('jump', 'touch-btn-jump', 'btn-jump');

    actionCluster.append(this.skillBtn, this.interactBtn, this.dashBtn, this.jumpBtn);
    this.root.append(this.dpadBase, actionCluster);
    container.appendChild(this.root);

    this.bindDpadEvents();
    this.refreshLabels();
    this.updateVisibility();

    window.addEventListener('resize', () => this.updateVisibility());
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') {
          this.root.classList.add('is-touch-active');
        }
      },
      { passive: true }
    );
    this.i18n.subscribe(() => this.refreshLabels());
  }

  setGameplayVisible(visible: boolean): void {
    this.root.classList.toggle('is-hidden', !visible);
    if (!visible) {
      this.input.resetAll();
      this.dpadKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  setInteractHighlight(active: boolean): void {
    this.interactBtn.classList.toggle('is-highlighted', active);
  }

  refreshLabels(): void {
    this.skillBtn.textContent = this.i18n.t('touch.skill');
    this.jumpBtn.textContent = this.i18n.t('touch.jump');
    this.dashBtn.textContent = this.i18n.t('touch.dash');
    this.interactBtn.textContent = this.i18n.t('touch.interact');
  }

  private updateVisibility(): void {
    const isTouchCapable =
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches ||
      window.innerWidth <= 920;
    this.root.classList.toggle('is-touch-active', isTouchCapable);
  }

  private createActionBtn(
    action: TouchActionButton,
    testId: string,
    extraClass: string
  ): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `virtual-action-btn ${extraClass}`;
    btn.dataset.testid = testId;

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events may skip capture
      }
      btn.classList.add('is-pressed');
      this.input.setTouchButtonDown(action, e.pointerId);
    });

    const release = (e: PointerEvent) => {
      e.preventDefault();
      btn.classList.remove('is-pressed');
      this.input.setTouchButtonUp(action, e.pointerId);
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);

    return btn;
  }

  private bindDpadEvents(): void {
    let activePointer: number | null = null;

    const updateFromEvent = (e: PointerEvent) => {
      const rect = this.dpadBase.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const maxR = Math.max(24, rect.width * 0.36);
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      this.input.setTouchDpadVector(e.pointerId, dx, dy, maxR);
      const off = this.input.getTouchDpadOffset();
      this.dpadKnob.style.transform = `translate(${(off.x * maxR * 0.72).toFixed(1)}px, ${(off.y * maxR * 0.72).toFixed(1)}px)`;
    };

    this.dpadBase.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      activePointer = e.pointerId;
      try {
        this.dpadBase.setPointerCapture(e.pointerId);
      } catch {
        // Synthetic events safe fallback
      }
      updateFromEvent(e);
    });

    this.dpadBase.addEventListener('pointermove', (e) => {
      if (activePointer !== e.pointerId) return;
      e.preventDefault();
      updateFromEvent(e);
    });

    const endDrag = (e: PointerEvent) => {
      if (activePointer !== e.pointerId) return;
      e.preventDefault();
      activePointer = null;
      this.input.clearTouchDpad(e.pointerId);
      this.dpadKnob.style.transform = 'translate(0px, 0px)';
    };

    this.dpadBase.addEventListener('pointerup', endDrag);
    this.dpadBase.addEventListener('pointercancel', endDrag);
    this.dpadBase.addEventListener('lostpointercapture', endDrag);
  }
}
