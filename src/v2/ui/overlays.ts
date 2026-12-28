import { UPGRADE_ORDER, UPGRADE_SPECS, getUpgradeCost } from '../domain/bonfireUpgrades';
import { STAGES } from '../domain/combatSim';
import {
  exportSaveV2Json,
  importSaveV2Json,
  isStageUnlocked,
  type LocaleId,
  type SaveDataV2
} from '../domain/saveV2';
import type { StageId, UpgradeKey } from '../domain/types';
import { tv2 } from '../i18n/i18nV2';
import { el } from './dom';

export function buildTitleOverlay(opts: {
  hasSave: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onStageSelect: () => void;
  onBonfire: () => void;
  onSettings: () => void;
}): HTMLElement {
  const wrap = el('div', 'v2-title-overlay');
  wrap.dataset.testid = 'v2-title-overlay';

  wrap.append(
    el('h1', 'v2-title-logo', tv2('game.title')),
    el('div', 'v2-title-sub', tv2('game.subtitle')),
    el('p', 'v2-title-tagline', tv2('game.tagline'))
  );

  const actions = el('div', 'v2-title-actions');
  const startBtn = el('button', 'v2-btn v2-btn-primary', opts.hasSave ? tv2('menu.continue') : tv2('menu.new_game'));
  startBtn.dataset.testid = 'btn-start-v2';
  startBtn.addEventListener('click', () => (opts.hasSave ? opts.onContinue() : opts.onNewGame()));
  actions.append(startBtn);

  if (opts.hasSave) {
    const newBtn = el('button', 'v2-btn', tv2('menu.new_game'));
    newBtn.dataset.testid = 'btn-new-game-v2';
    newBtn.addEventListener('click', opts.onNewGame);
    actions.append(newBtn);
  }

  const stageBtn = el('button', 'v2-btn', tv2('menu.stage_select'));
  stageBtn.dataset.testid = 'btn-stage-select';
  stageBtn.addEventListener('click', opts.onStageSelect);

  const bonfireBtn = el('button', 'v2-btn v2-btn-amber', tv2('menu.bonfire'));
  bonfireBtn.dataset.testid = 'btn-bonfire-open';
  bonfireBtn.addEventListener('click', opts.onBonfire);

  const settingsBtn = el('button', 'v2-btn', tv2('menu.settings'));
  settingsBtn.dataset.testid = 'btn-settings-open';
  settingsBtn.addEventListener('click', opts.onSettings);

  actions.append(stageBtn, bonfireBtn, settingsBtn);
  wrap.append(actions);
  return wrap;
}

export function buildBonfireModal(
  save: SaveDataV2,
  onBuy: (key: UpgradeKey) => void,
  onClose: () => void
): HTMLElement {
  const backdrop = el('div', 'v2-modal-backdrop');
  backdrop.dataset.testid = 'v2-bonfire-modal';
  const modal = el('div', 'v2-modal');
  modal.append(
    el('h2', undefined, `${tv2('bonfire.title')} • ${save.essences} ${tv2('hud.essence')}`),
    el('p', 'v2-modal-sub', tv2('bonfire.subtitle'))
  );

  const list = el('div', 'v2-upgrade-list');
  for (const key of UPGRADE_ORDER) {
    const spec = UPGRADE_SPECS[key];
    const lvl = save.upgrades[key];
    const cost = getUpgradeCost(key, lvl);

    const row = el('div', 'v2-upgrade-row');
    const info = el('div');
    info.append(
      el('div', undefined, `${tv2(spec.labelKey)}  Lv.${lvl}/${spec.maxLevel}`),
      el('div', 'v2-modal-sub', tv2(spec.descKey))
    );
    (info.lastChild as HTMLElement).style.margin = '2px 0 0';

    const btn = el(
      'button',
      cost !== null && save.essences >= cost ? 'v2-btn v2-btn-amber' : 'v2-btn',
      cost === null ? tv2('bonfire.maxed') : `${tv2('bonfire.upgrade')} (${cost})`
    );
    btn.dataset.testid = `btn-upgrade-${key}`;
    btn.disabled = cost === null || save.essences < cost;
    btn.addEventListener('click', () => onBuy(key));

    row.append(info, btn);
    list.append(row);
  }
  modal.append(list);

  const footer = el('div', 'v2-modal-footer');
  const closeBtn = el('button', 'v2-btn', tv2('menu.close'));
  closeBtn.dataset.testid = 'btn-bonfire-close';
  closeBtn.addEventListener('click', onClose);
  footer.append(closeBtn);
  modal.append(footer);
  backdrop.append(modal);
  return backdrop;
}

