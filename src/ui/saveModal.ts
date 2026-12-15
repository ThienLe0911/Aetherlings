import type { GameSessionController } from '../app/gameSession';
import type { SaveSlotId } from '../domain/saveSystem';

export class SaveModalView {
  private readonly backdrop: HTMLElement;
  private readonly modal: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly closeBtn: HTMLButtonElement;
  private readonly slotsContainer: HTMLElement;
  private readonly importLabelEl: HTMLElement;
  private readonly textareaEl: HTMLTextAreaElement;
  private readonly fileInputEl: HTMLInputElement;
  private readonly applyImportBtn: HTMLButtonElement;
  private readonly importStatusEl: HTMLElement;

  constructor(
    container: HTMLElement,
    private readonly session: GameSessionController
  ) {
    this.backdrop = document.createElement('div');
    this.backdrop.className = 'modal-backdrop is-hidden';

    this.modal = document.createElement('div');
    this.modal.className = 'stardew-panel save-modal';
    this.modal.dataset.testid = 'save-modal';

    const header = document.createElement('div');
    header.className = 'companion-header';

    this.titleEl = document.createElement('h2');
    this.titleEl.className = 'settings-title';
    this.titleEl.style.margin = '0';

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'wood-btn';
    this.closeBtn.dataset.testid = 'btn-close-save';
    this.closeBtn.addEventListener('click', () => this.session.setSaveModalOpen(false));

    header.appendChild(this.titleEl);
    header.appendChild(this.closeBtn);

    this.slotsContainer = document.createElement('div');
    this.slotsContainer.className = 'save-slots-list';

    const importBox = document.createElement('div');
    importBox.className = 'save-import-box';

    this.importLabelEl = document.createElement('label');
    this.importLabelEl.className = 'settings-label';

    this.fileInputEl = document.createElement('input');
    this.fileInputEl.type = 'file';
    this.fileInputEl.accept = '.json,application/json';
    this.fileInputEl.className = 'save-file-input';
    this.fileInputEl.addEventListener('change', async () => {
      const file = this.fileInputEl.files?.[0];
      this.fileInputEl.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        this.textareaEl.value = text;
        this.handleImport();
      } catch {
        this.importStatusEl.textContent = this.session.i18n.t('save.import_err');
        this.importStatusEl.className = 'save-import-status is-err';
      }
    });

    this.textareaEl = document.createElement('textarea');
    this.textareaEl.className = 'save-import-textarea';
    this.textareaEl.rows = 3;
    this.textareaEl.dataset.testid = 'save-import-textarea';

    const importActions = document.createElement('div');
    importActions.className = 'save-import-actions';

    this.applyImportBtn = document.createElement('button');
    this.applyImportBtn.type = 'button';
    this.applyImportBtn.className = 'wood-btn wood-btn-primary';
    this.applyImportBtn.dataset.testid = 'btn-import-apply';
    this.applyImportBtn.addEventListener('click', () => this.handleImport());

    this.importStatusEl = document.createElement('span');
    this.importStatusEl.className = 'save-import-status';
    this.importStatusEl.dataset.testid = 'save-import-status';

    importActions.appendChild(this.applyImportBtn);
    importActions.appendChild(this.importStatusEl);

    importBox.appendChild(this.importLabelEl);
    importBox.appendChild(this.fileInputEl);
    importBox.appendChild(this.textareaEl);
    importBox.appendChild(importActions);

    this.modal.appendChild(header);
    this.modal.appendChild(this.slotsContainer);
    this.modal.appendChild(importBox);
    this.backdrop.appendChild(this.modal);
    container.appendChild(this.backdrop);

    this.session.onStateChange(() => this.refresh());
    this.refresh();
  }

  refresh(): void {
    const open = this.session.isSaveModalOpen();
    if (!open) {
      this.backdrop.classList.add('is-hidden');
      this.importStatusEl.textContent = '';
      return;
    }

    this.backdrop.classList.remove('is-hidden');
    const i18n = this.session.i18n;
    this.titleEl.textContent = i18n.t('save.title');
    this.closeBtn.textContent = i18n.t('save.close_btn');
    this.importLabelEl.textContent = i18n.t('save.import_label');
    this.applyImportBtn.textContent = i18n.t('save.import_apply_btn');

    const isTitle = this.session.getScreen() === 'title';
    const slots = this.session.storage.listSlots();
    this.slotsContainer.innerHTML = '';

    for (const s of slots) {
      const row = document.createElement('div');
      row.className = 'save-slot-row';
      row.dataset.testid = `save-slot-${s.slotId}`;

      const info = document.createElement('div');
      info.className = 'companion-card-info';
      const label = i18n.t(`save.slot_${s.slotId === 'auto' ? 'auto' : s.slotId.replace('slot_', '')}`);
      const detail = s.exists
        ? `Lv.${s.leadLevel ?? 5} · ${s.partyCount}/4 · ${s.coins} ${i18n.t('hud.coins_label')}`
        : i18n.t('save.empty');
      info.innerHTML = `<strong>${label}</strong><span class="companion-meta">${detail}</span>`;

      const actions = document.createElement('div');
      actions.className = 'save-slot-actions';

      if (s.slotId !== 'auto' && !isTitle) {
        const saveBtn = document.createElement('button');
        saveBtn.type = 'button';
        saveBtn.className = 'wood-btn wood-btn-primary';
        saveBtn.dataset.testid = `btn-save-${s.slotId}`;
        saveBtn.textContent = i18n.t('save.save_btn');
        saveBtn.addEventListener('click', () => {
          this.session.saveToSlot(s.slotId);
        });
        actions.appendChild(saveBtn);
      }

      if (s.exists) {
        const loadBtn = document.createElement('button');
        loadBtn.type = 'button';
        loadBtn.className = 'wood-btn';
        loadBtn.dataset.testid = `btn-load-${s.slotId}`;
        loadBtn.textContent = i18n.t('save.load_btn');
        loadBtn.addEventListener('click', () => {
          this.session.loadFromSlot(s.slotId);
        });
        actions.appendChild(loadBtn);

        const expBtn = document.createElement('button');
        expBtn.type = 'button';
        expBtn.className = 'wood-btn';
        expBtn.dataset.testid = `btn-export-${s.slotId}`;
        expBtn.textContent = i18n.t('save.export_btn');
        expBtn.addEventListener('click', () => this.triggerExport(s.slotId));
        actions.appendChild(expBtn);
      }

      row.appendChild(info);
      row.appendChild(actions);
      this.slotsContainer.appendChild(row);
    }
  }

  private handleImport(): void {
    const i18n = this.session.i18n;
    const text = this.textareaEl.value.trim();
    const res = this.session.importSaveJson(text);
    if (res.ok) {
      this.importStatusEl.textContent = i18n.t('save.import_ok');
      this.importStatusEl.className = 'save-import-status is-ok';
    } else {
      this.importStatusEl.textContent = i18n.t('save.import_err');
      this.importStatusEl.className = 'save-import-status is-err';
    }
  }

  private triggerExport(slotId: SaveSlotId): void {
    const json = this.session.storage.exportSlotJson(slotId);
    if (!json) return;
    this.textareaEl.value = json;
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aetherlings-${slotId}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Clipboard/textarea fallback already populated
    }
  }
}
