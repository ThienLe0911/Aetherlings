import type { GameSessionController } from '../app/gameSession';
import { canCookRecipe, listCampfireRecipes } from '../domain/cookingSystem';

export class CookingModalView {
  private readonly backdrop: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly buffEl: HTMLElement;
  private readonly feedbackEl: HTMLElement;
  private readonly recipeGrid: HTMLElement;

  constructor(
    container: HTMLElement,
    private readonly session: GameSessionController
  ) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop is-hidden';

    this.modal = document.createElement('div');
    this.modal.className = 'stardew-panel cooking-modal';
    this.modal.dataset.testid = 'cooking-modal';

    const header = document.createElement('div');
    header.className = 'companion-header';

    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'settings-title';
    this.titleEl.style.margin = '0';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'wood-btn';
    this.closeBtn.dataset.testid = 'btn-cooking-close';
    this.closeBtn.addEventListener('click', () => this.session.setCookingModalOpen(false));

    header.append(this.titleEl, this.closeBtn);

    this.buffEl = document.createElement('p');
    this.buffEl.className = 'companion-meta';

    this.feedbackEl = document.createElement('div');
    this.feedbackEl.className = 'save-import-status';

    this.recipeGrid = document.createElement('div');
    this.recipeGrid.className = 'companion-card-grid';

    this.modal.append(header, this.buffEl, this.feedbackEl, this.recipeGrid);
    this.backdrop.appendChild(this.modal);
    container.appendChild(this.backdrop);

    this.session.onStateChange(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    if (!this.session.isCookingModalOpen() || this.session.getScreen() !== 'overworld') {
      this.backdrop.classList.add('is-hidden');
      this.feedbackEl.textContent = '';
      return;
    }

    this.backdrop.classList.remove('is-hidden');
    const i18n = this.session.i18n;
    this.titleEl.textContent = i18n.t('cooking.title');
    this.closeBtn.textContent = i18n.t('save.close_btn');

    const activeBuff = this.session.caretakerState.activeMealBuff;
    this.buffEl.textContent =
      activeBuff && activeBuff.remainingStepsOrBattles > 0
        ? i18n.t('cooking.active_buff', {
            buff: i18n.t(`cooking.buff_${activeBuff.buffType}`),
            charges: activeBuff.remainingStepsOrBattles
          })
        : i18n.t('cooking.no_buff');

    const cards: HTMLElement[] = [];
    for (const recipe of listCampfireRecipes()) {
      const card = document.createElement('div');
      card.className = 'companion-card';

      const info = document.createElement('div');
      info.className = 'companion-card-info';
      const title = document.createElement('strong');
      title.textContent = i18n.t(recipe.nameKey);

      const desc = document.createElement('span');
      desc.className = 'companion-meta';
      desc.textContent = i18n.t(recipe.descKey);

      const ingText = recipe.ingredients
        .map((ing) => {
          const item = this.session.bundle.items.items.find((it) => it.id === ing.itemId);
          const itemName = item ? i18n.t(item.nameKey) : ing.itemId;
          const owned = this.session.sim.inventory[ing.itemId] ?? 0;
          return `${itemName} (${owned}/${ing.quantity})`;
        })
        .join(' · ');

      const ingEl = document.createElement('span');
      ingEl.className = 'companion-meta';
      ingEl.textContent = ingText;

      info.append(title, desc, ingEl);

      const cookBtn = document.createElement('button');
      cookBtn.type = 'button';
      cookBtn.className = 'wood-btn wood-btn-primary';
      cookBtn.dataset.testid = `btn-cook-${recipe.id}`;
      cookBtn.textContent = i18n.t('cooking.cook_btn');
      cookBtn.disabled = !canCookRecipe(recipe, this.session.sim.inventory);
      cookBtn.addEventListener('click', () => {
        const res = this.session.cookCampfireRecipe(recipe.id);
        if (!res.ok && res.errorKey) {
          this.feedbackEl.textContent = i18n.t(res.errorKey);
          this.feedbackEl.className = 'save-import-status is-err';
        } else if (res.ok && res.recipe) {
          this.feedbackEl.textContent = i18n.t('cooking.cooked_toast', {
            name: i18n.t(res.recipe.nameKey)
          });
          this.feedbackEl.className = 'save-import-status is-ok';
        }
      });

      card.append(info, cookBtn);
      cards.push(card);
    }
    this.recipeGrid.replaceChildren(...cards);
  }
}
