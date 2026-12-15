import type { GameSessionController } from '../app/gameSession';

export class TitleScreenView {
  readonly root: HTMLElement;
  private readonly badgeEl: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly startBtn: HTMLButtonElement;
  private readonly continueBtn: HTMLButtonElement;
  private readonly importBtn: HTMLButtonElement;
  private readonly settingsBtn: HTMLButtonElement;
  private readonly controlsHintEl: HTMLElement;
  private readonly mobileHintEl: HTMLElement;
  private readonly session: GameSessionController;

  constructor(container: HTMLElement, session: GameSessionController) {
    this.session = session;
    this.root = document.createElement('section');
    this.root.className = 'title-screen';
    this.root.dataset.testid = 'title-screen';

    this.root.innerHTML = `
      <div class="title-card">
        <span class="title-badge" data-role="badge"></span>
        <h1 class="title-logo" data-role="title"></h1>
        <p class="title-subtitle" data-role="subtitle"></p>
        <div class="title-actions">
          <button type="button" class="btn-primary" data-testid="btn-start-journey"></button>
          <button type="button" class="btn-secondary is-hidden" data-testid="btn-title-continue"></button>
          <button type="button" class="btn-secondary" data-testid="btn-title-import"></button>
          <button type="button" class="btn-secondary" data-testid="btn-title-settings"></button>
        </div>
        <p class="title-hint" data-role="controls-hint"></p>
        <p class="title-hint title-hint-sub" data-role="mobile-hint"></p>
      </div>
    `;

    this.badgeEl = this.root.querySelector('[data-role="badge"]')!;
    this.titleEl = this.root.querySelector('[data-role="title"]')!;
    this.subtitleEl = this.root.querySelector('[data-role="subtitle"]')!;
    this.startBtn = this.root.querySelector('[data-testid="btn-start-journey"]')!;
    this.continueBtn = this.root.querySelector('[data-testid="btn-title-continue"]')!;
    this.importBtn = this.root.querySelector('[data-testid="btn-title-import"]')!;
    this.settingsBtn = this.root.querySelector('[data-testid="btn-title-settings"]')!;
    this.controlsHintEl = this.root.querySelector('[data-role="controls-hint"]')!;
    this.mobileHintEl = this.root.querySelector('[data-role="mobile-hint"]')!;

    this.startBtn.addEventListener('click', () => {
      this.session.startNewJourney();
    });

    this.continueBtn.addEventListener('click', () => {
      this.session.continueLatestSave();
    });

    this.importBtn.addEventListener('click', () => {
      this.session.audio.unlock();
      this.session.setSaveModalOpen(true);
    });

    this.settingsBtn.addEventListener('click', () => {
      this.session.audio.unlock();
      this.session.setSettingsOpen(true);
    });

    container.appendChild(this.root);
    this.render();
    this.session.onStateChange(() => this.render());
  }

  render(): void {
    const t = this.session.i18n.t.bind(this.session.i18n);
    const visible = this.session.getScreen() === 'title';
    this.root.classList.toggle('is-hidden', !visible);

    this.badgeEl.textContent = t('title.badge');
    this.titleEl.textContent = t('app.title');
    this.subtitleEl.textContent = t('app.subtitle');
    this.startBtn.textContent = t('title.start_btn');
    this.continueBtn.textContent = t('title.continue_btn');
    this.continueBtn.classList.toggle('is-hidden', !this.session.hasAnySave());
    this.importBtn.textContent = t('title.import_btn');
    this.settingsBtn.textContent = t('title.settings_btn');
    this.controlsHintEl.textContent = t('title.controls_hint');
    this.mobileHintEl.textContent = t('title.mobile_hint');
  }
}
