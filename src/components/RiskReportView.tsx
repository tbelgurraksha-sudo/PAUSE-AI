import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Hand,
  HelpCircle,
  Info,
  Loader2,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { analyzeUrlApi, analyzeVoiceApi, checkUrlScanStatusApi } from '../lib/api';
import { getLanguageOption, type LanguageCode, type TranslationBundle } from '../lib/i18n';
import { EN_BUNDLE } from '../lib/i18n/en';
import { isSpeechSupported, speakText, stopSpeaking } from '../lib/speech';
import type { AnalysisReport, EvidenceItem, RiskLevel, UrlScanInfo } from '../types/scam';

interface RiskReportViewProps {
  report: AnalysisReport;
  originalText?: string;
  language: LanguageCode;
  t: TranslationBundle;
  urlscanConfigured?: boolean | null;
  onBackToScanner: () => void;
  onOpenBeforeYouPay: () => void;
  onInspectExtractedUrl?: (url: string) => void;
  onReportUpdated?: (updated: AnalysisReport) => void;
}

function getRiskVisuals(level: RiskLevel, t: TranslationBundle) {
  switch (level) {
    case 'Critical Scam':
      return {
        border: 'border-red-400/60',
        bg: 'bg-red-950/45',
        text: 'text-red-200',
        bar: 'bg-red-500',
        Icon: AlertOctagon,
        label: t.report.riskLevels.critical,
        headline: t.report.riskHeadlines.critical,
      };
    case 'High Risk':
      return {
        border: 'border-orange-400/60',
        bg: 'bg-orange-950/40',
        text: 'text-orange-200',
        bar: 'bg-orange-500',
        Icon: ShieldAlert,
        label: t.report.riskLevels.high,
        headline: t.report.riskHeadlines.high,
      };
    case 'Suspicious':
      return {
        border: 'border-amber-400/55',
        bg: 'bg-amber-950/35',
        text: 'text-amber-200',
        bar: 'bg-amber-400',
        Icon: AlertTriangle,
        label: t.report.riskLevels.suspicious,
        headline: t.report.riskHeadlines.suspicious,
      };
    case 'Caution':
      return {
        border: 'border-[#D4A843]/55',
        bg: 'bg-[#19243A]',
        text: 'text-[#E5BE5E]',
        bar: 'bg-[#D4A843]',
        Icon: Info,
        label: t.report.riskLevels.caution,
        headline: t.report.riskHeadlines.caution,
      };
    case 'Unverified':
      return {
        border: 'border-[#D4A843]/60',
        bg: 'bg-[#19243A]',
        text: 'text-[#E5BE5E]',
        bar: 'bg-[#D4A843]',
        Icon: HelpCircle,
        label: t.report.riskLevels.unverified,
        headline: t.report.riskHeadlines.unverified,
      };
    case 'Low Risk':
    default:
      return {
        border: 'border-emerald-400/45',
        bg: 'bg-emerald-950/25',
        text: 'text-emerald-200',
        bar: 'bg-emerald-500',
        Icon: ShieldCheck,
        label: t.report.riskLevels.low,
        headline: t.report.riskHeadlines.low,
      };
  }
}

function HighlightedTextPreview({ text, evidence }: { text: string; evidence: EvidenceItem[] }) {
  const quotes = Array.from(
    new Set(
      evidence
        .map((e) => e.quote.trim())
        .filter((q) => q.length >= 3 && q.length <= 260)
    )
  )
    .sort((a, b) => b.length - a.length)
    .slice(0, 12);

  if (quotes.length === 0) {
    return <p className="whitespace-pre-wrap text-base leading-relaxed text-[#E2E8F0]">{text}</p>;
  }

  const escaped = quotes.map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts = text.split(regex);

  return (
    <p className="whitespace-pre-wrap text-base leading-relaxed text-[#E2E8F0]">
      {parts.map((part, idx) => {
        const isMatch = quotes.some((q) => q.toLowerCase() === part.toLowerCase());
        if (!isMatch) {
          return <Fragment key={idx}>{part}</Fragment>;
        }
        return (
          <mark
            key={idx}
            className="rounded bg-[#D4A843]/25 px-1 py-0.5 font-semibold text-[#FAF8F4] underline decoration-[#D4A843] decoration-2 underline-offset-2"
          >
            {part}
          </mark>
        );
      })}
    </p>
  );
}

