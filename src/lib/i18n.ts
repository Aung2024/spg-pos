import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en';
import my from './locales/my';

export type Lang = 'my' | 'en';
const STORAGE_KEY = 'spg-lang';

const stored = (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY)) as Lang | null;

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, my: { translation: my } },
  lng: stored === 'en' ? 'en' : 'my',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export function setLanguage(lang: Lang) {
  localStorage.setItem(STORAGE_KEY, lang);
  void i18n.changeLanguage(lang);
  document.documentElement.lang = lang;
}

export default i18n;
