import type { GameSessionController } from '../app/gameSession';
import { formatClockTime, getTimePeriod } from '../domain/worldClock';

export class HudView {
  readonly root: HTMLElement;
  private readonly areaNameEl: HTMLElement;
  private readonly havenBadgeEl: HTMLElement;
  private readonly objectiveEl: HTMLElement;
  private readonly clockEl: HTMLElement;
  private readonly coinsEl: HTMLElement;
  private readonly lootEl: HTMLElement;
  private readonly starterBtn: HTMLButtonElement;
  private readonly sanctuaryBtn: HTMLButtonElement;
  private readonly companionBtn: HTMLButtonElement;
  private readonly saveBtn: HTMLButtonElement;
  private readonly settingsBtn: HTMLButtonElement;
  private readonly toastEl: HTMLElement;
  private readonly session: GameSessionController;
  private toastTimeout: ReturnType<typeof setTimeout> | null = null;

  constructor(container: HTMLElement, session: GameSessionController) {
    this.session = session;
    this.root = document.createElement('header');
    this.root.className = 'hud-overlay is-hidden';
    this.root.dataset.testid = 'hud-overlay';

    this.root.innerHTML = `
      <div class="hud-top-bar">
        <div class="hud-location-pill">
          <div class="hud-location-row">
            <span class="hud-area-name" data-testid="hud-area-name"></span>
            <span class="hud-haven-tag" data-role="haven-tag"></span>
          </div>
          <div class="hud-objective" data-role="objective" data-testid="hud-objective"></div>
        </div>
        <div class="hud-stats-cluster">
          <div class="hud-stat-chip" data-testid="hud-clock"></div>
          <div class="hud-stat-chip" data-testid="hud-coins"></div>
          <div class="hud-stat-chip" data-testid="hud-loot"></div>
          <button type="button" class="hud-settings-btn is-hidden" data-testid="btn-hud-starter"></button>
          <button type="button" class="hud-settings-btn is-hidden" data-testid="btn-hud-sanctuary"></button>
          <button type="button" class="hud-settings-btn" data-testid="btn-hud-companion"></button>
          <button type="button" class="hud-settings-btn" data-testid="btn-hud-save"></button>
          <button type="button" class="hud-settings-btn" data-testid="btn-hud-settings"></button>
        </div>
      </div>
      <div class="hud-toast is-hidden" data-testid="hud-toast"></div>
    `;

    this.areaNameEl = this.root.querySelector('[data-testid="hud-area-name"]')!;
    this.havenBadgeEl = this.root.querySelector('[data-role="haven-tag"]')!;
    this.objectiveEl = this.root.querySelector('[data-role="objective"]')!;
    this.clockEl = this.root.querySelector('[data-testid="hud-clock"]')!;
    this.coinsEl = this.root.querySelector('[data-testid="hud-coins"]')!;
    this.lootEl = this.root.querySelector('[data-testid="hud-loot"]')!;
    this.starterBtn = this.root.querySelector('[data-testid="btn-hud-starter"]')!;
    this.sanctuaryBtn = this.root.querySelector('[data-testid="btn-hud-sanctuary"]')!;
    this.companionBtn = this.root.querySelector('[data-testid="btn-hud-companion"]')!;
    this.saveBtn = this.root.querySelector('[data-testid="btn-hud-save"]')!;
    this.settingsBtn = this.root.querySelector('[data-testid="btn-hud-settings"]')!;
    this.toastEl = this.root.querySelector('[data-testid="hud-toast"]')!;

    this.starterBtn.addEventListener('click', () => {
      this.session.audio.unlock();
      this.session.setStarterModalOpen(true);
    });

    this.sanctuaryBtn.addEventListener('click', () => {
      if (this.session.sim.dialogue.isOpen()) return;
      this.session.audio.unlock();
      if (this.session.sim.map.id === 'sanctuary_garden') {
        this.session.returnFromSanctuary();
      } else {
        this.session.teleportToSanctuary();
      }
    });

    this.companionBtn.addEventListener('click', () => {
      this.session.audio.unlock();
      this.session.setCompanionTab(this.session.getCompanionTab() ? null : 'party');
    });

    this.saveBtn.addEventListener('click', () => {
      this.session.audio.unlock();
      this.session.setSaveModalOpen(true);
    });

    this.settingsBtn.addEventListener('click', () => {
      this.session.audio.unlock();
      this.session.setSettingsOpen(true);
    });

    container.appendChild(this.root);

    this.session.onToast((msg) => this.showToast(msg));
    this.session.onStateChange(() => this.render());
    this.render();
  }

