import type { GameSessionController } from '../app/gameSession';

const STARTER_IDS = ['pyrokit', 'aquafin', 'verdapaw'] as const;

export class StarterModalView {
  private readonly backdrop: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly cardsEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;

  constructor(
    container: HTMLElement,
    private readonly session: GameSessionController
  ) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'starter-backdrop is-hidden';

    this.modal = document.createElement('div');
    this.modal.className = 'stardew-panel starter-modal';
    this.modal.dataset.testid = 'starter-modal';

    const header = document.createElement('div');
    header.className = 'companion-header';

    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'settings-title';
    this.titleEl.style.margin = '0';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'wood-btn';
    this.closeBtn.dataset.testid = 'btn-close-starter';
    this.closeBtn.addEventListener('click', () => this.session.setStarterModalOpen(false));

    header.appendChild(this.titleEl);
    header.appendChild(this.closeBtn);

    this.subtitleEl = document.createElement('p');
    this.subtitleEl.className = 'battle-prompt-text';

    this.cardsEl = document.createElement('div');
    this.cardsEl.className = 'companion-card-grid';

    this.modal.appendChild(header);
    this.modal.appendChild(this.subtitleEl);
    this.modal.appendChild(this.cardsEl);
    this.backdrop.appendChild(this.modal);
    container.appendChild(this.backdrop);

    this.session.onStateChange(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    if (!this.session.isStarterModalOpen() || this.session.getScreen() !== 'overworld') {
      this.backdrop.classList.add('is-hidden');
      return;
    }

    this.backdrop.classList.remove('is-hidden');
    const i18n = this.session.i18n;
    this.titleEl.textContent = i18n.t('starter.title');
    this.subtitleEl.textContent = i18n.t('starter.subtitle');
    this.closeBtn.textContent = i18n.t('shop.close_btn');
    this.cardsEl.innerHTML = '';

    for (const speciesId of STARTER_IDS) {
      const spec = this.session.creatureBundle.creatures.creatures.find((c) => c.id === speciesId);
      if (!spec) continue;

      const card = document.createElement('div');
      card.className = 'companion-card starter-card';

      const idx = Math.max(0, spec.dexNumber - 1);
      const col = idx % 8;
      const row = Math.floor(idx / 8);

      const sprite = document.createElement('div');
      sprite.className = 'dex-sprite-icon';
      sprite.style.backgroundPosition = `-${col * 128}px -${row * 64}px`;

      const info = document.createElement('div');
      info.className = 'companion-card-info';
      const elBadges = spec.elements
        .map((el) => `<span class="el-pill el-${el}">${i18n.t(`element.${el}`)}</span>`)
        .join('');
      info.innerHTML = `
        <strong>#${String(spec.dexNumber).padStart(3, '0')} ${i18n.t(spec.nameKey)}</strong>
        <div class="battle-elements">${elBadges}</div>
        <span class="companion-meta">${i18n.t(spec.loreKey)}</span>
      `;

      const pickBtn = document.createElement('button');
      pickBtn.type = 'button';
      pickBtn.className = 'wood-btn wood-btn-primary';
      pickBtn.dataset.testid = `btn-pick-${speciesId}`;
      pickBtn.textContent = i18n.t('starter.choose_btn');
      pickBtn.addEventListener('click', () => {
        this.session.chooseStarter(speciesId);
      });

      card.appendChild(sprite);
      card.appendChild(info);
      card.appendChild(pickBtn);
      this.cardsEl.appendChild(card);
    }
  }
}
