import i18next, { type i18n as I18n } from 'i18next';
import type { Language } from '../content/language';
import en from '../i18n/en.json';
import es from '../i18n/es.json';

export function createI18n(language: Language): I18n {
  const instance = i18next.createInstance();
  void instance.init({
    lng: language,
    fallbackLng: 'en',
    resources: { en: { translation: en }, es: { translation: es } },
    interpolation: { escapeValue: false }, // React already escapes
    initAsync: false,
  });
  return instance;
}
