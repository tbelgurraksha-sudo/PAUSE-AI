import { AlertTriangle, Link2, Loader2, Lock, SearchCheck, ShieldOff, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { analyzeUrlApi } from '../lib/api';
import { TEST_EXAMPLES } from '../lib/examples';
import type { LanguageCode, TranslationBundle } from '../lib/i18n';
import type { AnalysisReport } from '../types/scam';
import { RiskReportView } from './RiskReportView';

interface UrlScannerSectionProps {
  prefilledUrl?: string;
  language: LanguageCode;
  t: TranslationBundle;
  urlscanConfigured?: boolean | null;
  onScanComplete: (report: AnalysisReport, meta: { saveExcerpt: boolean; rawExcerpt: string }) => void;
  onOpenBeforeYouPay: () => void;
  embedded?: boolean;
}

export function UrlScannerSection({
  prefilledUrl,
  language,
  t,
  urlscanConfigured,
  onScanComplete,
  onOpenBeforeYouPay,
  embedded = false,
}: UrlScannerSectionProps) {
  const [urlInput, setUrlInput] = useState(prefilledUrl || '');
  const [externalConsent, setExternalConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);

  useEffect(() => {
    if (prefilledUrl) {
      setUrlInput(prefilledUrl);
      setReport(null);
      setError(null);
    }
  }, [prefilledUrl]);

  const urlExamples = TEST_EXAMPLES.filter((ex) => ex.mode === 'url');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError(t.urlScanner.emptyError);
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError(t.scanner.offlineError);
      return;
    }

    setLoading(true);
    try {
      const result = await analyzeUrlApi(
        trimmed,
        language,
        urlscanConfigured === false ? false : externalConsent
      );
      setReport(result);
      onScanComplete(result, { saveExcerpt: false, rawExcerpt: '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check that link right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      aria-labelledby="url-scanner-heading"
      className={embedded ? 'mx-auto max-w-6xl px-4 sm:px-6' : 'mx-auto max-w-5xl space-y-8'}
    >
      <div
        className={
          embedded
            ? 'rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 sm:p-8 space-y-6'
            : 'space-y-8'
        }
      >
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-2 text-base font-bold text-[#D4A843]">
            <Link2 className="h-5 w-5" aria-hidden="true" />
            <span>{t.urlScanner.kicker}</span>
          </div>
          <h2
            id="url-scanner-heading"
            className="text-2xl font-bold tracking-tight text-[#FAF8F4] sm:text-3xl"
          >
            {t.urlScanner.heading}
          </h2>
          <p className="text-base leading-relaxed text-[#CBD3DF]">{t.urlScanner.subtitle}</p>
        </div>

        {report ? (
          <RiskReportView
            report={report}
            language={language}
            t={t}
            urlscanConfigured={urlscanConfigured}
            onBackToScanner={() => {
              setReport(null);
              setError(null);
            }}
            onOpenBeforeYouPay={onOpenBeforeYouPay}
            onReportUpdated={(updated) => setReport(updated)}
          />
        ) : (
          <form
            onSubmit={handleSubmit}
            aria-busy={loading}
            className={
              embedded
                ? 'space-y-5'
                : 'rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 sm:p-8 space-y-6'
            }
          >
            <div className="space-y-2.5">
              <label htmlFor="dedicated-url-input" className="block text-base font-semibold text-[#FAF8F4]">
                {t.urlScanner.inputLabel}
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <input
                    id="dedicated-url-input"
                    type="text"
                    dir="ltr"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder={t.urlScanner.inputPlaceholder}
                    className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] px-4 py-4 pr-12 font-mono text-base text-[#FAF8F4] placeholder:text-[#6E7A8E] focus:border-[#D4A843] focus:outline-none min-h-[54px]"
                  />
                  {urlInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setUrlInput('');
                        setError(null);
                      }}
                      aria-label={t.scanner.clearBtn}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#A3AEBE] hover:text-[#FAF8F4] min-h-[42px] min-w-[42px] flex items-center justify-center cursor-pointer"
                    >
                      <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4A843] px-7 py-4 text-lg font-bold text-[#0B1220] transition-colors hover:bg-[#E5BE5E] disabled:opacity-60 min-h-[54px] sm:min-w-[220px] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {loading ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <SearchCheck className="h-5 w-5" aria-hidden="true" />
                  )}
                  <span>{loading ? t.urlScanner.scanningBtn : t.urlScanner.scanBtn}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium text-[#CBD3DF]">{t.urlScanner.sampleLabel}</p>
              <div className="flex flex-wrap gap-2">
                {urlExamples.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      setUrlInput(ex.content);
                      setError(null);
                    }}
                    className="rounded-xl border border-[#FAF8F4]/20 bg-[#0B1220] px-3.5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:border-[#D4A843] min-h-[44px] cursor-pointer"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4 space-y-2">
              <label
                className={`flex items-start gap-3 select-none ${
                  urlscanConfigured === false ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  checked={urlscanConfigured === false ? false : externalConsent}
                  disabled={urlscanConfigured === false || loading}
                  onChange={(e) => setExternalConsent(e.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-[#FAF8F4]/30 bg-[#111B2E] accent-[#D4A843]"
                />
                <span className="space-y-1">
                  <span className="block text-sm sm:text-base font-semibold text-[#FAF8F4]">
                    {t.urlScanner.consentLabel}
                  </span>
                  <span className="block text-xs sm:text-sm text-[#CBD3DF]">
                    {urlscanConfigured === false
                      ? t.urlScanner.consentServerUnavailable
                      : t.urlScanner.consentHint}
                  </span>
                </span>
              </label>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-400/50 bg-red-950/45 px-4 py-3.5 text-base text-red-100"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-red-300" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 border-t border-[#FAF8F4]/12 pt-5 md:grid-cols-12">
              <div className="md:col-span-7 space-y-2">
                <p className="text-sm font-bold text-[#FAF8F4]">{t.urlScanner.checksTitle}</p>
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 text-sm text-[#CBD3DF]">
                  {t.urlScanner.checksList.map((area) => (
                    <li key={area}>· {area}</li>
                  ))}
                </ul>
              </div>
              <div className="md:col-span-5 flex flex-col justify-center gap-2 rounded-xl border border-[#FAF8F4]/12 bg-[#0B1220] p-4 text-sm text-[#CBD3DF]">
                <div className="flex items-center gap-2 font-bold text-[#E5BE5E]">
                  <ShieldOff className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{t.urlScanner.safetyBoxTitle}</span>
                </div>
                <p className="leading-relaxed">{t.urlScanner.safetyBoxBody}</p>
                <div className="flex items-center gap-1.5 text-xs text-[#A3AEBE]">
                  <Lock className="h-3.5 w-3.5 text-[#D4A843]" aria-hidden="true" />
                  <span>{t.urlScanner.nonClickableNote}</span>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
