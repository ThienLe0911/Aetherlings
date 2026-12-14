import type { Locale } from '../domain/types';
import enDict from './en.json';
import viDict from './vi.json';

type Dictionary = Record<string, string>;
type LocaleListener = (locale: Locale) => void;

const DICTIONARIES: Record<Locale, Dictionary> = {
  vi: viDict,
  en: enDict
};

export interface I18nService {
  getLocale(): Locale;
  setLocale(next: Locale): void;
  t(key: string, params?: Record<string, string | number>): string;
  hasKey(key: string, locale?: Locale): boolean;
  rawDictionary(locale?: Locale): Dictionary;
  subscribe(listener: LocaleListener): () => void;
}

export function createI18n(initialLocale: Locale = 'vi'): I18nService {
  let currentLocale: Locale = initialLocale;
  const listeners = new Set<LocaleListener>();

  return {
    getLocale(): Locale {
      return currentLocale;
    },
    setLocale(next: Locale): void {
      if (next !== 'vi' && next !== 'en') {
        return;
      }
      if (currentLocale === next) {
        return;
      }
      currentLocale = next;
      for (const listener of listeners) {
        listener(currentLocale);
      }
    },
    t(key: string, params?: Record<string, string | number>): string {
      const dict = DICTIONARIES[currentLocale];
      const fallback = DICTIONARIES.vi[key];
      let template = dict[key] ?? fallback ?? `[missing:${key}]`;
      if (params) {
        for (const [k, value] of Object.entries(params)) {
          template = template.replaceAll(`{${k}}`, String(value));
        }
      }
      return template;
    },
    hasKey(key: string, locale: Locale = currentLocale): boolean {
      const val = DICTIONARIES[locale]?.[key];
      return typeof val === 'string' && val.trim().length > 0;
    },
    rawDictionary(locale: Locale = currentLocale): Dictionary {
      return DICTIONARIES[locale];
    },
    subscribe(listener: LocaleListener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };
}
