import {
  ArrowRight,
  BookOpen,
  Brain,
  Check,
  Globe,
  Hand,
  Info,
  Link2,
  Lock,
  Mail,
  MessageSquareWarning,
  Mic,
  PhoneCall,
  ShieldCheck,
  Smartphone,
  Type as TypeIcon,
  Volume2,
  Wifi,
} from 'lucide-react';
import { useState } from 'react';
import { LANGUAGES, type LanguageCode, type TranslationBundle } from '../lib/i18n';
import type { AnalysisReport, ScanMode } from '../types/scam';
import { PWAInstallButton } from './PWAInstallButton';
import { UrlScannerSection } from './UrlScannerSection';

interface LandingPageProps {
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  largeText: boolean;
  onToggleLargeText: () => void;
  t: TranslationBundle;
  urlscanConfigured?: boolean | null;
  onOpenScanner: (mode: ScanMode) => void;
  onOpenUrlScanner: () => void;
  onOpenBeforeYouPay: () => void;
  onOpenAwareness: () => void;
  onScanComplete: (report: AnalysisReport, meta: { saveExcerpt: boolean; rawExcerpt: string }) => void;
}

export function LandingPage({
  language,
  onChangeLanguage,
  largeText,
  onToggleLargeText,
  t,
  urlscanConfigured,
  onOpenScanner,
  onOpenUrlScanner,
  onOpenBeforeYouPay,
  onOpenAwareness,
  onScanComplete,
}: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div className="space-y-14 sm:space-y-18 pb-16">
      {/* Calm Elderly-Friendly Home Screen */}
      <section className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 sm:pt-8 space-y-8">
        {/* Top Visible Language Selector & Large Text Control */}
        <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Globe className="h-6 w-6 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-bold text-[#FAF8F4] sm:text-xl">
                  {t.home.chooseLanguageTitle}
                </h2>
                <p className="text-sm text-[#CBD3DF]">{t.home.chooseLanguageHelp}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleLargeText}
              aria-pressed={largeText}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-base font-semibold transition-colors min-h-[48px] shrink-0 cursor-pointer ${
                largeText
                  ? 'border-[#D4A843] bg-[#D4A843] text-[#0B1220]'
                  : 'border-[#FAF8F4]/30 bg-[#0B1220] text-[#FAF8F4] hover:border-[#D4A843]'
              }`}
            >
              <TypeIcon className="h-5 w-5" aria-hidden="true" />
              <span>{largeText ? t.nav.largeTextOn : t.nav.largeTextOff}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {LANGUAGES.map((lang) => {
              const selected = language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => onChangeLanguage(lang.code)}
                  aria-pressed={selected}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition-colors min-h-[50px] cursor-pointer ${
                    selected
                      ? 'border-[#D4A843] bg-[#D4A843] text-[#0B1220]'
                      : 'border-[#FAF8F4]/20 bg-[#0B1220] text-[#FAF8F4] hover:border-[#D4A843]/70 hover:bg-[#162238]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-base font-bold leading-tight truncate">{lang.nativeName}</p>
                    <p
                      className={`text-xs truncate ${
                        selected ? 'text-[#0B1220]/80 font-medium' : 'text-[#A3AEBE]'
                      }`}
                    >
                      {lang.englishName}
                    </p>
                  </div>
                  {selected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Simple Headline + Two Huge Primary Options */}
        <div className="space-y-6">
          <div className="max-w-3xl space-y-3">
            <p className="text-base font-bold tracking-wide text-[#D4A843]">{t.home.badge}</p>
            <h1 className="text-[clamp(1.9rem,3.6vw,3rem)] font-bold leading-[1.18] tracking-tight text-[#FAF8F4]">
              {t.home.heroTitle}
            </h1>
            <p className="text-base sm:text-lg leading-relaxed text-[#E2E8F0]">
              {t.home.heroSubtitle}
            </p>
          </div>

          {/* Two Large Clear Options: Check a Message & Check a Website Link */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <button
              type="button"
              onClick={() => onOpenScanner('message')}
              className="group flex flex-col justify-between rounded-2xl border-2 border-[#D4A843] bg-[#142038] p-7 sm:p-8 text-left transition-colors hover:bg-[#192846] cursor-pointer min-h-[220px]"
            >
              <div className="space-y-3">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4A843] text-[#0B1220]">
                  <MessageSquareWarning className="h-7 w-7" aria-hidden="true" />
                </div>
                <h2 className="text-2xl font-bold text-[#FAF8F4]">
                  {t.home.primaryCheckMessageTitle}
                </h2>
                <p className="text-base leading-relaxed text-[#E2E8F0]">
                  {t.home.primaryCheckMessageDesc}
                </p>
              </div>
              <span className="mt-6 inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl bg-[#D4A843] px-6 py-4 text-lg font-bold text-[#0B1220] group-hover:bg-[#E5BE5E] min-h-[54px]">
                <span>{t.home.primaryCheckMessageBtn}</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenUrlScanner}
              className="group flex flex-col justify-between rounded-2xl border-2 border-[#FAF8F4]/30 bg-[#111B2E] p-7 sm:p-8 text-left transition-colors hover:border-[#D4A843] hover:bg-[#162238] cursor-pointer min-h-[220px]"
            >
              <div className="space-y-3">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#D4A843]/60 bg-[#0B1220] text-[#D4A843]">
                  <Link2 className="h-7 w-7" aria-hidden="true" />
                </div>
                <h2 className="text-2xl font-bold text-[#FAF8F4]">{t.home.primaryCheckUrlTitle}</h2>
                <p className="text-base leading-relaxed text-[#E2E8F0]">
                  {t.home.primaryCheckUrlDesc}
                </p>
              </div>
              <span className="mt-6 inline-flex w-full sm:w-auto items-center justify-center gap-2.5 rounded-xl bg-[#FAF8F4] px-6 py-4 text-lg font-bold text-[#0B1220] group-hover:bg-[#E5BE5E] min-h-[54px]">
                <span>{t.home.primaryCheckUrlBtn}</span>
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </span>
            </button>
          </div>

          {/* Dedicated Voice Call / Recording Scam Check Card */}
          <button
            type="button"
            onClick={() => onOpenScanner('voice')}
            className="w-full group flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between rounded-2xl border-2 border-[#D4A843]/65 bg-[#121D33] p-6 sm:p-7 text-left transition-colors hover:border-[#D4A843] hover:bg-[#16233D] cursor-pointer"
          >
            <div className="flex items-start gap-4 max-w-3xl">
              <div className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#D4A843]/60 bg-[#0B1220] text-[#D4A843]">
                <Mic className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-bold text-[#FAF8F4]">
                  {t.home.voiceCardTitle}
                </h2>
                <p className="text-base leading-relaxed text-[#E2E8F0]">{t.home.voiceCardDesc}</p>
              </div>
            </div>
            <span className="inline-flex w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-[#D4A843] bg-[#D4A843]/15 px-6 py-3.5 text-base font-bold text-[#E5BE5E] group-hover:bg-[#D4A843] group-hover:text-[#0B1220] min-h-[52px]">
              <span>{t.home.voiceCardBtn}</span>
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </span>
          </button>

          {/* Calm Before You Pay Bar + Visual Reassurance */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-[#D4A843]/40 bg-[#152036] p-6 sm:p-7 gap-4">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-base font-bold text-[#E5BE5E]">
                  <Hand className="h-5 w-5" aria-hidden="true" />
                  <span>{t.home.beforeYouPayTitle}</span>
                </div>
                <p className="text-base leading-relaxed text-[#E2E8F0]">{t.home.beforeYouPayDesc}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={onOpenBeforeYouPay}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#D4A843] bg-transparent px-5 py-3.5 text-base font-bold text-[#FAF8F4] hover:bg-[#D4A843] hover:text-[#0B1220] min-h-[52px] cursor-pointer"
                >
                  <span>{t.home.beforeYouPayBtn}</span>
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </button>
                <p className="inline-flex items-center gap-2 text-sm text-[#CBD3DF]">
                  <Lock className="h-4 w-4 text-[#D4A843] shrink-0" aria-hidden="true" />
                  <span>{t.home.privacyLine}</span>
                </p>
              </div>
            </div>

            <div className="lg:col-span-5 relative min-h-[210px] overflow-hidden rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E]">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_security_calm_1796450017503.jpg"
                  alt="Calm study desk with warm brass lamp"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[210px] flex-col items-center justify-center bg-[#111B2E] p-6 text-center">
                  <ShieldCheck className="h-10 w-10 text-[#D4A843] mb-2" aria-hidden="true" />
                  <p className="text-lg font-bold text-[#FAF8F4]">{t.brand}</p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/90 via-[#0B1220]/30 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-5">
                <p className="text-sm font-bold text-[#E5BE5E]">{t.brand}</p>
                <p className="text-base font-semibold text-[#FAF8F4]">{t.tagline}</p>
              </div>
            </div>
          </div>

          <PWAInstallButton t={t} variant="banner" />

          {/* Clear Monitoring Limitation + India 1930 Helpline Strip */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-5 flex items-start gap-3">
              <Info className="h-5 w-5 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#FAF8F4]">
                  {t.home.monitoringNoticeTitle}
                </h3>
                <p className="text-sm text-[#CBD3DF] leading-relaxed">
                  {t.home.monitoringNoticeBody}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-red-400/35 bg-red-950/20 p-5 flex items-start gap-3">
              <PhoneCall className="h-5 w-5 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#FAF8F4]">{t.home.indiaHelplineTitle}</h3>
                <p className="text-sm text-[#E2E8F0] leading-relaxed">
                  {t.home.indiaHelplineBody}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Embedded Dedicated URL Scanner */}
      <UrlScannerSection
        embedded
        language={language}
        t={t}
        urlscanConfigured={urlscanConfigured}
        onScanComplete={onScanComplete}
        onOpenBeforeYouPay={onOpenBeforeYouPay}
      />

      {/* Simple Extra Ways to Check */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="border-t border-[#FAF8F4]/12 pt-12 space-y-6">
          <div className="space-y-2 max-w-2xl">
            <h2 className="text-2xl font-bold text-[#FAF8F4] sm:text-3xl">
              {t.home.extraToolsTitle}
            </h2>
            <p className="text-base text-[#CBD3DF]">{t.home.extraToolsSubtitle}</p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <button
              type="button"
              onClick={() => onOpenScanner('email')}
              className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 text-left hover:border-[#D4A843] hover:bg-[#162238] cursor-pointer space-y-3 min-h-[180px]"
            >
              <Mail className="h-6 w-6 text-[#D4A843]" aria-hidden="true" />
              <h3 className="text-xl font-bold text-[#FAF8F4]">{t.home.emailCardTitle}</h3>
              <p className="text-base text-[#CBD3DF] leading-relaxed">{t.home.emailCardDesc}</p>
            </button>

            <button
              type="button"
              onClick={() => onOpenScanner('manipulation')}
              className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 text-left hover:border-[#D4A843] hover:bg-[#162238] cursor-pointer space-y-3 min-h-[180px]"
            >
              <Brain className="h-6 w-6 text-[#D4A843]" aria-hidden="true" />
              <h3 className="text-xl font-bold text-[#FAF8F4]">{t.home.manipulationCardTitle}</h3>
              <p className="text-base text-[#CBD3DF] leading-relaxed">
                {t.home.manipulationCardDesc}
              </p>
            </button>

            <button
              type="button"
              onClick={onOpenAwareness}
              className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 text-left hover:border-[#D4A843] hover:bg-[#162238] cursor-pointer space-y-3 min-h-[180px]"
            >
              <BookOpen className="h-6 w-6 text-[#D4A843]" aria-hidden="true" />
              <h3 className="text-xl font-bold text-[#FAF8F4]">{t.home.awarenessCardTitle}</h3>
              <p className="text-base text-[#CBD3DF] leading-relaxed">{t.home.awarenessCardDesc}</p>
            </button>
          </div>

          {/* Internet & Browser Compatibility Info */}
          <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 sm:p-7 space-y-4">
            <h3 className="text-xl font-bold text-[#FAF8F4]">{t.home.compatTitle}</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="flex items-start gap-3">
                <Wifi className="h-5 w-5 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm sm:text-base text-[#CBD3DF] leading-relaxed">
                  {t.home.compatInternet}
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Smartphone className="h-5 w-5 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm sm:text-base text-[#CBD3DF] leading-relaxed">
                  {t.home.compatBrowser}
                </p>
              </div>
              <div className="flex items-start gap-3">
                <Volume2 className="h-5 w-5 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm sm:text-base text-[#CBD3DF] leading-relaxed">
                  {t.home.compatSpeech}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
