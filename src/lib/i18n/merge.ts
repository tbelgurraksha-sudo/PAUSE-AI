import { EN_BUNDLE } from './en';
import type { TranslationBundle } from './types';

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<U>
    : T[K] extends Record<string, unknown>
      ? DeepPartial<T[K]>
      : T[K];
};

export function mergeWithEn(partial: DeepPartial<TranslationBundle>): TranslationBundle {
  return {
    ...EN_BUNDLE,
    ...partial,
    nav: { ...EN_BUNDLE.nav, ...(partial.nav || {}) },
    home: { ...EN_BUNDLE.home, ...(partial.home || {}) },
    scanner: { ...EN_BUNDLE.scanner, ...(partial.scanner || {}) },
    voiceScanner: { ...EN_BUNDLE.voiceScanner, ...(partial.voiceScanner || {}) },
    urlScanner: { ...EN_BUNDLE.urlScanner, ...(partial.urlScanner || {}) },
    report: {
      ...EN_BUNDLE.report,
      ...(partial.report || {}),
      tacticLabels: { ...EN_BUNDLE.report.tacticLabels, ...(partial.report?.tacticLabels || {}) },
      riskLevels: { ...EN_BUNDLE.report.riskLevels, ...(partial.report?.riskLevels || {}) },
      riskHeadlines: { ...EN_BUNDLE.report.riskHeadlines, ...(partial.report?.riskHeadlines || {}) },
    },
    beforeYouPay: {
      ...EN_BUNDLE.beforeYouPay,
      ...(partial.beforeYouPay || {}),
      questions: partial.beforeYouPay?.questions ?? EN_BUNDLE.beforeYouPay.questions,
    },
    dashboard: { ...EN_BUNDLE.dashboard, ...(partial.dashboard || {}) },
    history: { ...EN_BUNDLE.history, ...(partial.history || {}) },
    awareness: { ...EN_BUNDLE.awareness, ...(partial.awareness || {}) },
    footer: { ...EN_BUNDLE.footer, ...(partial.footer || {}) },
    pwa: { ...EN_BUNDLE.pwa, ...(partial.pwa || {}) },
    shareTarget: { ...EN_BUNDLE.shareTarget, ...(partial.shareTarget || {}) },
  };
}
