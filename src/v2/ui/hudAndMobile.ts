import { BOSS_DEFINITIONS } from '../domain/bosses';
import { FORM_ORDER, ORI_FORMS } from '../domain/forms';
import type { CombatState, HeroFormId } from '../domain/types';
import { tv2 } from '../i18n/i18nV2';
import { el } from './dom';

export interface HudHandle {
  root: HTMLElement;
  mobileRoot: HTMLElement;
  sync: (state: CombatState, totalEssences: number, toastText: string | null) => void;
  setMobileVisible: (visible: boolean) => void;
}

export function createActionHud(callbacks: {
  onFormSwitch: (form: HeroFormId) => void;
  onCycleForm: () => void;
  onAttack: () => void;
  onDash: () => void;
  onSkill1: () => void;
  onSkill2: () => void;
  onHeal: () => void;
  onBonfire: () => void;
  onSettings: () => void;
  onJoystickChange: (x: number, z: number) => void;
}): HudHandle {
  const root = el('div', 'v2-hud');
  const top = el('div', 'v2-hud-top');

  // Hero status card
  const heroCard = el('div', 'v2-panel-card v2-hero-card');
  const heroRow = el('div', 'v2-hero-row');
  const formLabel = el('span');
  const hpText = el('span');
  heroRow.append(formLabel, hpText);

  const hpBar = el('div', 'v2-bar');
  const hpFill = el('div', 'v2-bar-fill v2-bar-hp');
  hpBar.append(hpFill);

  const statsRow = el('div', 'v2-stats-row');
  const essLabel = el('span');
  const potLabel = el('span');
  const killLabel = el('span');
  statsRow.append(essLabel, potLabel, killLabel);
  heroCard.append(heroRow, hpBar, statsRow);

  // Top right stage + quick buttons
  const topRight = el('div', 'v2-top-right');
  const stagePill = el('div', 'v2-panel-card v2-stage-pill');
  const topBtns = el('div', 'v2-top-buttons');

  const bonBtn = el('button', 'v2-btn v2-btn-amber v2-icon-btn', tv2('menu.bonfire'));
  bonBtn.dataset.testid = 'hud-btn-bonfire';
  bonBtn.addEventListener('click', callbacks.onBonfire);

  const setBtn = el('button', 'v2-btn v2-icon-btn', '⚙');
  setBtn.setAttribute('aria-label', tv2('menu.settings'));
  setBtn.addEventListener('click', callbacks.onSettings);

  topBtns.append(bonBtn, setBtn);
  topRight.append(stagePill, topBtns);
  top.append(heroCard, topRight);

  // Boss Bar
  const bossWrap = el('div', 'v2-panel-card v2-boss-bar');
  bossWrap.dataset.testid = 'v2-boss-bar';
  const bossName = el('div', 'v2-boss-name');
  const bossHpBar = el('div', 'v2-bar');
  const bossHpFill = el('div', 'v2-bar-fill v2-bar-hp');
  bossHpBar.append(bossHpFill);
  const bossShieldBar = el('div', 'v2-bar');
  bossShieldBar.style.height = '7px';
  const bossShieldFill = el('div', 'v2-bar-fill v2-bar-shield');
  bossShieldBar.append(bossShieldFill);
  bossWrap.append(bossName, bossHpBar, bossShieldBar);

  // Toast alert
  const toast = el('div', 'v2-toast');

  // Form switcher bar (A/B/C)
  const formBar = el('div', 'v2-form-bar');
  const formButtons = new Map<HeroFormId, HTMLButtonElement>();
  for (const fid of FORM_ORDER) {
    const def = ORI_FORMS[fid];
    const btn = el('button', 'v2-form-chip');
    btn.dataset.form = fid;
    btn.dataset.testid = `form-chip-${fid}`;
    btn.append(el('span', undefined, tv2(def.nameKey)), el('span', 'v2-form-key', `[${def.order}]`));
    btn.addEventListener('click', () => callbacks.onFormSwitch(fid));
    formBar.append(btn);
    formButtons.set(fid, btn);
  }

  const tip = el('div', 'v2-desktop-tip', tv2('hud.pause_tip'));

  root.append(top, bossWrap, toast, formBar, tip);

  // Mobile Controls
  const mobileRoot = el('div', 'v2-mobile-controls');
  mobileRoot.dataset.testid = 'v2-mobile-controls';
  const joyBase = el('div', 'v2-joystick-base');
  const joyKnob = el('div', 'v2-joystick-knob');
  joyBase.append(joyKnob);

  let activePointerId: number | null = null;
  const maxR = 36;
  const updateJoy = (clientX: number, clientY: number) => {
    const rect = joyBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    callbacks.onJoystickChange(dx / maxR, dy / maxR);
  };
  const resetJoy = (e?: PointerEvent) => {
    if (e && activePointerId !== null && e.pointerId !== activePointerId) return;
    activePointerId = null;
    joyKnob.style.transform = 'translate(0px, 0px)';
    callbacks.onJoystickChange(0, 0);
  };

  joyBase.addEventListener('pointerdown', (e) => {
    activePointerId = e.pointerId;
    joyBase.setPointerCapture(e.pointerId);
    updateJoy(e.clientX, e.clientY);
  });
  joyBase.addEventListener('pointermove', (e) => {
    if (activePointerId === e.pointerId) updateJoy(e.clientX, e.clientY);
  });
  joyBase.addEventListener('pointerup', resetJoy);
  joyBase.addEventListener('pointercancel', resetJoy);

  const cluster = el('div', 'v2-action-cluster');
  const mkBtn = (label: string, testId: string, cls: string, onClick: () => void) => {
    const b = el('button', `v2-touch-btn ${cls}`, label);
    b.dataset.testid = testId;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onClick();
    });
    return b;
  };

  const healBtn = mkBtn(tv2('btn.heal'), 'touch-heal', '', callbacks.onHeal);
  const s1Btn = mkBtn(tv2('btn.skill1'), 'touch-skill1', '', callbacks.onSkill1);
  const s2Btn = mkBtn(tv2('btn.skill2'), 'touch-skill2', '', callbacks.onSkill2);
  const formBtn = mkBtn(tv2('btn.form'), 'touch-form', '', callbacks.onCycleForm);
  const dashBtn = mkBtn(tv2('btn.dash'), 'touch-dash', '', callbacks.onDash);
  const atkBtn = mkBtn(tv2('btn.attack'), 'touch-attack', 'primary', callbacks.onAttack);

  cluster.append(healBtn, s1Btn, s2Btn, formBtn, dashBtn, atkBtn);
  mobileRoot.append(joyBase, cluster);

  return {
    root,
    mobileRoot,
    setMobileVisible(visible: boolean) {
      mobileRoot.classList.toggle('visible', visible);
    },
    sync(state: CombatState, totalEssences: number, toastText: string | null) {
      const p = state.player;
      formLabel.textContent = tv2(ORI_FORMS[p.form].nameKey);
      hpText.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
      hpFill.style.width = `${p.maxHp > 0 ? Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)) : 0}%`;

      essLabel.textContent = `✦ ${totalEssences + state.essencesEarned}`;
      potLabel.textContent = `🧪 ${p.potions}/${p.maxPotions}`;
      killLabel.textContent = `⚔ ${state.kills}`;

      stagePill.textContent = `${tv2(state.stage.nameKey)} • ${tv2('hud.wave')} ${state.waveIndex + 1}/${state.totalWaves}`;
      bonBtn.textContent = tv2('menu.bonfire');
      tip.textContent = tv2('hud.pause_tip');

      const boss = state.enemies.find((e) => e.isBoss);
      if (boss && boss.bossId) {
        const bdef = BOSS_DEFINITIONS[boss.bossId];
        bossWrap.classList.add('visible');
        bossName.textContent = `${tv2(bdef.nameKey)}  •  P${boss.phase}`;
        bossHpFill.style.width = `${boss.maxHp > 0 ? Math.max(0, (boss.hp / boss.maxHp) * 100) : 0}%`;
        bossShieldBar.style.display = boss.shield > 0 ? 'block' : 'none';
        bossShieldFill.style.width = `${boss.maxShield > 0 ? Math.max(0, (boss.shield / boss.maxShield) * 100) : 0}%`;
      } else {
        bossWrap.classList.remove('visible');
      }

      if (toastText) {
        toast.classList.add('visible');
        toast.textContent = toastText;
      } else {
        toast.classList.remove('visible');
      }

      for (const [fid, btn] of formButtons.entries()) {
        btn.classList.toggle('active', p.form === fid);
        const nameSpan = btn.firstChild as HTMLElement | null;
        if (nameSpan) nameSpan.textContent = tv2(ORI_FORMS[fid].nameKey);
      }

      s1Btn.textContent = p.skill1Cooldown > 0 ? `${p.skill1Cooldown.toFixed(1)}s` : tv2('btn.skill1');
      s2Btn.textContent = p.skill2Cooldown > 0 ? `${p.skill2Cooldown.toFixed(1)}s` : tv2('btn.skill2');
      dashBtn.textContent = p.dashCooldown > 0 ? `${p.dashCooldown.toFixed(1)}s` : tv2('btn.dash');
      healBtn.textContent = `${tv2('btn.heal')}\n${p.potions}`;
    }
  };
}
