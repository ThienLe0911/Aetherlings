import type { GameSessionController } from '../app/gameSession';

export class SettingsModalView {
  readonly root: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly langLabelEl: HTMLElement;
  private readonly btnVi: HTMLButtonElement;
  private readonly btnEn: HTMLButtonElement;
  private readonly bgmLabelEl: HTMLElement;
  private readonly bgmSlider: HTMLInputElement;
  private readonly sfxLabelEl: HTMLElement;
  private readonly sfxSlider: HTMLInputElement;
  private readonly timingLabelEl: HTMLElement;
  private readonly btnTimingStd: HTMLButtonElement;
  private readonly btnTimingRelax: HTMLButtonElement;
  private readonly btnTimingChill: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly session: GameSessionController;

  constructor(container: HTMLElement, session: GameSessionController) {
    this.session = session;
    this.root = document.createElement('div');
    this.root.className = 'settings-backdrop is-hidden';
    this.root.dataset.testid = 'settings-modal';

    this.root.innerHTML = `
      <div class="settings-panel" role="dialog" aria-modal="true">
        <h2 class="settings-title" data-role="title"></h2>

        <div class="settings-group">
          <label class="settings-label" data-role="lang-label"></label>
          <div class="settings-segmented">
            <button type="button" class="seg-btn" data-testid="btn-lang-vi"></button>
            <button type="button" class="seg-btn" data-testid="btn-lang-en"></button>
          </div>
        </div>

        <div class="settings-group">
          <label class="settings-label" data-role="bgm-label"></label>
          <input type="range" min="0" max="100" step="5" class="settings-slider" data-testid="slider-bgm" />
        </div>

        <div class="settings-group">
          <label class="settings-label" data-role="sfx-label"></label>
          <input type="range" min="0" max="100" step="5" class="settings-slider" data-testid="slider-sfx" />
        </div>

        <div class="settings-group">
          <label class="settings-label" data-role="timing-label"></label>
          <div class="settings-segmented">
            <button type="button" class="seg-btn" data-testid="btn-timing-standard"></button>
            <button type="button" class="seg-btn" data-testid="btn-timing-relaxed"></button>
            <button type="button" class="seg-btn" data-testid="btn-timing-chill"></button>
          </div>
        </div>

        <div class="settings-footer">
          <button type="button" class="btn-primary" data-testid="btn-close-settings"></button>
        </div>
      </div>
    `;

    this.titleEl = this.root.querySelector('[data-role="title"]')!;
    this.langLabelEl = this.root.querySelector('[data-role="lang-label"]')!;
    this.btnVi = this.root.querySelector('[data-testid="btn-lang-vi"]')!;
    this.btnEn = this.root.querySelector('[data-testid="btn-lang-en"]')!;
    this.bgmLabelEl = this.root.querySelector('[data-role="bgm-label"]')!;
    this.bgmSlider = this.root.querySelector('[data-testid="slider-bgm"]')!;
    this.sfxLabelEl = this.root.querySelector('[data-role="sfx-label"]')!;
    this.sfxSlider = this.root.querySelector('[data-testid="slider-sfx"]')!;
    this.timingLabelEl = this.root.querySelector('[data-role="timing-label"]')!;
    this.btnTimingStd = this.root.querySelector('[data-testid="btn-timing-standard"]')!;
    this.btnTimingRelax = this.root.querySelector('[data-testid="btn-timing-relaxed"]')!;
    this.btnTimingChill = this.root.querySelector('[data-testid="btn-timing-chill"]')!;
    this.closeBtn = this.root.querySelector('[data-testid="btn-close-settings"]')!;

    this.btnVi.addEventListener('click', () => this.session.setLocale('vi'));
    this.btnEn.addEventListener('click', () => this.session.setLocale('en'));

    this.bgmSlider.addEventListener('input', () => {
      this.session.setBgmVolume(Number(this.bgmSlider.value) / 100);
    });
    this.sfxSlider.addEventListener('input', () => {
      this.session.setSfxVolume(Number(this.sfxSlider.value) / 100);
    });

    this.btnTimingStd.addEventListener('click', () => this.session.setTimingMode('standard'));
    this.btnTimingRelax.addEventListener('click', () => this.session.setTimingMode('relaxed'));
    this.btnTimingChill.addEventListener('click', () => this.session.setTimingMode('chill'));

    this.closeBtn.addEventListener('click', () => this.session.setSettingsOpen(false));

    container.appendChild(this.root);
    this.session.onStateChange(() => this.render());
    this.render();
  }

  render(): void {
    const open = this.session.isSettingsOpen();
    this.root.classList.toggle('is-hidden', !open);
    if (!open) return;

    const t = this.session.i18n.t.bind(this.session.i18n);
    const s = this.session.settings;

    this.titleEl.textContent = t('settings.title');
    this.langLabelEl.textContent = t('settings.language');
    this.btnVi.textContent = t('settings.lang_vi');
    this.btnEn.textContent = t('settings.lang_en');
    this.btnVi.classList.toggle('is-active', s.locale === 'vi');
    this.btnEn.classList.toggle('is-active', s.locale === 'en');

    this.bgmLabelEl.textContent = `${t('settings.bgm_volume')}: ${Math.round(s.bgmVolume * 100)}%`;
    this.bgmSlider.value = String(Math.round(s.bgmVolume * 100));

    this.sfxLabelEl.textContent = `${t('settings.sfx_volume')}: ${Math.round(s.sfxVolume * 100)}%`;
    this.sfxSlider.value = String(Math.round(s.sfxVolume * 100));

    this.timingLabelEl.textContent = t('settings.timing_mode');
    this.btnTimingStd.textContent = t('settings.timing_standard');
    this.btnTimingRelax.textContent = t('settings.timing_relaxed');
    this.btnTimingChill.textContent = t('settings.timing_chill');
    this.btnTimingStd.classList.toggle('is-active', s.timingMode === 'standard');
    this.btnTimingRelax.classList.toggle('is-active', s.timingMode === 'relaxed');
    this.btnTimingChill.classList.toggle('is-active', s.timingMode === 'chill');

    this.closeBtn.textContent = t('settings.close_btn');
  }
}
