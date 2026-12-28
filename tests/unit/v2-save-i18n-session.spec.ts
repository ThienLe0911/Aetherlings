import { describe, expect, it } from 'vitest';
import en from '../../src/v2/i18n/en.json';
import vi from '../../src/v2/i18n/vi.json';
import {
  SAVE_V2_KEY,
  applyStageClearToSave,
  createDefaultSaveV2,
  exportSaveV2Json,
  importSaveV2Json,
  isStageUnlocked,
  validateSaveV2
} from '../../src/v2/domain/saveV2';

describe('V2-4: SaveDataV2, Stage Unlocking & i18n Symmetry', () => {
  it('uses isolated localStorage key and validates/roundtrips SaveDataV2 cleanly (AC-1)', () => {
    expect(SAVE_V2_KEY).toBe('aetherlings_v2_save_v1');
    const save = createDefaultSaveV2();
    save.essences = 240;
    save.preferredForm = 'fox';
    save.upgrades.atkLevel = 3;
    save.clearedStages = ['1-1', '1-2'];
    save.unlockedStages = ['1-1', '1-2', '1-3'];

    const json = exportSaveV2Json(save);
    const imported = importSaveV2Json(json);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.save.essences).toBe(240);
      expect(imported.save.preferredForm).toBe('fox');
      expect(imported.save.upgrades.atkLevel).toBe(3);
      expect(imported.save.unlockedStages).toContain('1-3');
    }

    // Reject corrupt JSON, wrong version, negative essence
    expect(importSaveV2Json('{bad json').ok).toBe(false);
    expect(validateSaveV2({ ...save, version: 999 })).toBe(false);
    expect(validateSaveV2({ ...save, essences: -10 })).toBe(false);
    expect(validateSaveV2(null)).toBe(false);
  });

  it('keeps vi.json and en.json keys 100% symmetrical with non-empty strings (AC-2)', () => {
    const viKeys = Object.keys(vi).sort();
    const enKeys = Object.keys(en).sort();
    expect(viKeys).toEqual(enKeys);
    for (const k of viKeys) {
      expect((vi as Record<string, string>)[k].trim().length).toBeGreaterThan(0);
      expect((en as Record<string, string>)[k].trim().length).toBeGreaterThan(0);
    }
  });

  it('unlocks next stage and sets victory flag when clearing 4-3 (AC-3)', () => {
    let save = createDefaultSaveV2();
    expect(isStageUnlocked(save, '1-1')).toBe(true);
    expect(isStageUnlocked(save, '1-2')).toBe(false);

    save = applyStageClearToSave(save, '1-1', 85, 6);
    expect(save.essences).toBe(85);
    expect(save.totalKills).toBe(6);
    expect(save.clearedStages).toContain('1-1');
    expect(isStageUnlocked(save, '1-2')).toBe(true);
    expect(save.victory).toBe(false);

    save = applyStageClearToSave(save, '4-3', 360, 3);
    expect(save.victory).toBe(true);
    expect(save.clearedStages).toContain('4-3');
  });
});
