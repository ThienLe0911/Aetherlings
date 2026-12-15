import type { GameSessionController } from '../app/gameSession';
import { listCropConfigs } from '../domain/sanctuaryGarden';

export class GardenModalView {
  private readonly backdrop: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly caretakersEl: HTMLElement;
  private readonly seedBarEl: HTMLElement;
  private readonly basketRowEl: HTMLElement;
  private readonly basketTextEl: HTMLElement;
  private readonly collectBasketBtn: HTMLButtonElement;
  private readonly plotsGrid: HTMLElement;
  private readonly feedbackEl: HTMLElement;
  private selectedSeedId = 'meadow_berry_seed';

  constructor(
    container: HTMLElement,
    private readonly session: GameSessionController
  ) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop is-hidden';

    this.modal = document.createElement('div');
    this.modal.className = 'stardew-panel garden-modal';
    this.modal.dataset.testid = 'garden-modal';

    const header = document.createElement('div');
    header.className = 'companion-header';

    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'settings-title';
    this.titleEl.style.margin = '0';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'wood-btn';
    this.closeBtn.dataset.testid = 'btn-garden-close';
    this.closeBtn.addEventListener('click', () => this.session.setGardenModalOpen(false));

    header.append(this.titleEl, this.closeBtn);

    this.caretakersEl = document.createElement('p');
    this.caretakersEl.className = 'companion-meta';

    this.basketRowEl = document.createElement('div');
    this.basketRowEl.className = 'garden-basket-row';
    this.basketTextEl = document.createElement('span');
    this.basketTextEl.className = 'companion-meta';
    this.collectBasketBtn = document.createElement('button');
    this.collectBasketBtn.type = 'button';
    this.collectBasketBtn.className = 'wood-btn wood-btn-primary';
    this.collectBasketBtn.dataset.testid = 'btn-collect-basket';
    this.collectBasketBtn.addEventListener('click', () => {
      const collected = this.session.collectGardenBasket();
      const total = Object.values(collected).reduce((a, b) => a + b, 0);
      this.feedbackEl.textContent =
        total > 0
          ? this.session.i18n.t('garden.basket_collected_toast', { count: total })
          : this.session.i18n.t('garden.basket_empty');
      this.feedbackEl.className = `save-import-status ${total > 0 ? 'is-ok' : 'is-err'}`;
    });
    this.basketRowEl.append(this.basketTextEl, this.collectBasketBtn);

    this.seedBarEl = document.createElement('div');
    this.seedBarEl.className = 'garden-seed-bar';

    this.feedbackEl = document.createElement('div');
    this.feedbackEl.className = 'save-import-status';

    this.plotsGrid = document.createElement('div');
    this.plotsGrid.className = 'companion-card-grid';

    this.modal.append(
      header,
      this.caretakersEl,
      this.basketRowEl,
      this.seedBarEl,
      this.feedbackEl,
      this.plotsGrid
    );
    this.backdrop.appendChild(this.modal);
    container.appendChild(this.backdrop);

