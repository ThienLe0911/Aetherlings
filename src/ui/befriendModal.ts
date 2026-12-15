import type { GameSessionController } from '../app/gameSession';
import {
  BEFRIEND_FOOD_ITEM_IDS,
  getFavoriteFoodForElement,
  getHabitBehaviorKey
} from '../domain/befriendSystem';

export class BefriendModalView {
  private readonly backdrop: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly metaEl: HTMLElement;
  private readonly bondBarEl: HTMLElement;
  private readonly bondFillEl: HTMLElement;
  private readonly noteEl: HTMLElement;
  private readonly feedbackEl: HTMLElement;
  private readonly observeBtn: HTMLButtonElement;
  private readonly foodGrid: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;

  constructor(
    container: HTMLElement,
    private readonly session: GameSessionController
  ) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop is-hidden';

    this.modal = document.createElement('div');
    this.modal.className = 'stardew-panel befriend-modal';
    this.modal.dataset.testid = 'befriend-modal';

    const header = document.createElement('div');
    header.className = 'companion-header';

    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'settings-title';
    this.titleEl.style.margin = '0';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'wood-btn';
    this.closeBtn.dataset.testid = 'btn-befriend-close';
    this.closeBtn.addEventListener('click', () => this.session.closeBefriendModal());

    header.appendChild(this.titleEl);
    header.appendChild(this.closeBtn);

    this.metaEl = document.createElement('p');
    this.metaEl.className = 'companion-meta';

    const bondTrack = document.createElement('div');
    bondTrack.className = 'stat-track befriend-bond-track';
    this.bondFillEl = document.createElement('div');
    this.bondFillEl.className = 'stat-fill exp-fill';
    bondTrack.appendChild(this.bondFillEl);

    this.bondBarEl = document.createElement('div');
    this.bondBarEl.className = 'stat-label';

    this.noteEl = document.createElement('p');
    this.noteEl.className = 'befriend-note';

    this.observeBtn = document.createElement('button');
    this.observeBtn.type = 'button';
    this.observeBtn.className = 'wood-btn wood-btn-primary';
    this.observeBtn.dataset.testid = 'btn-observe-creature';
    this.observeBtn.addEventListener('click', () => {
      this.session.observeActiveBefriendTarget();
    });

    this.feedbackEl = document.createElement('div');
    this.feedbackEl.className = 'save-import-status';

    this.foodGrid = document.createElement('div');
    this.foodGrid.className = 'companion-card-grid';

    this.modal.append(
      header,
      this.metaEl,
      this.bondBarEl,
      bondTrack,
      this.noteEl,
      this.observeBtn,
      this.feedbackEl,
      this.foodGrid
    );
    this.backdrop.appendChild(this.modal);
    container.appendChild(this.backdrop);

    this.session.onStateChange(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    const target = this.session.getBefriendTarget();
    if (!target || this.session.getScreen() !== 'overworld') {
      this.backdrop.classList.add('is-hidden');
      this.feedbackEl.textContent = '';
      return;
    }

    this.backdrop.classList.remove('is-hidden');
    const i18n = this.session.i18n;
    const spec =
      this.session.creatureBundle.creatures.creatures.find((c) => c.id === target.speciesId) ??
      this.session.creatureBundle.creatures.creatures[0];
    const speciesName = i18n.t(spec.nameKey);
    const primaryEl = spec.elements[0] ?? 'grass';
    const bond = this.session.caretakerState.creatureBonds[target.speciesId] ?? 0;
    const isObserved = this.session.caretakerState.observedSpecies.includes(target.speciesId);

    this.titleEl.textContent = i18n.t('befriend.title', { name: speciesName });
    this.closeBtn.textContent = i18n.t('save.close_btn');
    this.metaEl.textContent = `Lv.${target.level} · ${i18n.t(`element.${primaryEl}`)}`;
    this.bondBarEl.textContent = i18n.t('befriend.bond_label', { bond });
    this.bondFillEl.style.width = `${Math.min(100, Math.max(0, bond))}%`;

    this.observeBtn.textContent = isObserved
      ? i18n.t('befriend.observed_badge')
      : i18n.t('befriend.observe_btn');
    this.observeBtn.disabled = isObserved;

    if (isObserved) {
      const favId = getFavoriteFoodForElement(primaryEl);
      const favItem = this.session.bundle.items.items.find((i) => i.id === favId);
      const favName = favItem ? i18n.t(favItem.nameKey) : favId;
      this.noteEl.textContent = `${i18n.t(getHabitBehaviorKey(target.behavior))} · ${i18n.t('befriend.fav_hint', { food: favName })}`;
    } else {
      this.noteEl.textContent = i18n.t('befriend.unobserved_hint');
    }

    const cards: HTMLElement[] = [];
    for (const foodId of BEFRIEND_FOOD_ITEM_IDS) {
      const item = this.session.bundle.items.items.find((i) => i.id === foodId);
      if (!item) continue;
      const owned = this.session.sim.inventory[foodId] ?? 0;

      const card = document.createElement('div');
      card.className = 'companion-card';

      const info = document.createElement('div');
      info.className = 'companion-card-info';
      const title = document.createElement('strong');
      title.textContent = `${i18n.t(item.nameKey)} (×${owned})`;
      const desc = document.createElement('span');
      desc.className = 'companion-meta';
      desc.textContent = i18n.t(item.descKey);
      info.append(title, desc);

      const feedBtn = document.createElement('button');
      feedBtn.type = 'button';
      feedBtn.className = 'wood-btn wood-btn-primary';
      feedBtn.dataset.testid = `btn-feed-${foodId}`;
      feedBtn.textContent = i18n.t('befriend.feed_btn');
      feedBtn.disabled = owned <= 0;
      feedBtn.addEventListener('click', () => {
        const res = this.session.feedActiveBefriendTarget(foodId);
        if (!res.ok && res.errorKey) {
          this.feedbackEl.textContent = i18n.t(res.errorKey);
          this.feedbackEl.className = 'save-import-status is-err';
        } else if (res.ok && !res.befriended) {
          this.feedbackEl.textContent = res.isFavorite
            ? i18n.t('befriend.fed_favorite', { delta: res.bondDelta })
            : i18n.t('befriend.fed_normal', { delta: res.bondDelta });
          this.feedbackEl.className = 'save-import-status is-ok';
        } else if (res.ok && res.befriended) {
          this.feedbackEl.textContent = '';
          this.feedbackEl.className = 'save-import-status';
        }
      });

      card.append(info, feedBtn);
      cards.push(card);
    }
    this.foodGrid.replaceChildren(...cards);
  }
}
