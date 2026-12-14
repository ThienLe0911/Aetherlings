import type { GameSessionController } from '../domain/gameSession';

export class DialogueBoxView {
  readonly root: HTMLElement;
  private readonly speakerEl: HTMLElement;
  private readonly textEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly session: GameSessionController;

  constructor(container: HTMLElement, session: GameSessionController) {
    this.session = session;
    this.root = document.createElement('div');
    this.root.className = 'dialogue-box is-hidden';
    this.root.dataset.testid = 'dialogue-box';

    this.root.innerHTML = `
      <div class="dialogue-speaker is-hidden" data-testid="dialogue-speaker"></div>
      <p class="dialogue-text" data-testid="dialogue-text"></p>
      <div class="dialogue-hint" data-role="hint"></div>
    `;

    this.speakerEl = this.root.querySelector('[data-testid="dialogue-speaker"]')!;
    this.textEl = this.root.querySelector('[data-testid="dialogue-text"]')!;
    this.hintEl = this.root.querySelector('[data-role="hint"]')!;

    this.root.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.session.sim.dialogue.isOpen()) {
        this.session.sim.dialogue.advanceOrClose();
        this.session.audio.playSfx('sfx_dialogue_blip');
        this.render();
      }
    });

    container.appendChild(this.root);
    this.session.onStateChange(() => this.render());
    this.render();
  }

  render(): void {
    const dlg = this.session.sim.dialogue;
    const isOpen = this.session.getScreen() === 'overworld' && dlg.isOpen();
    this.root.classList.toggle('is-hidden', !isOpen);
    if (!isOpen) return;

    const t = this.session.i18n.t.bind(this.session.i18n);
    const speakerKey = dlg.getSpeakerKey();
    if (speakerKey) {
      this.speakerEl.textContent = t(speakerKey);
      this.speakerEl.classList.remove('is-hidden');
    } else {
      this.speakerEl.textContent = '';
      this.speakerEl.classList.add('is-hidden');
    }

    const lineKey = dlg.getCurrentLineKey();
    this.textEl.textContent = lineKey ? t(lineKey) : '';
    this.hintEl.textContent = dlg.isLastLine()
      ? t('dialogue.close_hint')
      : t('dialogue.next_hint');
  }
}