  render(): void {
    const visible = this.session.getScreen() === 'overworld';
    this.root.classList.toggle('is-hidden', !visible);

    const t = this.session.i18n.t.bind(this.session.i18n);
    this.areaNameEl.textContent = this.session.getAreaTitle();
    this.havenBadgeEl.textContent = t('hud.haven_tag');
    this.havenBadgeEl.classList.toggle('is-hidden', !this.session.sim.map.isSafeHaven);
    this.objectiveEl.textContent = this.session.getObjectiveText();

    const showStarterBtn =
      this.session.sim.map.id === 'starter_village' &&
      !this.session.sim.worldFlags.has('flag_chosen_starter');
    this.starterBtn.classList.toggle('is-hidden', !showStarterBtn);
    this.starterBtn.textContent = `✨ ${t('starter.btn_hud')}`;

    const isInSanctuary = this.session.sim.map.id === 'sanctuary_garden';
    const showSanctuaryBtn = Boolean(this.session.sim.map.isSafeHaven) || isInSanctuary;
    this.sanctuaryBtn.classList.toggle('is-hidden', !showSanctuaryBtn);
    this.sanctuaryBtn.disabled = this.session.sim.dialogue.isOpen();
    this.sanctuaryBtn.textContent = isInSanctuary
      ? `↩ ${t('hud.sanctuary_return_btn')}`
      : `🏡 ${t('hud.sanctuary_visit_btn')}`;

    const cs = this.session.caretakerState;
    const period = getTimePeriod(cs.worldTimeMinutes);
    const periodIcon =
      period === 'morning' ? '🌅' : period === 'afternoon' ? '☀' : period === 'dusk' ? '🌇' : '🌙';
    const weatherIcon =
      cs.weatherState === 'light_rain'
        ? '🌧'
        : cs.weatherState === 'breeze'
          ? '🍃'
          : cs.weatherState === 'firefly_mist'
            ? '✨'
            : '';
    this.clockEl.textContent = `${periodIcon} ${formatClockTime(cs.worldTimeMinutes)}${weatherIcon ? ` ${weatherIcon}` : ''}`;

    this.coinsEl.textContent = `🪙 ${this.session.sim.coins} ${t('hud.coins_label')}`;

    const totalItems = Object.values(this.session.sim.inventory).reduce((a, b) => a + b, 0);
    const totalBlocks = this.session.sim.objects.filter((o) => o.config.type === 'mystery_block').length;
    const openedBlocks = this.session.sim.objects.filter(
      (o) => o.config.type === 'mystery_block' && o.opened
    ).length;
    this.lootEl.textContent = `🎁 ${t('hud.bag_summary')}: ${totalItems} (✦ ${openedBlocks}/${totalBlocks})`;
    this.companionBtn.textContent = `🐾 ${t('hud.companion_btn')}`;
    this.saveBtn.textContent = `💾 ${t('hud.save_btn')}`;
    this.settingsBtn.textContent = `⚙ ${t('hud.settings_btn')}`;
  }

  private showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('is-hidden');
    if (this.toastTimeout !== null) {
      clearTimeout(this.toastTimeout);
    }
    this.toastTimeout = setTimeout(() => {
      this.toastEl.classList.add('is-hidden');
    }, 3200);
  }
}
