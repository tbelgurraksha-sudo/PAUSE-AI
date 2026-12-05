import {
  AlertTriangle,
  ArrowLeft,
  Link2,
  Loader2,
  Lock,
  MessageSquareWarning,
  Share2,
  ShieldOff,
} from 'lucide-react';
import { useState } from 'react';
import { analyzeMessageApi, analyzeUrlApi } from '../lib/api';
import type { LanguageCode, TranslationBundle } from '../lib/i18n';
import type { SharedPayload } from '../lib/shareTarget';
import type { AnalysisReport } from '../types/scam';
import { RiskReportView } from './RiskReportView';

interface ShareConfirmViewProps {
  shared: SharedPayload;
  language: LanguageCode;
  t: TranslationBundle;
  urlscanConfigured?: boolean | null;
  onScanComplete: (report: AnalysisReport, meta: { saveExcerpt: boolean; rawExcerpt: string }) => void;
  onCancel: () => void;
  onOpenBeforeYouPay: () => void;
  onOpenManualUrl: (url: string) => void;
}

export function ShareConfirmView({
  shared,
  language,
  t,
  urlscanConfigured,
  onScanComplete,
  onCancel,
  onOpenBeforeYouPay,
  onOpenManualUrl,
}: ShareConfirmViewProps) {
  const [titleValue, setTitleValue] = useState(shared.title);
  const [textValue, setTextValue] = useState(shared.text);
  const [urlValue, setUrlValue] = useState(shared.url || shared.detectedSingleUrl || '');
  const [externalUrlConsent, setExternalUrlConsent] = useState(false);
  const [loadingMode, setLoadingMode] = useState<'message' | 'url' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);
  const [analyzedTextSnapshot, setAnalyzedTextSnapshot] = useState('');

  const combinedMessage = [titleValue.trim(), textValue.trim(), urlValue.trim()]
    .filter((part, idx, arr) => part.length > 0 && arr.indexOf(part) === idx)
    .join('\n\n');

  const hasMessage = combinedMessage.length > 0;
  const hasUrl = urlValue.trim().length > 0;
  const primaryIsUrl =
    hasUrl &&
    (!textValue.trim() ||
      textValue.trim() === urlValue.trim() ||
      /^(https?:\/\/|www\.)\S+$/i.test(textValue.trim()));

  const handleConfirmMessage = async () => {
    setError(null);
    if (!combinedMessage) {
      setError(t.shareTarget.emptyWarning);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError(t.scanner.offlineError);
      return;
    }

    setLoadingMode('message');
    try {
      const result = await analyzeMessageApi({
        text: combinedMessage,
        mode: 'message',
        language,
      });
      setReport(result);
      setAnalyzedTextSnapshot(combinedMessage);
      onScanComplete(result, { saveExcerpt: false, rawExcerpt: '' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to check right now. Please check your internet connection and try again.'
      );
    } finally {
      setLoadingMode(null);
    }
  };

  const handleConfirmUrl = async () => {
    setError(null);
    const trimmedUrl = urlValue.trim();
    if (!trimmedUrl) {
      setError(t.urlScanner.emptyError);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError(t.scanner.offlineError);
      return;
    }

    setLoadingMode('url');
    try {
      const result = await analyzeUrlApi(
        trimmedUrl,
        language,
        urlscanConfigured === false ? false : externalUrlConsent
      );
      setReport(result);
      setAnalyzedTextSnapshot('');
      onScanComplete(result, { saveExcerpt: false, rawExcerpt: '' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to check that link right now. Please check your internet connection and try again.'
      );
    } finally {
      setLoadingMode(null);
    }
  };

  if (report) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <RiskReportView
          report={report}
          originalText={analyzedTextSnapshot}
          language={language}
          t={t}
          urlscanConfigured={urlscanConfigured}
          onBackToScanner={onCancel}
          onOpenBeforeYouPay={onOpenBeforeYouPay}
          onInspectExtractedUrl={onOpenManualUrl}
          onReportUpdated={(updated) => setReport(updated)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={loadingMode !== null}
          className="inline-flex items-center gap-2 rounded-xl border border-[#FAF8F4]/25 bg-[#111B2E] px-5 py-3 text-base font-semibold text-[#FAF8F4] hover:border-[#D4A843] disabled:opacity-50 min-h-[48px] cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span>{t.shareTarget.cancelBtn}</span>
        </button>

        <div className="inline-flex items-center gap-2 text-base font-bold text-[#D4A843]">
          <Share2 className="h-5 w-5" aria-hidden="true" />
          <span>{t.shareTarget.badge}</span>
        </div>
      </div>

      <section
        aria-busy={loadingMode !== null}
        className="rounded-2xl border-2 border-[#D4A843]/60 bg-[#111B2E] p-6 sm:p-8 space-y-6"
      >
        <div className="space-y-2">
          {(hasMessage || hasUrl) && (
            <p className="inline-flex items-center gap-2 rounded-lg border border-[#D4A843]/50 bg-[#0B1220] px-3 py-1.5 text-xs sm:text-sm font-bold text-[#E5BE5E]">
              {primaryIsUrl ? (
                <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <MessageSquareWarning className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {primaryIsUrl
                  ? t.shareTarget.detectedUrlBadge
                  : t.shareTarget.detectedMessageBadge}
              </span>
            </p>
          )}
          <h1 className="text-2xl font-bold text-[#FAF8F4] sm:text-3xl">
            {t.shareTarget.heading}
          </h1>
          <p className="text-base sm:text-lg text-[#CBD3DF] leading-relaxed">
            {t.shareTarget.subtitle}
          </p>
        </div>

        {!hasMessage && !hasUrl && (
          <div
            role="alert"
            className="rounded-xl border border-amber-400/50 bg-amber-950/35 p-4 text-base text-amber-100"
          >
            {t.shareTarget.emptyWarning}
          </div>
        )}

        <div className="space-y-4">
          {titleValue && (
            <div className="space-y-1.5">
              <label htmlFor="shared-title-input" className="block text-sm font-semibold text-[#FAF8F4]">
                {t.shareTarget.titleLabel}
              </label>
              <input
                id="shared-title-input"
                type="text"
                value={titleValue}
                onChange={(e) => setTitleValue(e.target.value)}
                disabled={loadingMode !== null}
                className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] px-4 py-3 text-base text-[#FAF8F4] min-h-[48px]"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="shared-text-input" className="block text-base font-semibold text-[#FAF8F4]">
              {t.shareTarget.textLabel}
            </label>
            <textarea
              id="shared-text-input"
              rows={4}
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              disabled={loadingMode !== null}
              placeholder={t.scanner.bodyPlaceholder}
              className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] p-4 text-base leading-relaxed text-[#FAF8F4] placeholder:text-[#6E7A8E]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="shared-url-input" className="block text-base font-semibold text-[#FAF8F4]">
              {t.shareTarget.urlLabel}
            </label>
            <input
              id="shared-url-input"
              type="text"
              dir="ltr"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              disabled={loadingMode !== null}
              placeholder={t.urlScanner.inputPlaceholder}
              className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] px-4 py-3.5 font-mono text-base text-[#FAF8F4] placeholder:text-[#6E7A8E] min-h-[50px]"
            />
            <p className="inline-flex items-center gap-1.5 text-sm text-[#A3AEBE]">
              <ShieldOff className="h-4 w-4 text-[#D4A843] shrink-0" aria-hidden="true" />
              <span>{t.shareTarget.nonVisitNote}</span>
            </p>
          </div>

          {hasUrl && (
            <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4">
              <label
                className={`flex items-start gap-3 select-none ${
                  urlscanConfigured === false ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  checked={urlscanConfigured === false ? false : externalUrlConsent}
                  disabled={urlscanConfigured === false || loadingMode !== null}
                  onChange={(e) => setExternalUrlConsent(e.target.checked)}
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
          )}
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

        {loadingMode !== null && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-xl border border-[#D4A843]/50 bg-[#0B1220] px-4 py-3.5 text-base font-semibold text-[#E5BE5E]"
          >
            <Loader2 className="h-5 w-5 animate-spin shrink-0" aria-hidden="true" />
            <span>
              {loadingMode === 'url' ? t.urlScanner.scanningBtn : t.scanner.analyzingBtn}
            </span>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center pt-2 border-t border-[#FAF8F4]/12">
          {primaryIsUrl && hasUrl && (
            <button
              type="button"
              onClick={() => void handleConfirmUrl()}
              disabled={loadingMode !== null}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4A843] px-6 py-4 text-lg font-bold text-[#0B1220] hover:bg-[#E5BE5E] disabled:opacity-50 min-h-[54px] cursor-pointer"
            >
              {loadingMode === 'url' ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Link2 className="h-5 w-5" aria-hidden="true" />
              )}
              <span>
                {loadingMode === 'url'
                  ? t.urlScanner.scanningBtn
                  : t.shareTarget.checkAsUrlBtn}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleConfirmMessage()}
            disabled={!hasMessage || loadingMode !== null}
            className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-4 text-lg font-bold disabled:opacity-50 min-h-[54px] cursor-pointer ${
              primaryIsUrl
                ? 'border-2 border-[#FAF8F4]/30 bg-[#FAF8F4] text-[#0B1220] hover:bg-[#E5BE5E]'
                : 'bg-[#D4A843] text-[#0B1220] hover:bg-[#E5BE5E]'
            }`}
          >
            {loadingMode === 'message' ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <MessageSquareWarning className="h-5 w-5" aria-hidden="true" />
            )}
            <span>
              {loadingMode === 'message'
                ? t.scanner.analyzingBtn
                : t.shareTarget.checkAsMessageBtn}
            </span>
          </button>

          {!primaryIsUrl && hasUrl && (
            <button
              type="button"
              onClick={() => void handleConfirmUrl()}
              disabled={loadingMode !== null}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#FAF8F4]/30 bg-[#FAF8F4] px-6 py-4 text-lg font-bold text-[#0B1220] hover:bg-[#E5BE5E] disabled:opacity-50 min-h-[54px] cursor-pointer"
            >
              {loadingMode === 'url' ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <Link2 className="h-5 w-5" aria-hidden="true" />
              )}
              <span>
                {loadingMode === 'url'
                  ? t.urlScanner.scanningBtn
                  : t.shareTarget.checkAsUrlBtn}
              </span>
            </button>
          )}
        </div>

        <p className="inline-flex items-center gap-2 text-sm text-[#CBD3DF]">
          <Lock className="h-4 w-4 text-[#D4A843] shrink-0" aria-hidden="true" />
          <span>{t.shareTarget.privacyNote}</span>
        </p>
      </section>
    </div>
  );
}