export function RiskReportView({
  report,
  originalText,
  language,
  t,
  urlscanConfigured,
  onBackToScanner,
  onOpenBeforeYouPay,
  onInspectExtractedUrl,
  onReportUpdated,
}: RiskReportViewProps) {
  const [urlscanState, setUrlscanState] = useState<UrlScanInfo | undefined>(report.urlDetails?.urlscan);
  const [checkingUrlScan, setCheckingUrlScan] = useState(false);
  const [runningConsentScan, setRunningConsentScan] = useState(false);
  const [urlScanPollError, setUrlScanPollError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  const [isEditingTranscript, setIsEditingTranscript] = useState(false);
  const [editedTranscript, setEditedTranscript] = useState(report.voiceDetails?.transcript || '');
  const [recheckingTranscript, setRecheckingTranscript] = useState(false);
  const [transcriptRecheckError, setTranscriptRecheckError] = useState<string | null>(null);

  useEffect(() => {
    setUrlscanState(report.urlDetails?.urlscan);
    setEditedTranscript(report.voiceDetails?.transcript || '');
    setIsEditingTranscript(false);
    setTranscriptRecheckError(null);
  }, [report.id, report.urlDetails?.urlscan, report.voiceDetails?.transcript]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const visual = getRiskVisuals(report.riskLevel, t);
  const StatusIcon = visual.Icon;
  const langOption = getLanguageOption(language);
  const isDangerVerdict =
    report.riskLevel === 'Critical Scam' ||
    report.riskLevel === 'High Risk' ||
    report.riskLevel === 'Suspicious' ||
    report.score >= 55;
  const isUnverifiedUrl =
    report.mode === 'url' &&
    (report.riskLevel === 'Unverified' ||
      (urlscanState?.status !== 'verified_clean' && urlscanState?.status !== 'malicious'));

  const tacticBars = [
    { label: t.report.tacticLabels.fear, value: report.tactics.fear },
    { label: t.report.tacticLabels.threats, value: report.tactics.threats },
    { label: t.report.tacticLabels.urgency, value: report.tactics.urgency },
    { label: t.report.tacticLabels.authority, value: report.tactics.authority },
    { label: t.report.tacticLabels.secrecy, value: report.tactics.secrecy },
    { label: t.report.tacticLabels.financial, value: report.tactics.financialPressure },
  ];

  const handleToggleReadAloud = () => {
    setSpeechNotice(null);
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }

    if (!isSpeechSupported()) {
      setSpeechNotice(t.report.speechUnsupported);
      return;
    }

    const parts: string[] = [
      `${visual.label}. ${t.report.riskScoreLabel}: ${report.score} / 100.`,
      isDangerVerdict
        ? report.mode === 'url'
          ? t.report.urlDangerWarning
          : t.report.scamOtpWarning
        : visual.headline,
      report.explanation,
      ...report.recommendations,
    ].filter(Boolean);

    const englishVisual = getRiskVisuals(report.riskLevel, EN_BUNDLE);
    const englishParts: string[] = [
      `${englishVisual.label}. ${EN_BUNDLE.report.riskScoreLabel}: ${report.score} out of 100.`,
      isDangerVerdict
        ? report.mode === 'url'
          ? EN_BUNDLE.report.urlDangerWarning
          : EN_BUNDLE.report.scamOtpWarning
        : englishVisual.headline,
      ...(report.aiStatus === 'error' || report.translationFallback
        ? [report.explanation, ...report.recommendations]
        : [EN_BUNDLE.footer.notice]),
    ].filter(Boolean);

    const started = speakText(parts.join(' '), langOption.speechLocale, {
      fallbackEnglishText: language !== 'en' ? englishParts.join(' ') : undefined,
      onStart: () => setIsSpeaking(true),
      onFallbackToEnglish: () => setSpeechNotice(t.report.speechEnglishFallback),
      onEnd: () => setIsSpeaking(false),
      onError: () => {
        setIsSpeaking(false);
        setSpeechNotice(t.report.speechUnsupported);
      },
    });
    if (started) {
      setIsSpeaking(true);
    }
  };

  const handleConsentPrivateUrlScan = async () => {
    if (!report.urlDetails?.normalizedUrl) return;
    setRunningConsentScan(true);
    setUrlScanPollError(null);
    try {
      const updatedReport = await analyzeUrlApi(report.urlDetails.normalizedUrl, language, true);
      setUrlscanState(updatedReport.urlDetails?.urlscan);
      onReportUpdated?.(updatedReport);
    } catch (err) {
      setUrlScanPollError(err instanceof Error ? err.message : 'Unable to run private URLScan right now.');
    } finally {
      setRunningConsentScan(false);
    }
  };

  const handleRefreshUrlScan = async () => {
    if (!urlscanState?.scanId) return;
    setCheckingUrlScan(true);
    setUrlScanPollError(null);
    try {
      const updated = await checkUrlScanStatusApi(urlscanState.scanId);
      setUrlscanState(updated);
      if (onReportUpdated && report.urlDetails) {
        const nextLevel: RiskLevel =
          updated.status === 'malicious'
            ? 'Critical Scam'
            : updated.status === 'verified_clean' && report.score < 25
              ? 'Low Risk'
              : updated.status === 'pending' || updated.status === 'unavailable'
                ? report.score < 32
                  ? 'Unverified'
                  : report.riskLevel
                : report.riskLevel;
        onReportUpdated({
          ...report,
          riskLevel: nextLevel,
          urlDetails: {
            ...report.urlDetails,
            urlscan: updated,
          },
        });
      }
    } catch (err) {
      setUrlScanPollError(err instanceof Error ? err.message : 'Unable to refresh status.');
    } finally {
      setCheckingUrlScan(false);
    }
  };

  const handleRecheckTranscript = async () => {
    const trimmed = editedTranscript.trim();
    if (!trimmed) {
      setTranscriptRecheckError(t.scanner.emptyMessageError);
      return;
    }
    setRecheckingTranscript(true);
    setTranscriptRecheckError(null);
    try {
      const updated = await analyzeVoiceApi({
        transcriptText: trimmed,
        language,
        mimeType: report.voiceDetails?.mimeType,
        audioSource: 'transcript_recheck',
      });
      setIsEditingTranscript(false);
      onReportUpdated?.(updated);
    } catch (err) {
      setTranscriptRecheckError(
        err instanceof Error ? err.message : 'Unable to re-check transcript right now.'
      );
    } finally {
      setRecheckingTranscript(false);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Top Action Bar: Back & Read Aloud */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            stopSpeaking();
            setIsSpeaking(false);
            onBackToScanner();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-[#FAF8F4]/25 bg-[#111B2E] px-5 py-3 text-base font-semibold text-[#FAF8F4] hover:border-[#D4A843] min-h-[48px] cursor-pointer"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          <span>{t.report.backBtn}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleReadAloud}
          className={`inline-flex items-center gap-2.5 rounded-xl px-5 py-3 text-base font-bold transition-colors min-h-[50px] cursor-pointer ${
            isSpeaking
              ? 'bg-red-500/25 border-2 border-red-400 text-red-100'
              : 'bg-[#D4A843] text-[#0B1220] hover:bg-[#E5BE5E]'
          }`}
        >
          {isSpeaking ? (
            <>
              <VolumeX className="h-5 w-5" aria-hidden="true" />
              <span>{t.report.stopReadingBtn}</span>
            </>
          ) : (
            <>
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              <span>{t.report.readAloudBtn}</span>
            </>
          )}
        </button>
      </div>

      {speechNotice && (
        <div
          role="status"
          className="rounded-xl border border-[#D4A843]/45 bg-[#19243A] px-4 py-3 text-sm sm:text-base text-[#E5BE5E]"
        >
          {speechNotice}
        </div>
      )}

      {/* Clear Translation Fallback Notice (when non-English selected and Gemini unavailable) */}
      {(report.translationFallback || (language !== 'en' && report.aiStatus === 'error')) && (
        <div
          role="status"
          className="rounded-xl border border-[#D4A843]/50 bg-[#19243A] p-4 sm:p-5 text-base text-[#FAF8F4]"
        >
          <p className="font-semibold text-[#E5BE5E]">{t.report.translationFallbackBanner}</p>
        </div>
      )}

      {/* Honest Fallback Notice if Smart AI Check was unavailable */}
      {report.aiStatus === 'error' && (
        <div
          role="alert"
          className="rounded-xl border border-amber-400/50 bg-amber-950/35 p-4 sm:p-5 text-base text-amber-100"
        >
          <p className="font-bold text-amber-200">{t.report.aiUnavailableTitle}</p>
          <p className="mt-1 text-amber-100/90">{t.report.aiUnavailableBody}</p>
        </div>
      )}

      {/* Explicit UNVERIFIED Website Warning Callout */}
      {isUnverifiedUrl && !isDangerVerdict && (
        <div
          role="status"
          className="rounded-2xl border-2 border-[#D4A843]/70 bg-[#19243A] p-5 sm:p-6 flex items-start gap-4"
        >
          <HelpCircle className="h-7 w-7 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <p className="text-lg font-bold tracking-wide text-[#E5BE5E]">
              {t.report.unverifiedBadge}
            </p>
            <p className="text-base text-[#FAF8F4] leading-relaxed">
              {t.report.unverifiedExplain}
            </p>
          </div>
        </div>
      )}

      {/* High-Contrast Elderly-Friendly Scam Warning Callout */}
      {isDangerVerdict && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-red-400 bg-red-950/55 p-5 sm:p-6 flex items-start gap-4"
        >
          <AlertOctagon className="h-8 w-8 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
          <p className="text-lg sm:text-xl font-bold leading-snug text-[#FAF8F4]">
            {report.mode === 'url' ? t.report.urlDangerWarning : t.report.scamOtpWarning}
          </p>
        </div>
      )}

      {/* Primary Verdict Summary */}
      <section className={`rounded-2xl border-2 ${visual.border} ${visual.bg} p-6 sm:p-8`}>
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-3 max-w-2xl">
            <div className={`inline-flex flex-wrap items-center gap-2 text-base font-bold ${visual.text}`}>
              <StatusIcon className="h-6 w-6" aria-hidden="true" />
              <span>{visual.label}</span>
              {report.riskLevel === 'Unverified' && (
                <span className="rounded border border-[#D4A843]/60 bg-[#0B1220] px-2 py-0.5 font-mono text-xs uppercase text-[#E5BE5E]">
                  {t.report.unverifiedBadge}
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span>{report.category}</span>
            </div>
            <h2 className="text-2xl font-bold text-[#FAF8F4] sm:text-3xl leading-snug">
              {visual.headline}
            </h2>
            <p className="text-base sm:text-lg leading-relaxed text-[#FAF8F4]/95">
              {report.explanation}
            </p>
          </div>

          <div className="shrink-0 rounded-2xl border border-[#FAF8F4]/20 bg-[#0B1220]/85 px-6 py-5 text-center min-w-[170px]">
            <p className="text-sm font-semibold text-[#CBD3DF]">{t.report.riskScoreLabel}</p>
            <p className={`mt-1 font-mono text-4xl font-bold tabular-nums ${visual.text}`}>
              {report.score}
              <span className="text-lg text-[#A3AEBE]">/100</span>
            </p>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#FAF8F4]/15">
              <div
                className={`h-full ${visual.bar}`}
                style={{ width: `${Math.max(4, report.score)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* BEFORE YOU PAY Intervention Callout */}
      {report.shouldTriggerPaymentPause && (
        <section className="rounded-2xl border-2 border-[#D4A843] bg-[#172238] p-6 sm:p-7">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-base font-bold text-[#E5BE5E]">
                <Hand className="h-6 w-6" aria-hidden="true" />
                <span>{t.report.beforeYouPayTitle}</span>
              </div>
              <p className="text-base leading-relaxed text-[#E2E8F0]">
                {t.report.beforeYouPayBody}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenBeforeYouPay}
              className="shrink-0 rounded-xl bg-[#D4A843] px-6 py-4 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] min-h-[52px] cursor-pointer whitespace-nowrap"
            >
              {t.report.beforeYouPayBtn}
            </button>
          </div>
        </section>
      )}

      {/* Voice Scam Transcript Verification, Confidence & Non-Identification Disclaimer */}
      {report.mode === 'voice' && report.voiceDetails && (
        <section className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 sm:p-7 space-y-5">
          {/* Caller Identity Non-Claim Banner */}
          <div className="rounded-xl border border-amber-400/45 bg-amber-950/30 p-4 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm sm:text-base text-amber-100 leading-relaxed">
              {report.voiceDetails.identityDisclaimer || t.report.voiceIdentityWarning}
            </p>
          </div>

          {/* Confidence & Spoken Language Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4 space-y-1">
              <p className="text-sm text-[#A3AEBE]">{t.report.voiceConfidenceLabel}</p>
              <p className="text-base font-bold text-[#E5BE5E]">
                {report.voiceDetails.confidence === 'High' && t.report.voiceConfidenceHigh}
                {report.voiceDetails.confidence === 'Medium' && t.report.voiceConfidenceMedium}
                {report.voiceDetails.confidence === 'Low' && t.report.voiceConfidenceLow}
              </p>
              <p className="text-sm text-[#CBD3DF] leading-relaxed">
                {report.voiceDetails.uncertaintyReason}
              </p>
            </div>

            <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4 space-y-1">
              <p className="text-sm text-[#A3AEBE]">{t.report.voiceLanguageLabel}</p>
              <p className="text-base font-bold text-[#FAF8F4]">
                {report.voiceDetails.detectedSpokenLanguage || 'Detected Speech'}
              </p>
              <p className="text-sm text-[#CBD3DF] leading-relaxed">
                {t.report.voiceTranscriptVerifyNote}
              </p>
            </div>
          </div>

          {/* Transcript Box & Verification Edit */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xl font-bold text-[#FAF8F4]">{t.report.voiceTranscriptTitle}</h3>
              {!report.voiceDetails.transcriptOmittedForPrivacy &&
                report.voiceDetails.transcript &&
                !isEditingTranscript && (
                  <button
                    type="button"
                    onClick={() => setIsEditingTranscript(true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] px-4 py-2.5 text-sm font-semibold text-[#FAF8F4] hover:border-[#D4A843] min-h-[44px] cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4 text-[#D4A843]" aria-hidden="true" />
                    <span>{t.report.voiceTranscriptEditBtn}</span>
                  </button>
                )}
            </div>

            {report.voiceDetails.transcriptOmittedForPrivacy ? (
              <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4 text-sm sm:text-base text-[#CBD3DF]">
                {t.report.voiceTranscriptOmitted}
              </div>
            ) : isEditingTranscript ? (
              <div className="space-y-3">
                <textarea
                  rows={5}
                  value={editedTranscript}
                  onChange={(e) => setEditedTranscript(e.target.value)}
                  disabled={recheckingTranscript}
                  className="w-full rounded-xl border border-[#D4A843]/60 bg-[#0B1220] p-4 text-base leading-relaxed text-[#FAF8F4] focus:outline-none"
                />
                {transcriptRecheckError && (
                  <p role="alert" className="text-sm text-red-300">
                    {transcriptRecheckError}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={recheckingTranscript}
                    onClick={() => void handleRecheckTranscript()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#D4A843] px-5 py-3 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] disabled:opacity-60 min-h-[48px] cursor-pointer"
                  >
                    {recheckingTranscript && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>{t.report.voiceTranscriptRecheckBtn}</span>
                  </button>
                  <button
                    type="button"
                    disabled={recheckingTranscript}
                    onClick={() => {
                      setEditedTranscript(report.voiceDetails?.transcript || '');
                      setIsEditingTranscript(false);
                      setTranscriptRecheckError(null);
                    }}
                    className="rounded-xl border border-[#FAF8F4]/25 px-4 py-3 text-base font-semibold text-[#FAF8F4] hover:border-[#D4A843] min-h-[48px] cursor-pointer"
                  >
                    {t.report.voiceTranscriptCancelBtn}
                  </button>
                </div>
              </div>
            ) : report.voiceDetails.transcript ? (
              <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4 sm:p-5 space-y-2">
                <p className="text-xs text-[#D4A843]">{t.report.highlightedNote}</p>
                <HighlightedTextPreview
                  text={report.voiceDetails.transcript}
                  evidence={report.evidence}
                />
              </div>
            ) : null}
          </div>
        </section>
      )}

      {/* URL Safety Details (Never clickable!) */}
      {report.urlDetails && (
        <section className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-xl font-bold text-[#FAF8F4]">{t.report.safeLinkTitle}</h3>
            <span className="text-sm font-medium text-[#D4A843]">{t.report.safeLinkNote}</span>
          </div>

          <div
            dir="ltr"
            className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4 font-mono text-base text-[#FAF8F4] break-all select-all"
          >
            {report.urlDetails.defangedUrl}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-base">
            <div>
              <p className="text-sm text-[#A3AEBE]">{t.report.websiteNameLabel}</p>
              <p dir="ltr" className="mt-1 font-mono text-[#FAF8F4] break-all">
                {report.urlDetails.hostname}
              </p>
            </div>
            <div>
              <p className="text-sm text-[#A3AEBE]">{t.report.connectionLabel}</p>
              <p className="mt-1 text-[#FAF8F4]">
                {report.urlDetails.protocol === 'https:' ? t.report.httpsText : t.report.httpText}
              </p>
            </div>
            <div>
              <p className="text-sm text-[#A3AEBE]">{t.report.externalCheckLabel}</p>
              <p className="mt-1 text-[#FAF8F4]">
                {urlscanState?.status === 'verified_clean' && t.report.externalVerifiedClean}
                {urlscanState?.status === 'malicious' && t.report.externalFlagged}
                {urlscanState?.status === 'pending' && t.report.externalPending}
                {urlscanState?.status === 'unavailable' &&
                  urlscanState?.reason === 'consent_not_given' &&
                  t.report.externalConsentNotGiven}
                {(!urlscanState ||
                  (urlscanState.status === 'unavailable' &&
                    urlscanState.reason !== 'consent_not_given')) &&
                  t.report.externalUnavailable}
              </p>
            </div>
          </div>

          {urlscanState?.verdictSummary && (
            <p className="text-sm text-[#CBD3DF] leading-relaxed">{urlscanState.verdictSummary}</p>
          )}

          {urlscanState?.reason === 'consent_not_given' && urlscanConfigured === true && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleConsentPrivateUrlScan()}
                disabled={runningConsentScan}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4A843]/60 bg-[#172238] px-5 py-3 text-base font-semibold text-[#FAF8F4] hover:bg-[#1E2C47] disabled:opacity-60 min-h-[48px] cursor-pointer"
              >
                <RefreshCw
                  className={`h-4 w-4 ${runningConsentScan ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {runningConsentScan
                    ? t.report.runningPrivateUrlScanBtn
                    : t.report.consentRunUrlScanBtn}
                </span>
              </button>
              {urlScanPollError && <span className="text-sm text-amber-300">{urlScanPollError}</span>}
            </div>
          )}

          {urlscanState?.status === 'pending' && urlscanState.scanId && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleRefreshUrlScan}
                disabled={checkingUrlScan}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D4A843]/60 bg-[#172238] px-5 py-3 text-base font-semibold text-[#FAF8F4] hover:bg-[#1E2C47] disabled:opacity-60 min-h-[48px] cursor-pointer"
              >
                <RefreshCw
                  className={`h-4 w-4 ${checkingUrlScan ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {checkingUrlScan ? t.report.checkingStatusBtn : t.report.refreshUrlStatusBtn}
                </span>
              </button>
              {urlScanPollError && <span className="text-sm text-amber-300">{urlScanPollError}</span>}
            </div>
          )}
        </section>
      )}

      {/* Extracted URLs inside Messages/Emails */}
      {report.extractedUrls && report.extractedUrls.length > 0 && (
        <section className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 space-y-3">
          <h3 className="text-xl font-bold text-[#FAF8F4]">{t.report.linksInsideTitle}</h3>
          <p className="text-base text-[#CBD3DF]">{t.report.linksInsideNote}</p>
          <ul className="space-y-3">
            {report.extractedUrls.map((rawUrl) => {
              const safeDefanged = rawUrl
                .replace(/^https:\/\//i, 'hxxps://')
                .replace(/^http:\/\//i, 'hxxp://')
                .replace(/\./g, '[.]');
              return (
                <li
                  key={rawUrl}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] px-4 py-3.5"
                >
                  <span dir="ltr" className="font-mono text-sm text-[#E5BE5E] break-all">
                    {safeDefanged}
                  </span>
                  {onInspectExtractedUrl && (
                    <button
                      type="button"
                      onClick={() => onInspectExtractedUrl(rawUrl)}
                      className="rounded-xl border border-[#FAF8F4]/25 px-4 py-2.5 text-sm font-semibold text-[#FAF8F4] hover:border-[#D4A843] min-h-[44px] cursor-pointer whitespace-nowrap"
                    >
                      {t.report.inspectLinkBtn}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Clear Recommendations Right Up Front */}
      <section className="rounded-2xl border border-[#D4A843]/40 bg-[#111B2E] p-6 sm:p-7 space-y-4">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="h-6 w-6 text-[#D4A843]" aria-hidden="true" />
          <h3 className="text-xl font-bold text-[#FAF8F4]">{t.report.recommendationsTitle}</h3>
        </div>
        <ol className="space-y-3.5">
          {report.recommendations.map((rec, index) => (
            <li key={index} className="flex items-start gap-3 text-base sm:text-lg text-[#FAF8F4]">
              <span className="font-mono text-base font-bold text-[#D4A843] tabular-nums mt-0.5">
                {String(index + 1).padStart(2, '0')}.
              </span>
              <span className="leading-relaxed text-[#E2E8F0]">{rec}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Two-Column Breakdown: Pressure Tactics & Warning Signs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 space-y-5">
          <div>
            <h3 className="text-xl font-bold text-[#FAF8F4]">{t.report.pressureTitle}</h3>
            <p className="mt-2 text-base leading-relaxed text-[#CBD3DF]">
              {report.manipulationSummary}
            </p>
          </div>

          <div className="space-y-4 pt-2">
            {tacticBars.map((bar) => (
              <div key={bar.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#FAF8F4]">{bar.label}</span>
                  <span className="font-mono tabular-nums text-[#CBD3DF]">{bar.value}%</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B1220]">
                  <div
                    className={`h-full ${
                      bar.value >= 60
                        ? 'bg-red-400'
                        : bar.value >= 25
                          ? 'bg-[#D4A843]'
                          : 'bg-[#FAF8F4]/25'
                    }`}
                    style={{ width: `${Math.max(bar.value > 0 ? 6 : 0, bar.value)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 space-y-4">
          <h3 className="text-xl font-bold text-[#FAF8F4]">
            {t.report.evidenceTitle} ({report.evidence.length})
          </h3>

          {report.evidence.length === 0 ? (
            <p className="text-base text-[#CBD3DF] leading-relaxed">{t.report.noEvidenceText}</p>
          ) : (
            <ul className="divide-y divide-[#FAF8F4]/15">
              {report.evidence.map((item, idx) => (
                <li key={`${item.quote}-${idx}`} className="py-4 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-bold text-[#E5BE5E]">{item.tactic}</span>
                  </div>
                  <p
                    dir="ltr"
                    className="font-mono text-sm text-[#FAF8F4] bg-[#0B1220] rounded-lg px-3 py-2 inline-block break-all"
                  >
                    &ldquo;{item.quote}&rdquo;
                  </p>
                  <p className="text-base text-[#E2E8F0] leading-relaxed">{item.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Indian Cybercrime Helpline (1930 & cybercrime.gov.in) Guidance */}
      {(isDangerVerdict || report.shouldTriggerPaymentPause || report.mode === 'voice') && (
        <section className="rounded-2xl border border-red-400/40 bg-red-950/25 p-5 sm:p-6 flex items-start gap-3.5">
          <PhoneCall className="h-6 w-6 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-[#FAF8F4]">{t.report.indiaHelpTitle}</h3>
            <p className="text-base text-[#E2E8F0] leading-relaxed">{t.report.indiaHelpBody}</p>
          </div>
        </section>
      )}

      {/* Highlighted Submission Preview */}
      {originalText && report.mode !== 'url' && report.mode !== 'voice' && (
        <section className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 space-y-3">
          <h3 className="text-xl font-bold text-[#FAF8F4]">{t.report.highlightedTitle}</h3>
          <p className="text-sm text-[#CBD3DF]">{t.report.highlightedNote}</p>
          <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4 sm:p-5">
            <HighlightedTextPreview text={originalText} evidence={report.evidence} />
          </div>
        </section>
      )}
    </div>
  );
}
