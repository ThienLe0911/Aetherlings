import { describe, expect, it } from 'vitest';
import {
  loadStarterVillageBundle,
  validateGameDataBundle
} from '../../src/domain/dataLoader';
import { createI18n } from '../../src/i18n/i18n';

describe('T-01: Data schemas & Bilingual i18n integrity (TC-S1-01, TC-S1-02, TC-S1-11)', () => {
  it('TC-S1-01: loads starter_village map, items, map-items and verifies 100% symmetric VI/EN keys', () => {
    const bundle = loadStarterVillageBundle();
    const i18nVi = createI18n('vi');
    const i18nEn = createI18n('en');

    const report = validateGameDataBundle(bundle, i18nVi.rawDictionary(), i18nEn.rawDictionary());
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);

    expect(bundle.map.id).toBe('starter_village');
    expect(bundle.map.tileSize).toBe(16);
    expect(bundle.map.layers.ground.length).toBe(bundle.map.width * bundle.map.height);
    expect(bundle.map.layers.collision.length).toBe(bundle.map.width * bundle.map.height);
    expect(bundle.map.layers.decor.length).toBe(bundle.map.width * bundle.map.height);
    expect(bundle.map.layers.overhead.length).toBe(bundle.map.width * bundle.map.height);

    // Must contain training mystery blocks & village NPCs
    const villageBlocks = bundle.mapItems.mapObjects.filter(
      (obj) => obj.mapId === 'starter_village' && obj.type === 'mystery_block'
    );
    expect(villageBlocks.length).toBeGreaterThanOrEqual(2);
    expect(bundle.map.npcs.length).toBeGreaterThanOrEqual(3);

    // Every VI key must exist in EN and vice versa with non-empty translations
    const viKeys = Object.keys(i18nVi.rawDictionary()).sort();
    const enKeys = Object.keys(i18nEn.rawDictionary()).sort();
    expect(viKeys).toEqual(enKeys);
    for (const key of viKeys) {
      expect(i18nVi.t(key).trim().length).toBeGreaterThan(0);
      expect(i18nEn.t(key).trim().length).toBeGreaterThan(0);
    }
  });

  it('TC-S1-02: rejects malformed map layer dimensions or unknown reward itemId clearly', () => {
    const bundle = loadStarterVillageBundle();
    const i18nVi = createI18n('vi');
    const i18nEn = createI18n('en');

    const brokenMapBundle = {
      ...bundle,
      map: {
        ...bundle.map,
        layers: {
          ...bundle.map.layers,
          collision: [0, 1] // wrong length
        }
      },
      mapItems: {
        ...bundle.mapItems,
        mapObjects: [
          ...bundle.mapItems.mapObjects,
          {
            uid: 'bad_block',
            mapId: 'starter_village',
            type: 'mystery_block' as const,
            x: 5,
            y: 5,
            elevationZ: 10,
            requireJumpHit: true,
            persistent: true,
            reward: {
              itemId: 'non_existent_item_999',
              quantity: 1,
              coins: 10
            }
          }
        ]
      }
    };

    const report = validateGameDataBundle(
      brokenMapBundle,
      i18nVi.rawDictionary(),
      i18nEn.rawDictionary()
    );
    expect(report.valid).toBe(false);
    expect(report.errors.some((e) => e.includes('collision'))).toBe(true);
    expect(report.errors.some((e) => e.includes('non_existent_item_999'))).toBe(true);
  });

  it('TC-S1-11 (i18n runtime switch): switches VI <-> EN immediately and notifies subscribers without losing state', () => {
    const i18n = createI18n('vi');
    const seenLocales: string[] = [];
    const unsubscribe = i18n.subscribe((loc) => seenLocales.push(loc));

    expect(i18n.getLocale()).toBe('vi');
    const viVillageName = i18n.t('map.starter_village.name');
    expect(viVillageName).toContain('Làng Khởi Nguyên');

    i18n.setLocale('en');
    expect(i18n.getLocale()).toBe('en');
    const enVillageName = i18n.t('map.starter_village.name');
    expect(enVillageName).toContain('Origin Village');

    i18n.setLocale('vi');
    expect(i18n.t('map.starter_village.name')).toBe(viVillageName);
    expect(seenLocales).toEqual(['en', 'vi']);

    unsubscribe();
  });
});
