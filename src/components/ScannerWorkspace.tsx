import { Brain, Link2, Loader2, Lock, Mail, MessageSquareWarning, Mic, SearchCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { analyzeMessageApi, analyzeUrlApi } from '../lib/api';
import { TEST_EXAMPLES } from '../lib/examples';
import type { LanguageCode, TranslationBundle } from '../lib/i18n';
import type { AnalysisReport, ScanMode } from '../types/scam';
import { RiskReportView } from './RiskReportView';
import { VoiceScannerSection } from './VoiceScannerSection';

interface ScannerWorkspaceProps {
  initialMode: ScanMode;
  prefilledUrl?: string;
  resetKey?: number;
  language: LanguageCode;
  t: TranslationBundle;
  urlscanConfigured?: boolean | null;
  onScanComplete: (report: AnalysisReport, meta: { saveExcerpt: boolean; rawExcerpt: string }) => void;
  onOpenBeforeYouPay: () => void;
}

export function ScannerWorkspace({
  initialMode,
  prefilledUrl,
  resetKey,
  language,
  t,
  urlscanConfigured,
  onScanComplete,
  onOpenBeforeYouPay,
}: ScannerWorkspaceProps) {
  const [mode, setMode] = useState<ScanMode>(initialMode);
  const [text, setText] = useState('');
  const [sender, setSender] = useState('');
  const [subject, setSubject] = useState('');
  const [urlInput, setUrlInput] = useState(prefilledUrl || '');
  const [externalUrlConsent, setExternalUrlConsent] = useState(false);
  const [saveExcerptLocally, setSaveExcerptLocally] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<AnalysisReport | null>(null);
  const [analyzedTextSnapshot, setAnalyzedTextSnapshot] = useState('');

  const modeTabs: { id: ScanMode; label: string; Icon: typeof MessageSquareWarning }[] = [
    { id: 'message', label: t.scanner.tabMessage, Icon: MessageSquareWarning },
    { id: 'email', label: t.scanner.tabEmail, Icon: Mail },
    { id: 'voice', label: t.scanner.tabVoice, Icon: Mic },
    { id: 'url', label: t.scanner.tabUrl, Icon: Link2 },
    { id: 'manipulation', label: t.scanner.tabManipulation, Icon: Brain },
  ];

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (resetKey !== undefined) {
      setActiveReport(null);
      setError(null);
    }
  }, [resetKey]);

  useEffect(() => {
    if (prefilledUrl) {
      setUrlInput(prefilledUrl);
      setMode('url');
      setActiveReport(null);
    }
  }, [prefilledUrl]);

  const matchingExamples = TEST_EXAMPLES.filter((ex) =>
    mode === 'url'
      ? ex.mode === 'url'
      : ex.mode === mode || (mode === 'message' && ex.mode === 'manipulation')
  );

  const handleLoadExample = (exampleId: string) => {
    const found = TEST_EXAMPLES.find((e) => e.id === exampleId);
    if (!found) return;
    setError(null);
    setActiveReport(null);
    if (found.mode === 'url') {
      setUrlInput(found.content);
    } else {
      setText(found.content);
      setSender(found.sender || '');
      setSubject(found.subject || '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError(t.scanner.offlineError);
      return;
    }

    setLoading(true);

    try {
      if (mode === 'url') {
        if (!urlInput.trim()) {
          throw new Error(t.urlScanner.emptyError);
        }
        const report = await analyzeUrlApi(
          urlInput.trim(),
          language,
          urlscanConfigured === false ? false : externalUrlConsent
        );
        setActiveReport(report);
        setAnalyzedTextSnapshot('');
        onScanComplete(report, { saveExcerpt: false, rawExcerpt: '' });
      } else if (mode === 'message' || mode === 'email' || mode === 'manipulation') {
        if (!text.trim()) {
          throw new Error(t.scanner.emptyMessageError);
        }
        const report = await analyzeMessageApi({
          text: text.trim(),
          mode,
          language,
          sender: mode === 'email' ? sender.trim() : undefined,
          subject: mode === 'email' ? subject.trim() : undefined,
        });
        setActiveReport(report);
        setAnalyzedTextSnapshot(text.trim());
        onScanComplete(report, {
          saveExcerpt: saveExcerptLocally,
          rawExcerpt: text.trim(),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleInspectExtractedUrl = (extractedUrl: string) => {
    setMode('url');
    setUrlInput(extractedUrl);
    setActiveReport(null);
    setError(null);
  };

  if (activeReport) {
    return (
      <div className="mx-auto max-w-5xl">
        <RiskReportView
          report={activeReport}
          originalText={analyzedTextSnapshot}
          language={language}
          t={t}
          urlscanConfigured={urlscanConfigured}
          onBackToScanner={() => {
            setActiveReport(null);
            setError(null);
          }}
          onOpenBeforeYouPay={onOpenBeforeYouPay}
          onInspectExtractedUrl={handleInspectExtractedUrl}
          onReportUpdated={(updated) => setActiveReport(updated)}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 sm:space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-[#FAF8F4] sm:text-3xl">{t.scanner.title}</h1>
        <p className="text-base sm:text-lg text-[#CBD3DF]">{t.scanner.subtitle}</p>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-2 sm:grid-cols-5">
        {modeTabs.map(({ id, label, Icon }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMode(id);
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl px-3 py-3.5 text-sm sm:text-base font-bold transition-colors min-h-[50px] cursor-pointer ${
                active
                  ? 'bg-[#D4A843] text-[#0B1220]'
                  : 'text-[#CBD3DF] hover:bg-[#162238] hover:text-[#FAF8F4]'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {mode === 'voice' ? (
        <VoiceScannerSection
          language={language}
          t={t}
          urlscanConfigured={urlscanConfigured}
          onScanComplete={onScanComplete}
          onOpenBeforeYouPay={onOpenBeforeYouPay}
          onInspectExtractedUrl={handleInspectExtractedUrl}
        />
      ) : (
        <form
          onSubmit={handleSubmit}
          aria-busy={loading}
          className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 sm:p-8 space-y-6"
        >
        <div>
          <h2 className="text-xl font-bold text-[#FAF8F4]">
            {mode === 'message' && t.scanner.messageHeading}
            {mode === 'email' && t.scanner.emailHeading}
            {mode === 'url' && t.urlScanner.heading}
            {mode === 'manipulation' && t.scanner.manipulationHeading}
          </h2>
          <p className="mt-1.5 text-base text-[#CBD3DF]">
            {mode === 'url' ? t.urlScanner.subtitle : t.scanner.messageHelp}
          </p>
        </div>

        {/* Test Examples Bar */}
        {matchingExamples.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-[#CBD3DF]">{t.scanner.samplePromptLabel}</p>
            <div className="flex flex-wrap gap-2">
              {matchingExamples.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => handleLoadExample(ex.id)}
                  className="rounded-xl border border-[#FAF8F4]/20 bg-[#0B1220] px-3.5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:border-[#D4A843] min-h-[44px] cursor-pointer"
                >
                  {ex.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'url' ? (
          <div className="space-y-4">
            <div className="space-y-2.5">
              <label htmlFor="url-input" className="block text-base font-semibold text-[#FAF8F4]">
                {t.urlScanner.inputLabel}
              </label>
              <input
                id="url-input"
                type="text"
                dir="ltr"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={t.urlScanner.inputPlaceholder}
                className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] px-4 py-4 font-mono text-base text-[#FAF8F4] placeholder:text-[#6E7A8E] focus:border-[#D4A843] focus:outline-none min-h-[54px]"
              />
              <p className="text-sm text-[#A3AEBE]">{t.urlScanner.safetyBoxBody}</p>
            </div>

            <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4">
              <label
                className={`flex items-start gap-3 select-none ${
                  urlscanConfigured === false ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  checked={urlscanConfigured === false ? false : externalUrlConsent}
                  disabled={urlscanConfigured === false || loading}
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
          </div>
        ) : (
          <div className="space-y-5">
            {mode === 'email' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="sender-input" className="block text-base font-semibold text-[#FAF8F4]">
                    {t.scanner.senderLabel}
                  </label>
                  <input
                    id="sender-input"
                    type="text"
                    value={sender}
                    onChange={(e) => setSender(e.target.value)}
                    placeholder={t.scanner.senderPlaceholder}
                    className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] px-4 py-3.5 text-base text-[#FAF8F4] placeholder:text-[#6E7A8E] focus:border-[#D4A843] focus:outline-none min-h-[50px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="subject-input" className="block text-base font-semibold text-[#FAF8F4]">
                    {t.scanner.subjectLabel}
                  </label>
                  <input
                    id="subject-input"
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={t.scanner.subjectPlaceholder}
                    className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] px-4 py-3.5 text-base text-[#FAF8F4] placeholder:text-[#6E7A8E] focus:border-[#D4A843] focus:outline-none min-h-[50px]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label htmlFor="message-input" className="block text-base font-semibold text-[#FAF8F4]">
                {t.scanner.bodyLabel}
              </label>
              <textarea
                id="message-input"
                rows={6}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t.scanner.bodyPlaceholder}
                className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] p-4 text-base sm:text-lg leading-relaxed text-[#FAF8F4] placeholder:text-[#6E7A8E] focus:border-[#D4A843] focus:outline-none"
              />
            </div>

            <label className="flex items-start gap-3 text-sm text-[#CBD3DF] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveExcerptLocally}
                onChange={(e) => setSaveExcerptLocally(e.target.checked)}
                className="mt-1 h-5 w-5 rounded border-[#FAF8F4]/30 bg-[#0B1220] accent-[#D4A843]"
              />
              <span>{t.scanner.saveExcerptLabel}</span>
            </label>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-400/50 bg-red-950/45 px-4 py-3.5 text-base text-red-100"
          >
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#FAF8F4]/12">
          <div className="flex items-center gap-2 text-sm text-[#CBD3DF]">
            <Lock className="h-4 w-4 text-[#D4A843] shrink-0" aria-hidden="true" />
            <span>{t.scanner.privacyFooter}</span>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            {(text || urlInput || sender || subject) && (
              <button
                type="button"
                onClick={() => {
                  setText('');
                  setSender('');
                  setSubject('');
                  setUrlInput('');
                  setError(null);
                }}
                className="rounded-xl border border-[#FAF8F4]/25 px-5 py-3.5 text-base font-semibold text-[#FAF8F4] hover:border-[#D4A843] min-h-[52px] cursor-pointer"
              >
                {t.scanner.clearBtn}
              </button>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4A843] px-7 py-4 text-lg font-bold text-[#0B1220] transition-colors hover:bg-[#E5BE5E] disabled:opacity-60 min-h-[54px] min-w-[220px] cursor-pointer"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <SearchCheck className="h-5 w-5" aria-hidden="true" />
              )}
              <span>
                {loading
                  ? mode === 'url'
                    ? t.urlScanner.scanningBtn
                    : t.scanner.analyzingBtn
                  : mode === 'url'
                    ? t.urlScanner.scanBtn
                    : t.scanner.runCheckBtn}
              </span>
            </button>
          </div>
        </div>
      </form>
      )}
    </div>
  );
}
