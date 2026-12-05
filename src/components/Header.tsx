import { Globe, Menu, ShieldCheck, Type as TypeIcon, X } from 'lucide-react';
import { useState } from 'react';
import { LANGUAGES, type LanguageCode, type TranslationBundle } from '../lib/i18n';
import { PWAInstallButton } from './PWAInstallButton';

export type AppRoute =
  | 'landing'
  | 'dashboard'
  | 'scanner'
  | 'voice-scanner'
  | 'url-scanner'
  | 'before-you-pay'
  | 'history'
  | 'awareness';

interface HeaderProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onStartQuickScan: () => void;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  largeText: boolean;
  onToggleLargeText: () => void;
  t: TranslationBundle;
}

export function Header({
  activeRoute,
  onNavigate,
  onStartQuickScan,
  language,
  onChangeLanguage,
  largeText,
  onToggleLargeText,
  t,
}: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: { id: AppRoute; label: string }[] = [
    { id: 'landing', label: t.nav.home },
    { id: 'scanner', label: t.nav.scanners },
    { id: 'voice-scanner', label: t.nav.voiceScanner },
    { id: 'url-scanner', label: t.nav.urlScanner },
    { id: 'before-you-pay', label: t.nav.beforeYouPay },
    { id: 'dashboard', label: t.nav.dashboard },
    { id: 'history', label: t.nav.history },
    { id: 'awareness', label: t.nav.awareness },
  ];

  const handleNav = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#FAF8F4]/15 bg-[#0B1220]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('landing')}
          className="flex items-center gap-2.5 text-left text-lg font-bold tracking-tight text-[#FAF8F4] whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
        >
          <ShieldCheck className="h-6 w-6 text-[#D4A843]" aria-hidden="true" />
          <span>{t.brand}</span>
        </button>

        {/* Zone 2: Navigation links (desktop) */}
        <nav className="hidden xl:flex items-center gap-4" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1.5 border-b-2 cursor-pointer ${
                  active
                    ? 'border-[#D4A843] text-[#FAF8F4]'
                    : 'border-transparent text-[#CBD3DF] hover:text-[#FAF8F4] hover:border-[#FAF8F4]/30'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language + Large Text + Install + Quick CTA + Mobile toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton t={t} variant="header" />

          <label className="sr-only" htmlFor="header-language-select">
            {t.nav.languageLabel}
          </label>
          <div className="relative hidden sm:flex items-center">
            <Globe
              className="pointer-events-none absolute left-2.5 h-4 w-4 text-[#D4A843]"
              aria-hidden="true"
            />
            <select
              id="header-language-select"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              aria-label={t.nav.languageLabel}
              className="rounded-lg border border-[#FAF8F4]/25 bg-[#111B2E] pl-8 pr-3 py-2 text-sm font-medium text-[#FAF8F4] hover:border-[#D4A843] min-h-[44px] cursor-pointer"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-[#0B1220] text-[#FAF8F4]">
                  {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onToggleLargeText}
            aria-pressed={largeText}
            aria-label={largeText ? t.nav.largeTextOn : t.nav.largeTextOff}
            title={t.nav.largeTextLabel}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors min-h-[44px] cursor-pointer whitespace-nowrap ${
              largeText
                ? 'border-[#D4A843] bg-[#D4A843]/20 text-[#E5BE5E]'
                : 'border-[#FAF8F4]/25 bg-[#111B2E] text-[#FAF8F4] hover:border-[#D4A843]'
            }`}
          >
            <TypeIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden md:inline">
              {largeText ? t.nav.largeTextOn : t.nav.largeTextOff}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onStartQuickScan();
            }}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#D4A843] px-4 py-2 text-sm font-semibold text-[#0B1220] transition-colors hover:bg-[#E5BE5E] whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
          >
            {t.nav.checkMessageBtn}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex xl:hidden items-center justify-center rounded-lg border border-[#FAF8F4]/25 p-2.5 text-[#FAF8F4] hover:bg-[#162238] min-h-[44px] min-w-[44px] cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="xl:hidden border-t border-[#FAF8F4]/15 bg-[#0F192D] px-4 py-4 space-y-3">
          {/* Mobile Language Selector */}
          <div className="space-y-1.5 pb-2 border-b border-[#FAF8F4]/10">
            <label htmlFor="mobile-language-select" className="block text-sm font-semibold text-[#D4A843]">
              {t.nav.languageLabel}
            </label>
            <select
              id="mobile-language-select"
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as LanguageCode)}
              className="w-full rounded-lg border border-[#FAF8F4]/25 bg-[#0B1220] px-4 py-3 text-base font-medium text-[#FAF8F4] min-h-[48px]"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-[#0B1220] text-[#FAF8F4]">
                  {lang.nativeName} ({lang.englishName})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`block w-full text-left rounded-lg px-4 py-3 text-base font-semibold transition-colors min-h-[48px] cursor-pointer ${
                    active
                      ? 'bg-[#182640] text-[#D4A843]'
                      : 'text-[#FAF8F4] hover:bg-[#162238]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onStartQuickScan();
            }}
            className="w-full rounded-lg bg-[#D4A843] px-4 py-3.5 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] min-h-[50px] cursor-pointer"
          >
            {t.nav.checkMessageBtn}
          </button>

          <PWAInstallButton t={t} variant="banner" />
        </div>
      )}
    </header>
  );
}
