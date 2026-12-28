import type { LocaleId } from '../domain/saveV2';
import enDict from './en.json';
import viDict from './vi.json';

const DICTS: Record<LocaleId, Record<string, string>> = {
  vi: viDict as Record<string, string>,
  en: enDict as Record<string, string>
};

let currentLocale: LocaleId = 'vi';

export function setV2Locale(locale: LocaleId): void {
  currentLocale = locale;
}

export function getV2Locale(): LocaleId {
  return currentLocale;
}

export function tv2(key: string): string {
  return DICTS[currentLocale][key] ?? DICTS.vi[key] ?? key;
}