    this.session.onStateChange(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    if (!this.session.isGardenModalOpen() || this.session.getScreen() !== 'overworld') {
      this.backdrop.classList.add('is-hidden');
      this.feedbackEl.textContent = '';
      return;
    }

    this.backdrop.classList.remove('is-hidden');
    const i18n = this.session.i18n;
    const crops = listCropConfigs();

    // Auto-select first owned seed if current choice has 0 quantity
    if ((this.session.sim.inventory[this.selectedSeedId] ?? 0) <= 0) {
      const ownedSeed = crops.find((c) => (this.session.sim.inventory[c.seedId] ?? 0) > 0);
      if (ownedSeed) {
        this.selectedSeedId = ownedSeed.seedId;
      }
    }

    this.titleEl.textContent = i18n.t('garden.title');
    this.closeBtn.textContent = i18n.t('save.close_btn');

    const boxCount = this.session.roster.box.length;
    this.caretakersEl.textContent = i18n.t('garden.caretakers_summary', { count: boxCount });

    const basketEntries = Object.entries(this.session.caretakerState.harvestBasket).filter(
      ([, q]) => q > 0
    );
    const basketTotal = basketEntries.reduce((s, [, q]) => s + q, 0);
    this.basketTextEl.textContent =
      basketTotal > 0
        ? i18n.t('garden.basket_status', { count: basketTotal })
        : i18n.t('garden.basket_empty');
    this.collectBasketBtn.textContent = i18n.t('garden.collect_basket_btn');
    this.collectBasketBtn.disabled = basketTotal <= 0;

    // Seed selector pills
    const seedButtons: HTMLButtonElement[] = [];
    for (const crop of crops) {
      const qty = this.session.sim.inventory[crop.seedId] ?? 0;
      const item = this.session.bundle.items.items.find((it) => it.id === crop.seedId);
      const label = item ? i18n.t(item.nameKey) : crop.seedId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `wood-btn ${this.selectedSeedId === crop.seedId ? 'wood-btn-primary' : ''}`;
      btn.dataset.testid = `btn-select-seed-${crop.seedId}`;
      btn.textContent = `${label} (×${qty})`;
      btn.addEventListener('click', () => {
        this.selectedSeedId = crop.seedId;
        this.refresh();
      });
      seedButtons.push(btn);
    }
    this.seedBarEl.replaceChildren(...seedButtons);

    // 8 Garden plots
    const plotCards: HTMLElement[] = [];
    for (const plot of this.session.caretakerState.gardenPlots) {
      const card = document.createElement('div');
      card.className = 'companion-card';

      const info = document.createElement('div');
      info.className = 'companion-card-info';
      const title = document.createElement('strong');
      const status = document.createElement('span');
      status.className = 'companion-meta';

      if (!plot.seedId || !plot.cropId) {
        title.textContent = i18n.t('garden.plot_label', { num: plot.plotIndex + 1 });
        status.textContent = i18n.t('garden.plot_empty');
      } else {
        const cropItem = this.session.bundle.items.items.find((it) => it.id === plot.cropId);
        const cropName = cropItem ? i18n.t(cropItem.nameKey) : plot.cropId;
        title.textContent = `#${plot.plotIndex + 1} · ${cropName}`;
        status.textContent = `${Math.floor(plot.growthPct)}% · ${
          plot.watered ? i18n.t('garden.watered_yes') : i18n.t('garden.watered_no')
        }`;
      }
      info.append(title, status);

      const actions = document.createElement('div');
      actions.className = 'companion-actions';

      if (!plot.seedId) {
        const plantBtn = document.createElement('button');
        plantBtn.type = 'button';
        plantBtn.className = 'wood-btn wood-btn-primary';
        plantBtn.dataset.testid = `btn-plant-${plot.plotIndex}`;
        plantBtn.textContent = i18n.t('garden.plant_btn');
        plantBtn.disabled = (this.session.sim.inventory[this.selectedSeedId] ?? 0) <= 0;
        plantBtn.addEventListener('click', () => {
          const res = this.session.plantGardenSeed(plot.plotIndex, this.selectedSeedId);
          if (!res.ok && res.errorKey) {
            this.feedbackEl.textContent = i18n.t(res.errorKey);
            this.feedbackEl.className = 'save-import-status is-err';
          }
        });
        actions.appendChild(plantBtn);
      } else if (plot.growthPct >= 100) {
        const harvestBtn = document.createElement('button');
        harvestBtn.type = 'button';
        harvestBtn.className = 'wood-btn wood-btn-primary';
        harvestBtn.dataset.testid = `btn-harvest-${plot.plotIndex}`;
        harvestBtn.textContent = i18n.t('garden.harvest_btn');
        harvestBtn.addEventListener('click', () => {
          this.session.harvestGardenPlot(plot.plotIndex);
        });
        actions.appendChild(harvestBtn);
      } else {
        const waterBtn = document.createElement('button');
        waterBtn.type = 'button';
        waterBtn.className = 'wood-btn';
        waterBtn.dataset.testid = `btn-water-${plot.plotIndex}`;
        waterBtn.textContent = i18n.t('garden.water_btn');
        waterBtn.disabled = plot.watered;
        waterBtn.addEventListener('click', () => {
          this.session.waterGardenPlot(plot.plotIndex);
        });
        actions.appendChild(waterBtn);
      }

      card.append(info, actions);
      plotCards.push(card);
    }
    this.plotsGrid.replaceChildren(...plotCards);
  }
}
