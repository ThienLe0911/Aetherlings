import type { GameSessionController } from '../app/gameSession';
import {
  SKY_HOTSPRING_SHOP_ITEM_IDS,
  STARTER_VILLAGE_SHOP_ITEM_IDS
} from '../domain/shopSystem';

export class ShopModalView {
  private readonly backdrop: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly balanceEl: HTMLElement;
  private readonly tabBuyBtn: HTMLButtonElement;
  private readonly tabSellBtn: HTMLButtonElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly feedbackEl: HTMLElement;
  private readonly listEl: HTMLElement;
  private activeTab: 'buy' | 'sell' = 'buy';

  constructor(
    container: HTMLElement,
    private readonly session: GameSessionController
  ) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop is-hidden';

    this.modal = document.createElement('div');
    this.modal.className = 'stardew-panel shop-modal';
    this.modal.dataset.testid = 'shop-modal';

    const header = document.createElement('div');
    header.className = 'companion-header';

    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'settings-title';
    this.titleEl.style.margin = '0';

    this.balanceEl = document.createElement('div');
    this.balanceEl.className = 'hud-stat-chip';
    this.balanceEl.dataset.testid = 'shop-coins-balance';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'wood-btn';
    this.closeBtn.dataset.testid = 'btn-close-shop';
    this.closeBtn.addEventListener('click', () => this.session.setShopOpen(false));

    header.appendChild(this.titleEl);
    header.appendChild(this.balanceEl);
    header.appendChild(this.closeBtn);

    const tabs = document.createElement('div');
    tabs.className = 'companion-tabs';
    tabs.style.marginBottom = '10px';

    this.tabBuyBtn = document.createElement('button');
    this.tabBuyBtn.type = 'button';
    this.tabBuyBtn.className = 'wood-btn companion-tab-btn';
    this.tabBuyBtn.dataset.testid = 'shop-tab-buy';
    this.tabBuyBtn.addEventListener('click', () => {
      this.activeTab = 'buy';
      this.feedbackEl.textContent = '';
      this.refresh();
    });

    this.tabSellBtn = document.createElement('button');
    this.tabSellBtn.type = 'button';
    this.tabSellBtn.className = 'wood-btn companion-tab-btn';
    this.tabSellBtn.dataset.testid = 'shop-tab-sell';
    this.tabSellBtn.addEventListener('click', () => {
      this.activeTab = 'sell';
      this.feedbackEl.textContent = '';
      this.refresh();
    });

    tabs.appendChild(this.tabBuyBtn);
    tabs.appendChild(this.tabSellBtn);

    this.feedbackEl = document.createElement('div');
    this.feedbackEl.className = 'save-import-status';
    this.feedbackEl.dataset.testid = 'shop-feedback';

    this.listEl = document.createElement('div');
    this.listEl.className = 'companion-card-grid companion-body';

    this.modal.appendChild(header);
    this.modal.appendChild(tabs);
    this.modal.appendChild(this.feedbackEl);
    this.modal.appendChild(this.listEl);
    this.backdrop.appendChild(this.modal);
    container.appendChild(this.backdrop);

    this.session.onStateChange(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    if (!this.session.isShopOpen() || this.session.getScreen() !== 'overworld') {
      this.backdrop.classList.add('is-hidden');
      this.feedbackEl.textContent = '';
      return;
    }

    this.backdrop.classList.remove('is-hidden');
    const i18n = this.session.i18n;
    this.titleEl.textContent =
      this.session.sim.map.id === 'harbor_town'
        ? i18n.t('shop.title_harbor')
        : this.session.sim.map.id === 'sky_hotspring_haven'
          ? i18n.t('shop.title_hotspring')
          : i18n.t('shop.title');
    this.balanceEl.textContent = i18n.t('shop.coins_balance', { coins: this.session.sim.coins });
    this.tabBuyBtn.textContent = i18n.t('shop.tab_buy');
    this.tabSellBtn.textContent = i18n.t('shop.tab_sell');
    this.closeBtn.textContent = i18n.t('shop.close_btn');
    this.tabBuyBtn.classList.toggle('is-active', this.activeTab === 'buy');
    this.tabSellBtn.classList.toggle('is-active', this.activeTab === 'sell');

    this.listEl.innerHTML = '';
    const inv = this.session.sim.inventory;

    if (this.activeTab === 'buy') {
      const catalogIds =
        this.session.sim.map.id === 'sky_hotspring_haven'
          ? SKY_HOTSPRING_SHOP_ITEM_IDS
          : STARTER_VILLAGE_SHOP_ITEM_IDS;
      for (const itemId of catalogIds) {
        const item = this.session.bundle.items.items.find((i) => i.id === itemId);
        if (!item || item.buyPrice <= 0) continue;

        const owned = inv[item.id] ?? 0;
        const card = document.createElement('div');
        card.className = 'companion-card';

        const info = document.createElement('div');
        info.className = 'companion-card-info';
        const titleEl = document.createElement('strong');
        titleEl.textContent = `${i18n.t(item.nameKey)} (${item.buyPrice} ${i18n.t('hud.coins_label')})`;
        const metaEl = document.createElement('span');
        metaEl.className = 'companion-meta';
        metaEl.textContent = `${i18n.t(item.descKey)} · ×${owned}`;
        info.appendChild(titleEl);
        info.appendChild(metaEl);

        const buyBtn = document.createElement('button');
        buyBtn.type = 'button';
        buyBtn.className = 'wood-btn wood-btn-primary';
        buyBtn.dataset.testid = `shop-buy-${item.id}`;
        buyBtn.textContent = i18n.t('shop.buy_btn');
        buyBtn.addEventListener('click', () => {
          const res = this.session.buyShopItemById(item.id, 1);
          if (!res.ok && res.errorKey) {
            this.feedbackEl.textContent = i18n.t(res.errorKey);
            this.feedbackEl.className = 'save-import-status is-err';
          } else {
            this.feedbackEl.textContent = '';
          }
        });

        card.appendChild(info);
        card.appendChild(buyBtn);
        this.listEl.appendChild(card);
      }
      return;
    }

    for (const item of this.session.bundle.items.items) {
      const qty = inv[item.id] ?? 0;
      if (qty <= 0 || item.category === 'key_item') continue;

      const card = document.createElement('div');
      card.className = 'companion-card';

      const info = document.createElement('div');
      info.className = 'companion-card-info';
      const titleEl = document.createElement('strong');
      titleEl.textContent = `${i18n.t(item.nameKey)} (×${qty})`;
      const metaEl = document.createElement('span');
      metaEl.className = 'companion-meta';
      metaEl.textContent = `+${item.sellPrice} ${i18n.t('hud.coins_label')}`;
      info.appendChild(titleEl);
      info.appendChild(metaEl);

      const sellBtn = document.createElement('button');
      sellBtn.type = 'button';
      sellBtn.className = 'wood-btn';
      sellBtn.dataset.testid = `shop-sell-${item.id}`;
      sellBtn.textContent = i18n.t('shop.sell_btn');
      sellBtn.addEventListener('click', () => {
        const res = this.session.sellShopItemById(item.id, 1);
        if (!res.ok && res.errorKey) {
          this.feedbackEl.textContent = i18n.t(res.errorKey);
          this.feedbackEl.className = 'save-import-status is-err';
        } else {
          this.feedbackEl.textContent = '';
        }
      });

      card.appendChild(info);
      card.appendChild(sellBtn);
      this.listEl.appendChild(card);
    }
  }
}