export function buildStageSelectModal(
  save: SaveDataV2,
  onPickStage: (id: StageId) => void,
  onClose: () => void
): HTMLElement {
  const backdrop = el('div', 'v2-modal-backdrop');
  backdrop.dataset.testid = 'v2-stage-modal';
  const modal = el('div', 'v2-modal');
  modal.append(el('h2', undefined, tv2('menu.stage_select')));

  const grid = el('div', 'v2-stage-grid');
  for (const st of STAGES) {
    const unlocked = isStageUnlocked(save, st.id);
    const cleared = save.clearedStages.includes(st.id);
    const card = el(
      'div',
      `v2-stage-card${cleared ? ' cleared' : ''}${st.isBossStage ? ' boss' : ''}`
    );
    card.append(
      el('div', undefined, tv2(st.nameKey)),
      el(
        'div',
        'v2-form-key',
        `${st.isBossStage ? `${tv2('stage.boss')} • ` : ''}${cleared ? tv2('stage.cleared') : unlocked ? tv2('stage.play') : tv2('stage.locked')}`
      )
    );
    const btn = el('button', unlocked ? 'v2-btn v2-btn-primary' : 'v2-btn', unlocked ? tv2('stage.play') : tv2('stage.locked'));
    btn.dataset.testid = `btn-pick-stage-${st.id}`;
    btn.disabled = !unlocked;
    btn.addEventListener('click', () => onPickStage(st.id));
    card.append(btn);
    grid.append(card);
  }
  modal.append(grid);

  const footer = el('div', 'v2-modal-footer');
  const closeBtn = el('button', 'v2-btn', tv2('menu.close'));
  closeBtn.addEventListener('click', onClose);
  footer.append(closeBtn);
  modal.append(footer);
  backdrop.append(modal);
  return backdrop;
}

export function buildStoryBannerModal(text: string, onClose: () => void): HTMLElement {
  const backdrop = el('div', 'v2-modal-backdrop');
  backdrop.dataset.testid = 'v2-story-banner';
  const modal = el('div', 'v2-modal');
  modal.append(el('h2', undefined, tv2('game.subtitle')), el('p', 'v2-modal-sub', text));
  const footer = el('div', 'v2-modal-footer');
  const ok = el('button', 'v2-btn v2-btn-primary', tv2('menu.close'));
  ok.dataset.testid = 'btn-story-close';
  ok.addEventListener('click', onClose);
  footer.append(ok);
  modal.append(footer);
  backdrop.append(modal);
  return backdrop;
}

