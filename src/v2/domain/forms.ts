import type { BonfireUpgrades, FormDefinition, HeroFormId } from './types';

export const FORM_ORDER: readonly HeroFormId[] = ['moonlit', 'fox', 'knight'] as const;

export const FORM_SWITCH_COOLDOWN = 0.35;

export const ORI_FORMS: Record<HeroFormId, FormDefinition> = {
  moonlit: {
    id: 'moonlit',
    order: 1,
    nameKey: 'form.moonlit.name',
    roleKey: 'form.moonlit.role',
    skill1Key: 'form.moonlit.skill1',
    baseMaxHp: 120,
    baseAtk: 24,
    baseDef: 8,
    moveSpeed: 6.4,
    dashSpeed: 16.5,
    dashDuration: 0.2,
    dashCooldown: 0.85,
    dashIframe: 0.26,
    attackCooldown: 0.24,
    attackRange: 3.1,
    attackArcRad: Math.PI * 0.82,
    skill1Cooldown: 3.2,
    shieldBreakMult: 1.0,
    primaryColor: '#e9fbff',
    glowColor: '#67e8f9',
    hasWispCompanion: true
  },
  fox: {
    id: 'fox',
    order: 2,
    nameKey: 'form.fox.name',
    roleKey: 'form.fox.role',
    skill1Key: 'form.fox.skill1',
    baseMaxHp: 106,
    baseAtk: 26,
    baseDef: 6,
    moveSpeed: 7.9,
    dashSpeed: 22.0,
    dashDuration: 0.22,
    dashCooldown: 0.58,
    dashIframe: 0.28,
    attackCooldown: 0.2,
    attackRange: 2.9,
    attackArcRad: Math.PI * 0.72,
    skill1Cooldown: 2.6,
    shieldBreakMult: 0.9,
    primaryColor: '#e0f7ff',
    glowColor: '#38bdf8',
    hasWispCompanion: false
  },
  knight: {
    id: 'knight',
    order: 3,
    nameKey: 'form.knight.name',
    roleKey: 'form.knight.role',
    skill1Key: 'form.knight.skill1',
    baseMaxHp: 148,
    baseAtk: 28,
    baseDef: 14,
    moveSpeed: 5.6,
    dashSpeed: 14.5,
    dashDuration: 0.18,
    dashCooldown: 1.0,
    dashIframe: 0.24,
    attackCooldown: 0.27,
    attackRange: 3.25,
    attackArcRad: Math.PI * 0.92,
    skill1Cooldown: 3.4,
    shieldBreakMult: 2.2,
    primaryColor: '#b7f5d4',
    glowColor: '#34d399',
    hasWispCompanion: false
  }
};

export function getFormStats(formId: HeroFormId, upgrades: BonfireUpgrades): {
  maxHp: number;
  atk: number;
  def: number;
  moveSpeed: number;
  dashCooldown: number;
  skill1Cooldown: number;
  skill2Cooldown: number;
  maxPotions: number;
  shieldBreakMult: number;
  masteryMult: number;
} {
  const def = ORI_FORMS[formId];
  const cdrFactor = Math.max(0.58, 1 - upgrades.cdrLevel * 0.06);
  const masteryMult = 1 + upgrades.formMasteryLevel * 0.07;

  return {
    maxHp: Math.round(def.baseMaxHp + upgrades.hpLevel * 22),
    atk: Math.round((def.baseAtk + upgrades.atkLevel * 5) * masteryMult),
    def: Math.round(def.baseDef + upgrades.hpLevel * 1.4),
    moveSpeed: def.moveSpeed * (1 + upgrades.formMasteryLevel * 0.02),
    dashCooldown: def.dashCooldown * cdrFactor,
    skill1Cooldown: def.skill1Cooldown * cdrFactor,
    skill2Cooldown: 8.0 * cdrFactor,
    maxPotions: 3 + upgrades.potionLevel,
    shieldBreakMult: def.shieldBreakMult * (1 + upgrades.formMasteryLevel * 0.06),
    masteryMult
  };
}

export function getNextFormId(current: HeroFormId): HeroFormId {
  const idx = FORM_ORDER.indexOf(current);
  return FORM_ORDER[(idx + 1) % FORM_ORDER.length];
}
