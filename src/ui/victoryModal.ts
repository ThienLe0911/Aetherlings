import type { GameSessionController } from '../app/gameSession';
import { getMemoryProgress } from '../domain/memoryJournal';

function createChip(text: string): HTMLSpanElement {
  const chip = document.createElement('span');
  chip.className = 'hud-stat-chip';
  chip.textContent = text;
  return chip;
}

export class VictoryModalView {
  private readonly backdrop: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly statsEl: HTMLElement;
  private readonly sealsEl: HTMLElement;
  private readonly partyEl: HTMLElement;
  private readonly hintEl: HTMLElement;
  private readonly continueBtn: HTMLButtonElement;

  constructor(
    container: HTMLElement,
    private readonly session: GameSessionController
  ) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop is-hidden';

    this.modal = document.createElement('div');
    this.modal.className = 'stardew-panel victory-modal';
    this.modal.dataset.testid = 'victory-modal';

    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'victory-title';

    this.subtitleEl = document.createElement('p');
    this.subtitleEl.className = 'victory-subtitle';

    this.sealsEl = document.createElement('div');
    this.sealsEl.className = 'victory-seals';

    this.statsEl = document.createElement('div');
    this.statsEl.className = 'victory-stats';

    this.partyEl = document.createElement('div');
    this.partyEl.className = 'victory-party';

    this.hintEl = document.createElement('p');
    this.hintEl.className = 'victory-hint';

    this.continueBtn = document.createElement('button');
    this.continueBtn.type = 'button';
    this.continueBtn.className = 'wood-btn victory-continue-btn';
    this.continueBtn.dataset.testid = 'btn-victory-continue';
    this.continueBtn.addEventListener('click', () => this.session.setVictoryModalOpen(false));

    this.modal.appendChild(this.titleEl);
    this.modal.appendChild(this.subtitleEl);
    this.modal.appendChild(this.sealsEl);
    this.modal.appendChild(this.statsEl);
    this.modal.appendChild(this.partyEl);
    this.modal.appendChild(this.hintEl);
    this.modal.appendChild(this.continueBtn);

    this.backdrop.appendChild(this.modal);
    container.appendChild(this.backdrop);

    this.session.onStateChange(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    if (!this.session.isVictoryModalOpen()) {
      this.backdrop.classList.add('is-hidden');
      return;
    }

    this.backdrop.classList.remove('is-hidden');
    const i18n = this.session.i18n;
    this.titleEl.textContent = i18n.t('victory.title');
    this.subtitleEl.textContent = i18n.t('victory.subtitle');

    const sealIds = ['sylvan_seal', 'tidal_seal', 'storm_seal'];
    const sealNodes = sealIds.map((id) => {
      const earned = (this.session.sim.inventory[id] ?? 0) > 0 || this.session.shrineSeals.has(id);
      const item = this.session.bundle.items.items.find((x) => x.id === id);
      const name = item ? i18n.t(item.nameKey) : id;
      return createChip(`${earned ? '🏅' : '⬜'} ${name}`);
    });
    this.sealsEl.replaceChildren(...sealNodes);

    const totalSec = Math.round(this.session.playTimeSeconds);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const dex = this.session.roster.getDexCounts();
    const memProg = getMemoryProgress(this.session.caretakerState);
    this.statsEl.replaceChildren(
      createChip(`⏱ ${mins}m ${secs}s`),
      createChip(`📖 AetherDex: ${dex.caught}/${dex.total}`),
      createChip(`📜 ${i18n.t('memory.victory_chip', { count: memProg.discovered, total: memProg.total })}`),
      createChip(`🪙 ${this.session.sim.coins}`)
    );

    const partyNodes = this.session.roster.party.map((member) => {
      const sp = this.session.creatureBundle.creatures.creatures.find(
        (c) => c.id === member.speciesId
      );
      const name = sp ? i18n.t(sp.nameKey) : member.speciesId;
      const card = document.createElement('div');
      card.className = 'victory-member';
      const title = document.createElement('strong');
      title.textContent = name;
      const meta = document.createElement('span');
      meta.textContent = `Lv.${member.level} · HP ${member.maxHp}`;
      card.appendChild(title);
      card.appendChild(meta);
      return card;
    });
    this.partyEl.replaceChildren(...partyNodes);

    this.hintEl.textContent = i18n.t('victory.postgame_hint');
    this.continueBtn.textContent = i18n.t('victory.continue_btn');
  }
}
