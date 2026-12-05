import {
  AlertTriangle,
  FileAudio,
  Info,
  Loader2,
  Lock,
  Mic,
  ShieldAlert,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { analyzeVoiceApi } from '../lib/api';
import type { LanguageCode, TranslationBundle } from '../lib/i18n';
import type { AnalysisReport } from '../types/scam';
import { RiskReportView } from './RiskReportView';

interface VoiceScannerSectionProps {
  language: LanguageCode;
  t: TranslationBundle;
  urlscanConfigured?: boolean | null;
  onScanComplete: (report: AnalysisReport, meta: { saveExcerpt: boolean; rawExcerpt: string }) => void;
  onOpenBeforeYouPay: () => void;
  onInspectExtractedUrl?: (url: string) => void;
}

const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
const MAX_RECORD_SECONDS = 110;

const ALLOWED_EXTENSION_MIMES: Record<string, string> = {
  mp3: 'audio/mp3',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  webm: 'audio/webm',
  aac: 'audio/aac',
  flac: 'audio/flac',
};

const ALLOWED_BASE_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
  'audio/webm',
  'audio/flac',
  'video/webm',
]);

function inferMimeFromFile(file: File): string | null {
  const rawBase = (file.type || '').split(';')[0].trim().toLowerCase();
  if (rawBase && ALLOWED_BASE_MIMES.has(rawBase)) {
    return rawBase;
  }
  const ext = file.name.split('.').pop()?.trim().toLowerCase() || '';
  return ALLOWED_EXTENSION_MIMES[ext] || null;
}

function pickSupportedRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  return candidates.find((c) => MediaRecorder.isTypeSupported(c));
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read audio file.'));
    reader.readAsDataURL(blob);
  });
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VoiceScannerSection({
  language,
  t,
  urlscanConfigured,
  onScanComplete,
  onOpenBeforeYouPay,
  onInspectExtractedUrl,
}: VoiceScannerSectionProps) {
  const [selectedBlob, setSelectedBlob] = useState<Blob | null>(null);
  const [selectedMime, setSelectedMime] = useState<string>('');
  const [selectedName, setSelectedName] = useState<string>('');
  const [audioSource, setAudioSource] = useState<'uploaded_file' | 'microphone_recording'>(
    'uploaded_file'
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [micConsentChecked, setMicConsentChecked] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<AnalysisReport | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  useEffect(() => {
    if (!selectedBlob) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedBlob);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedBlob]);

  const clearSelectedAudio = () => {
    setSelectedBlob(null);
    setSelectedMime('');
    setSelectedName('');
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const detectedMime = inferMimeFromFile(file);
    if (!detectedMime) {
      setError(t.voiceScanner.badFormatError);
      e.target.value = '';
      return;
    }

    if (file.size < 256) {
      setError(t.voiceScanner.emptyAudioError);
      e.target.value = '';
      return;
    }

    if (file.size > MAX_AUDIO_BYTES) {
      setError(t.voiceScanner.fileTooLargeError);
      e.target.value = '';
      return;
    }

    setSelectedBlob(file);
    setSelectedMime(detectedMime);
    setSelectedName(file.name);
    setAudioSource('uploaded_file');
  };

  const stopRecordingInternal = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
    setIsRecording(false);
  };

  const handleStartRecording = async () => {
    setError(null);
    if (!micConsentChecked) {
      setError(t.voiceScanner.micPermissionPrompt);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function' ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError(t.voiceScanner.micUnsupported);
      return;
    }

    clearSelectedAudio();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const mime = pickSupportedRecorderMime();
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);

      recordedChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        mediaStreamRef.current = null;

        const actualMime =
          (recorder.mimeType || mime || 'audio/webm').split(';')[0].trim().toLowerCase();
        const blob = new Blob(recordedChunksRef.current, { type: actualMime });

        if (blob.size < 256) {
          setError(t.voiceScanner.emptyAudioError);
          return;
        }
        if (blob.size > MAX_AUDIO_BYTES) {
          setError(t.voiceScanner.fileTooLargeError);
          return;
        }

        setSelectedBlob(blob);
        setSelectedMime(actualMime);
        setSelectedName(`Recorded Audio (${formatDuration(recordingSeconds)})`);
        setAudioSource('microphone_recording');
      };

      recorder.start(500);
      setRecordingSeconds(0);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORD_SECONDS) {
            stopRecordingInternal();
          }
          return next;
        });
      }, 1000);
    } catch {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
        mediaStreamRef.current = null;
      }
      setIsRecording(false);
      setError(t.voiceScanner.micDenied);
    }
  };

  const handleAnalyzeAudio = async () => {
    setError(null);
    if (!selectedBlob) {
      setError(t.voiceScanner.emptyAudioError);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError(t.scanner.offlineError);
      return;
    }

    setLoading(true);
    try {
      const base64Audio = await blobToBase64(selectedBlob);
      const result = await analyzeVoiceApi({
        audioBase64: base64Audio,
        mimeType: selectedMime || 'audio/wav',
        audioSource,
        language,
      });
      setReport(result);
      onScanComplete(result, { saveExcerpt: false, rawExcerpt: '' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to transcribe and analyze this audio clip right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (report) {
    return (
      <div className="mx-auto max-w-5xl">
        <RiskReportView
          report={report}
          originalText={report.voiceDetails?.transcript || ''}
          language={language}
          t={t}
          urlscanConfigured={urlscanConfigured}
          onBackToScanner={() => {
            setReport(null);
            setError(null);
          }}
          onOpenBeforeYouPay={onOpenBeforeYouPay}
          onInspectExtractedUrl={onInspectExtractedUrl}
          onReportUpdated={(updated) => {
            setReport(updated);
            onScanComplete(updated, { saveExcerpt: false, rawExcerpt: '' });
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Transparency */}
      <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 sm:p-8 space-y-5">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-base font-bold text-[#D4A843]">
            <FileAudio className="h-5 w-5" aria-hidden="true" />
            <span>{t.voiceScanner.kicker}</span>
          </div>
          <h2 className="text-xl font-bold text-[#FAF8F4] sm:text-2xl">{t.voiceScanner.heading}</h2>
          <p className="text-base leading-relaxed text-[#CBD3DF]">{t.voiceScanner.subtitle}</p>
        </div>

        {/* Monitoring Scope & Identity Non-Claim Notice */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4 flex items-start gap-3">
            <Info className="h-5 w-5 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-[#E2E8F0] leading-relaxed">{t.voiceScanner.noMonitorNotice}</p>
          </div>
          <div className="rounded-xl border border-amber-400/40 bg-amber-950/25 p-4 flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-amber-100 leading-relaxed">
              {t.voiceScanner.identityDisclaimer}
            </p>
          </div>
        </div>

        {/* Two Input Panels: File Upload & Microphone */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Option 1: Upload Audio Recording */}
          <div className="rounded-xl border border-[#FAF8F4]/20 bg-[#0B1220] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-[#FAF8F4] flex items-center gap-2">
                <Upload className="h-5 w-5 text-[#D4A843]" aria-hidden="true" />
                <span>{t.voiceScanner.uploadTitle}</span>
              </h3>
              <p className="text-sm text-[#CBD3DF] leading-relaxed">{t.voiceScanner.uploadHint}</p>
              <p className="text-xs text-[#A3AEBE]">{t.voiceScanner.supportedFormats}</p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                id="voice-file-input"
                type="file"
                accept=".mp3,.wav,.m4a,.ogg,.webm,.aac,.flac,audio/*"
                onChange={handleFileChange}
                disabled={isRecording || loading}
                className="sr-only"
              />
              <label
                htmlFor="voice-file-input"
                className={`inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#D4A843]/70 bg-[#142038] px-5 py-3.5 text-base font-bold text-[#FAF8F4] hover:border-[#D4A843] hover:bg-[#192846] min-h-[52px] ${
                  isRecording || loading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <FileAudio className="h-5 w-5 text-[#D4A843]" aria-hidden="true" />
                <span>{t.voiceScanner.chooseFileBtn}</span>
              </label>
            </div>
          </div>

          {/* Option 2: Microphone Recording With Explicit Permission */}
          <div className="rounded-xl border border-[#FAF8F4]/20 bg-[#0B1220] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-[#FAF8F4] flex items-center gap-2">
                <Mic className="h-5 w-5 text-[#D4A843]" aria-hidden="true" />
                <span>{t.voiceScanner.micTitle}</span>
              </h3>
              <p className="text-sm text-[#CBD3DF] leading-relaxed">
                {t.voiceScanner.micPermissionPrompt}
              </p>

              <label className="flex items-start gap-3 text-sm text-[#FAF8F4] cursor-pointer select-none rounded-lg border border-[#FAF8F4]/12 bg-[#111B2E] p-3">
                <input
                  type="checkbox"
                  checked={micConsentChecked}
                  disabled={isRecording || loading}
                  onChange={(e) => {
                    setMicConsentChecked(e.target.checked);
                    setError(null);
                  }}
                  className="mt-0.5 h-5 w-5 rounded border-[#FAF8F4]/30 bg-[#0B1220] accent-[#D4A843]"
                />
                <span>{t.voiceScanner.micAgreeCheckbox}</span>
              </label>
            </div>

            {!isRecording ? (
              <button
                type="button"
                disabled={!micConsentChecked || loading}
                onClick={() => void handleStartRecording()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#FAF8F4]/30 bg-[#162238] px-5 py-3.5 text-base font-bold text-[#FAF8F4] hover:border-[#D4A843] disabled:opacity-45 min-h-[52px] cursor-pointer"
              >
                <Mic className="h-5 w-5 text-[#D4A843]" aria-hidden="true" />
                <span>{t.voiceScanner.micStartBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecordingInternal}
                className="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border-2 border-red-400 bg-red-600/30 px-5 py-3.5 text-base font-bold text-red-100 hover:bg-red-600/45 min-h-[52px] cursor-pointer"
              >
                <Square className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>
                  {t.voiceScanner.micStopBtn} ({formatDuration(recordingSeconds)})
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Live Recording Status */}
        {isRecording && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-4 rounded-xl border border-red-400/60 bg-red-950/35 px-4 py-3.5 text-base font-semibold text-red-100"
          >
            <div className="flex items-center gap-2.5">
              <span className="h-3 w-3 rounded-full bg-red-400 animate-pulse" aria-hidden="true" />
              <span>{t.voiceScanner.micRecordingLabel}</span>
            </div>
            <span className="font-mono tabular-nums">{formatDuration(recordingSeconds)}</span>
          </div>
        )}

        {/* Audio Preview & Submit */}
        {selectedBlob && previewUrl && !isRecording && (
          <div className="rounded-xl border border-[#D4A843]/50 bg-[#152036] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[#E5BE5E]">{t.voiceScanner.previewLabel}</p>
                <p className="text-base font-semibold text-[#FAF8F4] break-all">
                  {selectedName} · {(selectedBlob.size / 1024).toFixed(0)} KB
                </p>
              </div>
              <button
                type="button"
                onClick={clearSelectedAudio}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#FAF8F4]/25 px-4 py-2.5 text-sm font-semibold text-[#FAF8F4] hover:border-red-400 hover:text-red-200 disabled:opacity-50 min-h-[44px] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>{t.voiceScanner.discardBtn}</span>
              </button>
            </div>

            <audio controls src={previewUrl} className="w-full" />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-400/50 bg-red-950/45 px-4 py-3.5 text-base text-red-100"
          >
            <AlertTriangle className="h-5 w-5 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Privacy Footer & Primary Analyze CTA */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#FAF8F4]/12">
          <div className="flex items-center gap-2 text-sm text-[#CBD3DF] max-w-xl">
            <Lock className="h-4 w-4 text-[#D4A843] shrink-0" aria-hidden="true" />
            <span>{t.voiceScanner.privacyGuarantee}</span>
          </div>

          <button
            type="button"
            disabled={!selectedBlob || isRecording || loading}
            onClick={() => void handleAnalyzeAudio()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4A843] px-7 py-4 text-lg font-bold text-[#0B1220] hover:bg-[#E5BE5E] disabled:opacity-50 min-h-[54px] min-w-[240px] cursor-pointer"
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : (
              <FileAudio className="h-5 w-5" aria-hidden="true" />
            )}
            <span>{loading ? t.voiceScanner.checkingVoiceBtn : t.voiceScanner.checkVoiceBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
