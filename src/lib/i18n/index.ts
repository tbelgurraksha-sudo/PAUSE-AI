import { EN_BUNDLE } from './en';
import { HI_BUNDLE, KN_BUNDLE, ML_BUNDLE, MR_BUNDLE, TA_BUNDLE, TE_BUNDLE } from './indicA';
import { BN_BUNDLE, GU_BUNDLE, OR_BUNDLE, PA_BUNDLE, UR_BUNDLE } from './indicB';
import type { LanguageCode, LanguageOption, TranslationBundle } from './types';

export type { LanguageCode, LanguageOption, TranslationBundle } from './types';

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', englishName: 'English', nativeName: 'English', speechLocale: 'en-IN' },
  { code: 'kn', englishName: 'Kannada', nativeName: 'ಕನ್ನಡ', speechLocale: 'kn-IN' },
  { code: 'hi', englishName: 'Hindi', nativeName: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'ta', englishName: 'Tamil', nativeName: 'தமிழ்', speechLocale: 'ta-IN' },
  { code: 'te', englishName: 'Telugu', nativeName: 'తెలుగు', speechLocale: 'te-IN' },
  { code: 'ml', englishName: 'Malayalam', nativeName: 'മലയാളം', speechLocale: 'ml-IN' },
  { code: 'mr', englishName: 'Marathi', nativeName: 'मराठी', speechLocale: 'mr-IN' },
  { code: 'bn', englishName: 'Bengali', nativeName: 'বাংলা', speechLocale: 'bn-IN' },
  { code: 'gu', englishName: 'Gujarati', nativeName: 'ગુજરાતી', speechLocale: 'gu-IN' },
  { code: 'pa', englishName: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', speechLocale: 'pa-IN' },
  { code: 'or', englishName: 'Odia', nativeName: 'ଓଡ଼ିଆ', speechLocale: 'or-IN' },
  { code: 'ur', englishName: 'Urdu', nativeName: 'اردو', speechLocale: 'ur-IN', rtl: true },
];

const BUNDLES: Record<LanguageCode, TranslationBundle> = {
  en: EN_BUNDLE,
  kn: KN_BUNDLE,
  hi: HI_BUNDLE,
  ta: TA_BUNDLE,
  te: TE_BUNDLE,
  ml: ML_BUNDLE,
  mr: MR_BUNDLE,
  bn: BN_BUNDLE,
  gu: GU_BUNDLE,
  pa: PA_BUNDLE,
  or: OR_BUNDLE,
  ur: UR_BUNDLE,
};

const LANG_STORAGE_KEY = 'pause_ai_language_v1';
const LARGE_TEXT_KEY = 'pause_ai_large_text_v1';

export function getTranslations(code: LanguageCode): TranslationBundle {
  return BUNDLES[code] ?? EN_BUNDLE;
}

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}

export function loadSavedLanguage(): LanguageCode {
  try {
    const raw = localStorage.getItem(LANG_STORAGE_KEY);
    if (raw && raw in BUNDLES) {
      return raw as LanguageCode;
    }
  } catch {
    // Ignore storage error
  }
  return 'en';
}

export function saveLanguage(code: LanguageCode): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, code);
  } catch {
    // Ignore storage error
  }
}

export function loadLargeTextMode(): boolean {
  try {
    return localStorage.getItem(LARGE_TEXT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveLargeTextMode(enabled: boolean): void {
  try {
    localStorage.setItem(LARGE_TEXT_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage error
  }
}
