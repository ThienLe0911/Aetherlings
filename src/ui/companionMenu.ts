import { getFavoriteFoodForElement } from '../domain/befriendSystem';
import { getMemoryProgress, listIslandMemories } from '../domain/memoryJournal';
import type { GameSessionController } from '../app/gameSession';

export class CompanionMenuView {
  private readonly backdrop: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly tabButtons: Record<'party' | 'bag' | 'dex' | 'memories', HTMLButtonElement>;
  private readonly closeBtn: HTMLButtonElement;
  private readonly bodyEl: HTMLElement;
  private bagTargetIndex = 0;

  constructor(
    container: HTMLElement,
    private readonly session: GameSessionController
  ) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop is-hidden';

    this.modal = document.createElement('div');
    this.modal.className = 'stardew-panel companion-modal';
    this.modal.dataset.testid = 'companion-modal';

    const header = document.createElement('div');
    header.className = 'companion-header';

    const tabsRow = document.createElement('div');
    tabsRow.className = 'companion-tabs';

    const makeTab = (tab: 'party' | 'bag' | 'dex' | 'memories') => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wood-btn companion-tab-btn';
      btn.dataset.testid = `tab-${tab}`;
      btn.addEventListener('click', () => this.session.setCompanionTab(tab));
      return btn;
    };

    this.tabButtons = {
      party: makeTab('party'),
      bag: makeTab('bag'),
      dex: makeTab('dex'),
      memories: makeTab('memories')
    };
    tabsRow.appendChild(this.tabButtons.party);
    tabsRow.appendChild(this.tabButtons.bag);
    tabsRow.appendChild(this.tabButtons.dex);
    tabsRow.appendChild(this.tabButtons.memories);

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'wood-btn';
    this.closeBtn.dataset.testid = 'btn-close-companion';
    this.closeBtn.addEventListener('click', () => this.session.setCompanionTab(null));

    header.appendChild(tabsRow);
    header.appendChild(this.closeBtn);

    this.bodyEl = document.createElement('div');
    this.bodyEl.className = 'companion-body';

    this.modal.appendChild(header);
    this.modal.appendChild(this.bodyEl);
    this.backdrop.appendChild(this.modal);
    container.appendChild(this.backdrop);

    this.session.onStateChange(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    const activeTab = this.session.getCompanionTab();
    if (!activeTab || this.session.getScreen() !== 'overworld') {
      this.backdrop.classList.add('is-hidden');
      return;
    }

    this.backdrop.classList.remove('is-hidden');
    const i18n = this.session.i18n;

    this.tabButtons.party.textContent = i18n.t('menu.tab_party');
    this.tabButtons.bag.textContent = i18n.t('menu.tab_bag');
    this.tabButtons.dex.textContent = i18n.t('menu.tab_dex');
    this.tabButtons.memories.textContent = i18n.t('menu.tab_memories');
    this.closeBtn.textContent = i18n.t('menu.close_btn');

    for (const key of ['party', 'bag', 'dex', 'memories'] as const) {
      this.tabButtons[key].classList.toggle('is-active', activeTab === key);
    }

    this.bodyEl.replaceChildren();
    if (activeTab === 'party') {
      this.renderPartyTab();
    } else if (activeTab === 'bag') {
      this.renderBagTab();
    } else if (activeTab === 'dex') {
      this.renderDexTab();
    } else {
      this.renderMemoriesTab();
    }
  }

  private renderPartyTab(): void {
    const i18n = this.session.i18n;
    const roster = this.session.roster;

    const partyTitle = document.createElement('h3');
    partyTitle.className = 'companion-section-title';
    partyTitle.textContent = i18n.t('menu.party_title');
    this.bodyEl.appendChild(partyTitle);

    const partyGrid = document.createElement('div');
    partyGrid.className = 'companion-card-grid';

    roster.party.forEach((member, idx) => {
      const spec =
        roster.speciesCatalog.find((s) => s.id === member.speciesId) ?? roster.speciesCatalog[0];
      const card = document.createElement('div');
      card.className = `companion-card ${idx === 0 ? 'is-lead' : ''}`;
      card.dataset.testid = `party-slot-${idx}`;

      const sprite = this.createCreatureIcon(spec.dexNumber, true);
      const info = document.createElement('div');
      info.className = 'companion-card-info';
      const heldSpec = member.heldItemId
        ? this.session.bundle.items.items.find((it) => it.id === member.heldItemId)
        : null;

      info.innerHTML = `
        <strong>#${String(spec.dexNumber).padStart(3, '0')} ${i18n.t(spec.nameKey)}</strong>
        <span class="companion-meta">Lv.${member.level} · HP ${member.hp}/${member.maxHp} · STA ${member.stamina}/${member.maxStamina}</span>
        ${heldSpec ? `<span class="held-badge">${i18n.t(heldSpec.nameKey)}</span>` : ''}
      `;

      const actions = document.createElement('div');
      actions.className = 'companion-card-actions';

      if (idx > 0) {
        const leadBtn = document.createElement('button');
        leadBtn.type = 'button';
        leadBtn.className = 'wood-btn wood-btn-sm';
        leadBtn.textContent = i18n.t('menu.set_lead');
        leadBtn.addEventListener('click', () => this.session.swapPartyLead(idx));
        actions.appendChild(leadBtn);
      }

      if (member.heldItemId) {
        const unequipBtn = document.createElement('button');
        unequipBtn.type = 'button';
        unequipBtn.className = 'wood-btn wood-btn-sm';
        unequipBtn.textContent = i18n.t('menu.unequip_item');
        unequipBtn.addEventListener('click', () => this.session.equipHeldItem(idx, null));
        actions.appendChild(unequipBtn);
      }

      const boxBtn = document.createElement('button');
      boxBtn.type = 'button';
      boxBtn.className = 'wood-btn wood-btn-sm';
      boxBtn.disabled = roster.party.length <= 1;
      boxBtn.textContent = i18n.t('menu.send_to_box');
      boxBtn.addEventListener('click', () => this.session.movePartyMemberToBox(idx));
      actions.appendChild(boxBtn);

      card.appendChild(sprite);
      card.appendChild(info);
      card.appendChild(actions);
      partyGrid.appendChild(card);
    });

    this.bodyEl.appendChild(partyGrid);

    if (roster.box.length > 0) {
      const boxTitle = document.createElement('h3');
      boxTitle.className = 'companion-section-title';
      boxTitle.textContent = `${i18n.t('menu.box_title')} (${roster.box.length})`;
      this.bodyEl.appendChild(boxTitle);

      const boxGrid = document.createElement('div');
      boxGrid.className = 'companion-card-grid';

      roster.box.forEach((member, idx) => {
        const spec =
          roster.speciesCatalog.find((s) => s.id === member.speciesId) ?? roster.speciesCatalog[0];
        const card = document.createElement('div');
        card.className = 'companion-card';

        const sprite = this.createCreatureIcon(spec.dexNumber, true);
        const info = document.createElement('div');
        info.className = 'companion-card-info';
        info.innerHTML = `<strong>${i18n.t(spec.nameKey)}</strong><span class="companion-meta">Lv.${member.level}</span>`;

        const bringBtn = document.createElement('button');
        bringBtn.type = 'button';
        bringBtn.className = 'wood-btn wood-btn-sm';
        bringBtn.disabled = roster.party.length >= 4;
        bringBtn.textContent = i18n.t('menu.bring_to_party');
        bringBtn.addEventListener('click', () => this.session.moveBoxMemberToParty(idx));

        card.appendChild(sprite);
        card.appendChild(info);
        card.appendChild(bringBtn);
        boxGrid.appendChild(card);
      });

      this.bodyEl.appendChild(boxGrid);
    }
  }

  private renderBagTab(): void {
    const i18n = this.session.i18n;
    const inv = this.session.sim.inventory;
    const party = this.session.roster.party;
    if (this.bagTargetIndex >= party.length) {
      this.bagTargetIndex = 0;
    }

    if (party.length > 0) {
      const targetRow = document.createElement('div');
      targetRow.className = 'bag-target-row';
      const label = document.createElement('span');
      label.className = 'companion-meta';
      label.textContent = i18n.t('menu.bag_target_label');
      targetRow.appendChild(label);

      party.forEach((member, idx) => {
        const spec =
          this.session.roster.speciesCatalog.find((s) => s.id === member.speciesId) ??
          this.session.roster.speciesCatalog[0];
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = `wood-btn wood-btn-sm ${idx === this.bagTargetIndex ? 'wood-btn-primary' : ''}`;
        chip.dataset.testid = `bag-target-${idx}`;
        chip.textContent = `${i18n.t(spec.nameKey)} (${member.hp}/${member.maxHp})`;
        chip.addEventListener('click', () => {
          this.bagTargetIndex = idx;
          this.refresh();
        });
        targetRow.appendChild(chip);
      });
      this.bodyEl.appendChild(targetRow);
    }

    const list = document.createElement('div');
    list.className = 'companion-card-grid';

    for (const item of this.session.bundle.items.items) {
      const qty = inv[item.id] ?? 0;
      if (qty <= 0) continue;

      const card = document.createElement('div');
      card.className = 'companion-card';
      card.dataset.testid = `bag-item-${item.id}`;

      const info = document.createElement('div');
      info.className = 'companion-card-info';
      info.innerHTML = `
        <strong>${i18n.t(item.nameKey)} (×${qty})</strong>
        <span class="companion-meta">${i18n.t(item.descKey)}</span>
      `;
      card.appendChild(info);

      if (item.category === 'medicine' && item.usableInOverworld) {
        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'wood-btn wood-btn-sm';
        useBtn.textContent = i18n.t('menu.use_item');
        useBtn.addEventListener('click', () =>
          this.session.useOverworldMedicine(item.id, this.bagTargetIndex)
        );
        card.appendChild(useBtn);
      } else if (item.category === 'held') {
        const equipBtn = document.createElement('button');
        equipBtn.type = 'button';
        equipBtn.className = 'wood-btn wood-btn-sm';
        equipBtn.textContent = i18n.t('menu.equip_item');
        equipBtn.addEventListener('click', () =>
          this.session.equipHeldItem(this.bagTargetIndex, item.id)
        );
        card.appendChild(equipBtn);
      }

      list.appendChild(card);
    }

    if (list.children.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'companion-meta';
      empty.textContent = `${i18n.t('hud.bag_summary')}: 0`;
      this.bodyEl.appendChild(empty);
      return;
    }

    this.bodyEl.appendChild(list);
  }

  private renderDexTab(): void {
    const i18n = this.session.i18n;
    const counts = this.session.roster.getDexCounts();

    const summary = document.createElement('div');
    summary.className = 'dex-summary';
    summary.dataset.testid = 'dex-counts';
    summary.textContent = `${i18n.t('menu.dex_seen')}: ${counts.seen} · ${i18n.t('menu.dex_caught')}: ${counts.caught} / ${counts.total}`;
    this.bodyEl.appendChild(summary);

    const grid = document.createElement('div');
    grid.className = 'dex-grid';

    for (const spec of this.session.creatureBundle.creatures.creatures) {
      const entry = this.session.roster.getDexEntry(spec.id);
      const isObserved = this.session.caretakerState.observedSpecies.includes(spec.id);
      const bond = this.session.caretakerState.creatureBonds[spec.id] ?? 0;
      const tile = document.createElement('div');
      tile.className = `dex-tile ${entry.caught ? 'is-caught' : entry.seen ? 'is-seen' : 'is-unseen'}`;
      tile.dataset.testid = `dex-entry-${spec.id}`;

      const icon = this.createCreatureIcon(spec.dexNumber, entry.seen);
      const label = document.createElement('div');
      label.className = 'dex-label';
      const title = document.createElement('strong');
      title.textContent = `#${String(spec.dexNumber).padStart(3, '0')} ${entry.seen ? i18n.t(spec.nameKey) : '???'}`;
      const meta = document.createElement('span');
      meta.className = 'companion-meta';
      const primaryEl = spec.elements[0] ?? 'grass';
      const favId = getFavoriteFoodForElement(primaryEl);
      const favItem = this.session.bundle.items.items.find((i) => i.id === favId);
      const favName = favItem ? i18n.t(favItem.nameKey) : favId;
      if (entry.caught) {
        meta.textContent = isObserved
          ? `${i18n.t(spec.loreKey)} · ${i18n.t('befriend.fav_hint', { food: favName })} · ${i18n.t('befriend.bond_label', { bond })}`
          : i18n.t(spec.loreKey);
      } else if (isObserved) {
        meta.textContent = `${i18n.t('befriend.observed_badge')} · ${i18n.t('befriend.fav_hint', { food: favName })} · ${i18n.t('befriend.bond_label', { bond })}`;
      } else {
        meta.textContent = i18n.t('menu.dex_unknown');
      }
      label.append(title, meta);

      tile.appendChild(icon);
      tile.appendChild(label);
      grid.appendChild(tile);
    }

    this.bodyEl.appendChild(grid);
  }

  private renderMemoriesTab(): void {
    const i18n = this.session.i18n;
    const prog = getMemoryProgress(this.session.caretakerState);

    const summary = document.createElement('p');
    summary.className = 'companion-section-title';
    summary.dataset.testid = 'memories-progress';
    summary.textContent = i18n.t('memory.journal_progress', {
      count: prog.discovered,
      total: prog.total
    });
    this.bodyEl.appendChild(summary);

    const list = document.createElement('div');
    list.className = 'companion-card-grid';

    for (const mem of listIslandMemories()) {
      const unlocked = this.session.caretakerState.discoveredMemories.includes(mem.id);
      const card = document.createElement('div');
      card.className = 'companion-card';
      card.dataset.testid = `memory-card-${mem.id}`;

      const info = document.createElement('div');
      info.className = 'companion-card-info';
      const title = document.createElement('strong');
      title.textContent = unlocked
        ? `#${mem.order} · ${i18n.t(mem.titleKey)}`
        : `#${mem.order} · ${i18n.t('memory.locked_title', { region: i18n.t(mem.regionKey) })}`;

      const body = document.createElement('span');
      body.className = 'companion-meta';
      body.textContent = unlocked ? i18n.t(mem.bodyKey) : i18n.t('memory.locked_hint');

      info.append(title, body);
      card.appendChild(info);
      list.appendChild(card);
    }

    this.bodyEl.appendChild(list);
  }

  private createCreatureIcon(dexNumber: number, revealed: boolean): HTMLElement {
    const idx = Math.max(0, dexNumber - 1);
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    const el = document.createElement('div');
    el.className = `dex-sprite-icon ${revealed ? '' : 'is-silhouette'}`;
    el.style.backgroundPosition = `-${col * 128}px -${row * 64}px`;
    return el;
  }
}