export function buildSettingsModal(
  save: SaveDataV2,
  opts: {
    onLocale: (locale: LocaleId) => void;
    onToggleSound: () => void;
    onToggleBloom: () => void;
    onImportSave: (imported: SaveDataV2) => void;
    onReset: () => void;
    onClose: () => void;
  }
): HTMLElement {
  const backdrop = el('div', 'v2-modal-backdrop');
  backdrop.dataset.testid = 'v2-settings-modal';
  const modal = el('div', 'v2-modal');
  modal.append(el('h2', undefined, tv2('settings.title')));

  const list = el('div', 'v2-upgrade-list');

  // Locale
  const langRow = el('div', 'v2-upgrade-row');
  langRow.append(el('span', undefined, tv2('settings.lang')));
  const langBtn = el('button', 'v2-btn', save.locale === 'vi' ? 'Tiếng Việt' : 'English');
  langBtn.dataset.testid = 'btn-toggle-lang';
  langBtn.addEventListener('click', () => opts.onLocale(save.locale === 'vi' ? 'en' : 'vi'));
  langRow.append(langBtn);

  // Audio
  const soundRow = el('div', 'v2-upgrade-row');
  soundRow.append(el('span', undefined, tv2('settings.audio')));
  const soundBtn = el('button', 'v2-btn', save.soundEnabled ? tv2('settings.on') : tv2('settings.off'));
  soundBtn.addEventListener('click', opts.onToggleSound);
  soundRow.append(soundBtn);

  // Bloom
  const bloomRow = el('div', 'v2-upgrade-row');
  bloomRow.append(el('span', undefined, tv2('settings.bloom')));
  const bloomBtn = el('button', 'v2-btn', save.bloomEnabled ? tv2('settings.on') : tv2('settings.off'));
  bloomBtn.addEventListener('click', opts.onToggleBloom);
  bloomRow.append(bloomBtn);

  list.append(langRow, soundRow, bloomRow);
  modal.append(list);

  // Export / Import JSON
  const area = el('textarea', 'v2-textarea');
  area.placeholder = tv2('settings.import_placeholder');
  const status = el('div', 'v2-modal-sub', '');
  status.style.margin = '6px 0 0';

  const ioRow = el('div', 'v2-modal-footer');
  const expBtn = el('button', 'v2-btn', tv2('settings.export'));
  expBtn.addEventListener('click', () => {
    area.value = exportSaveV2Json(save);
    status.textContent = '';
  });
  const impBtn = el('button', 'v2-btn', tv2('settings.import'));
  impBtn.addEventListener('click', () => {
    const res = importSaveV2Json(area.value);
    if (res.ok) {
      status.textContent = tv2('settings.import_ok');
      opts.onImportSave(res.save);
    } else {
      status.textContent = tv2('settings.import_err');
    }
  });
  const resetBtn = el('button', 'v2-btn', tv2('settings.reset'));
  resetBtn.addEventListener('click', opts.onReset);
  const closeBtn = el('button', 'v2-btn v2-btn-primary', tv2('menu.close'));
  closeBtn.addEventListener('click', opts.onClose);

  modal.append(area, status);
  ioRow.append(expBtn, impBtn, resetBtn, closeBtn);
  modal.append(ioRow);
  backdrop.append(modal);
  return backdrop;
}

export function buildResultModal(opts: {
  kind: 'clear' | 'defeat' | 'victory';
  essencesEarned: number;
  hasNextStage: boolean;
  onNext: () => void;
  onRetry: () => void;
  onBonfire: () => void;
  onTitle: () => void;
}): HTMLElement {
  const backdrop = el('div', 'v2-modal-backdrop');
  backdrop.dataset.testid = `v2-result-${opts.kind}`;
  const modal = el('div', 'v2-modal');

  const titleKey = opts.kind === 'victory'
    ? 'result.victory_title'
    : opts.kind === 'clear'
      ? 'result.clear_title'
      : 'result.defeat_title';
  modal.append(el('h2', undefined, tv2(titleKey)));

  if (opts.kind === 'victory') {
    modal.append(el('p', 'v2-modal-sub', tv2('result.victory_desc')));
  }
  modal.append(el('p', 'v2-modal-sub', `${tv2('result.reward')}: +${opts.essencesEarned}`));

  const footer = el('div', 'v2-modal-footer');
  const bonfireBtn = el('button', 'v2-btn v2-btn-amber', tv2('menu.bonfire'));
  bonfireBtn.dataset.testid = 'result-btn-bonfire';
  bonfireBtn.addEventListener('click', opts.onBonfire);

  const titleBtn = el('button', 'v2-btn', tv2('menu.back_title'));
  titleBtn.addEventListener('click', opts.onTitle);

  if (opts.kind === 'clear' && opts.hasNextStage) {
    const nextBtn = el('button', 'v2-btn v2-btn-primary', tv2('result.next_stage'));
    nextBtn.dataset.testid = 'btn-next-stage';
    nextBtn.addEventListener('click', opts.onNext);
    footer.append(nextBtn);
  } else {
    const retryBtn = el('button', 'v2-btn v2-btn-primary', tv2('result.retry'));
    retryBtn.dataset.testid = 'btn-retry-stage';
    retryBtn.addEventListener('click', opts.onRetry);
    footer.append(retryBtn);
  }

  footer.append(bonfireBtn, titleBtn);
  modal.append(footer);
  backdrop.append(modal);
  return backdrop;
}
