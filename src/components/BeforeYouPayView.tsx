import {
  AlertOctagon,
  CheckCircle2,
  Hand,
  PhoneCall,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { getLanguageOption, type LanguageCode, type TranslationBundle } from '../lib/i18n';
import { EN_BUNDLE } from '../lib/i18n/en';
import { isSpeechSupported, speakText, stopSpeaking } from '../lib/speech';

interface QuestionMeta {
  id: string;
  dangerAnswer: 'yes' | 'no';
}

const QUESTION_META: QuestionMeta[] = [
  { id: 'urgency', dangerAnswer: 'yes' },
  { id: 'secrecy', dangerAnswer: 'yes' },
  { id: 'method', dangerAnswer: 'yes' },
  { id: 'initiated', dangerAnswer: 'no' },
  { id: 'too-good', dangerAnswer: 'yes' },
  { id: 'verified', dangerAnswer: 'no' },
];

type AnswerValue = 'yes' | 'no' | 'unsure';

interface BeforeYouPayViewProps {
  language: LanguageCode;
  t: TranslationBundle;
  onClose?: () => void;
  onOpenScanner?: () => void;
}

export function BeforeYouPayView({
  language,
  t,
  onClose,
  onOpenScanner,
}: BeforeYouPayViewProps) {
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const questions = QUESTION_META.map((meta, idx) => ({
    ...meta,
    question: t.beforeYouPay.questions[idx]?.question ?? '',
    explanation: t.beforeYouPay.questions[idx]?.explanation ?? '',
  }));

  const answeredCount = Object.keys(answers).length;
  const redFlags = questions.filter((q) => answers[q.id] === q.dangerAnswer);
  const unsureCount = questions.filter((q) => answers[q.id] === 'unsure').length;

  const setAnswer = (id: string, value: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [id]: value }));
  };

  let verdict: 'stop' | 'hold' | 'clear' | 'incomplete' = 'incomplete';
  if (redFlags.length >= 1) {
    verdict = 'stop';
  } else if (answeredCount === questions.length && unsureCount > 0) {
    verdict = 'hold';
  } else if (answeredCount === questions.length) {
    verdict = 'clear';
  }

  const langOption = getLanguageOption(language);

  const handleToggleVerdictSpeech = () => {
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

    const speechParts: string[] = [];
    const englishParts: string[] = [];
    if (verdict === 'stop') {
      speechParts.push(
        t.beforeYouPay.verdictStopTitle,
        t.beforeYouPay.verdictStopBody,
        ...redFlags.map((f) => f.explanation),
        t.beforeYouPay.verdictStopAdvice,
        t.beforeYouPay.indiaHelplineStop
      );
      englishParts.push(
        EN_BUNDLE.beforeYouPay.verdictStopTitle,
        EN_BUNDLE.beforeYouPay.verdictStopBody,
        EN_BUNDLE.beforeYouPay.verdictStopAdvice,
        EN_BUNDLE.beforeYouPay.indiaHelplineStop
      );
    } else if (verdict === 'hold') {
      speechParts.push(t.beforeYouPay.verdictHoldTitle, t.beforeYouPay.verdictHoldBody);
      englishParts.push(
        EN_BUNDLE.beforeYouPay.verdictHoldTitle,
        EN_BUNDLE.beforeYouPay.verdictHoldBody
      );
    } else if (verdict === 'clear') {
      speechParts.push(t.beforeYouPay.verdictClearTitle, t.beforeYouPay.verdictClearBody);
      englishParts.push(
        EN_BUNDLE.beforeYouPay.verdictClearTitle,
        EN_BUNDLE.beforeYouPay.verdictClearBody
      );
    } else {
      speechParts.push(t.beforeYouPay.heading, t.beforeYouPay.subtitle);
      englishParts.push(EN_BUNDLE.beforeYouPay.heading, EN_BUNDLE.beforeYouPay.subtitle);
    }

    const started = speakText(speechParts.join(' '), langOption.speechLocale, {
      fallbackEnglishText: language !== 'en' ? englishParts.join(' ') : undefined,
      onStart: () => setIsSpeaking(true),
      onFallbackToEnglish: () => setSpeechNotice(t.report.speechEnglishFallback),
      onEnd: () => setIsSpeaking(false),
      onError: () => {
        setIsSpeaking(false);
        setSpeechNotice(t.report.speechUnsupported);
      },
    });
    if (started) setIsSpeaking(true);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#FAF8F4]/15 pb-6">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-base font-bold text-[#D4A843]">
            <Hand className="h-5 w-5" aria-hidden="true" />
            <span>{t.beforeYouPay.kicker}</span>
          </div>
          <h1 className="text-2xl font-bold text-[#FAF8F4] sm:text-3xl">{t.beforeYouPay.heading}</h1>
          <p className="text-base sm:text-lg text-[#CBD3DF]">{t.beforeYouPay.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleToggleVerdictSpeech}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-base font-bold min-h-[48px] cursor-pointer ${
              isSpeaking
                ? 'border-2 border-red-400 bg-red-500/25 text-red-100'
                : 'bg-[#D4A843] text-[#0B1220] hover:bg-[#E5BE5E]'
            }`}
          >
            {isSpeaking ? (
              <>
                <VolumeX className="h-5 w-5" aria-hidden="true" />
                <span>{t.beforeYouPay.stopReadingBtn}</span>
              </>
            ) : (
              <>
                <Volume2 className="h-5 w-5" aria-hidden="true" />
                <span>{t.beforeYouPay.readAloudBtn}</span>
              </>
            )}
          </button>

          {answeredCount > 0 && (
            <button
              type="button"
              onClick={() => setAnswers({})}
              className="inline-flex items-center gap-2 rounded-xl border border-[#FAF8F4]/25 px-4 py-3 text-base font-semibold text-[#FAF8F4] hover:border-[#D4A843] min-h-[48px] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>{t.beforeYouPay.resetBtn}</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#182640] px-4 py-3 text-base font-semibold text-[#FAF8F4] hover:bg-[#223354] min-h-[48px] cursor-pointer"
            >
              {t.beforeYouPay.backBtn}
            </button>
          )}
        </div>
      </div>

      {speechNotice && (
        <div
          role="status"
          className="rounded-xl border border-[#D4A843]/45 bg-[#19243A] px-4 py-3 text-sm sm:text-base text-[#E5BE5E]"
        >
          {speechNotice}
        </div>
      )}

      {/* Live Verdict Banner */}
      {verdict === 'stop' && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-red-400 bg-red-950/55 p-6 space-y-3"
        >
          <div className="flex items-center gap-2.5 text-red-200 font-bold text-xl">
            <AlertOctagon className="h-7 w-7 shrink-0" aria-hidden="true" />
            <span>{t.beforeYouPay.verdictStopTitle}</span>
          </div>
          <p className="text-base sm:text-lg text-[#FAF8F4] leading-relaxed">
            {t.beforeYouPay.verdictStopBody}
          </p>
          <ul className="space-y-2 text-base text-red-100 pt-1">
            {redFlags.map((flag) => (
              <li key={flag.id}>· {flag.explanation}</li>
            ))}
          </ul>
          <div className="pt-2 space-y-2">
            <div className="flex flex-wrap items-center gap-3 text-base font-medium text-[#FAF8F4]">
              <PhoneCall className="h-5 w-5 text-[#D4A843] shrink-0" aria-hidden="true" />
              <span>{t.beforeYouPay.verdictStopAdvice}</span>
            </div>
            <p className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220]/70 px-4 py-3 text-sm sm:text-base font-semibold text-[#E5BE5E]">
              {t.beforeYouPay.indiaHelplineStop}
            </p>
          </div>
        </div>
      )}

      {verdict === 'hold' && (
        <div className="rounded-2xl border-2 border-amber-400/60 bg-amber-950/35 p-6 space-y-2">
          <div className="flex items-center gap-2.5 text-amber-200 font-bold text-xl">
            <ShieldAlert className="h-7 w-7 shrink-0" aria-hidden="true" />
            <span>{t.beforeYouPay.verdictHoldTitle}</span>
          </div>
          <p className="text-base sm:text-lg text-[#FAF8F4]">{t.beforeYouPay.verdictHoldBody}</p>
        </div>
      )}

      {verdict === 'clear' && (
        <div className="rounded-2xl border-2 border-emerald-400/50 bg-emerald-950/25 p-6 space-y-2">
          <div className="flex items-center gap-2.5 text-emerald-200 font-bold text-xl">
            <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
            <span>{t.beforeYouPay.verdictClearTitle}</span>
          </div>
          <p className="text-base sm:text-lg text-[#FAF8F4]">{t.beforeYouPay.verdictClearBody}</p>
        </div>
      )}

      {/* Checklist Questions */}
      <div className="space-y-4">
        {questions.map((q, index) => {
          const current = answers[q.id];
          const isFlagged = current === q.dangerAnswer;
          return (
            <div
              key={q.id}
              className={`rounded-2xl border-2 p-5 sm:p-6 transition-colors ${
                isFlagged
                  ? 'border-red-400/60 bg-red-950/25'
                  : 'border-[#FAF8F4]/15 bg-[#111B2E]'
              }`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5 max-w-xl">
                  <p className="text-sm font-mono font-bold text-[#D4A843] tabular-nums">
                    {t.beforeYouPay.questionPrefix} {index + 1} / {questions.length}
                  </p>
                  <h2 className="text-lg font-bold text-[#FAF8F4] leading-snug">{q.question}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {(['yes', 'no', 'unsure'] as const).map((option) => {
                    const selected = current === option;
                    const label =
                      option === 'yes'
                        ? t.beforeYouPay.yesBtn
                        : option === 'no'
                          ? t.beforeYouPay.noBtn
                          : t.beforeYouPay.unsureBtn;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setAnswer(q.id, option)}
                        className={`rounded-xl border-2 px-5 py-3 text-base font-bold transition-colors min-h-[50px] min-w-[88px] cursor-pointer ${
                          selected
                            ? option === q.dangerAnswer
                              ? 'border-red-400 bg-red-500/25 text-red-100'
                              : 'border-[#D4A843] bg-[#D4A843] text-[#0B1220]'
                            : 'border-[#FAF8F4]/25 bg-[#0B1220] text-[#FAF8F4] hover:border-[#D4A843]/70'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {onOpenScanner && (
        <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-base text-[#E2E8F0]">{t.beforeYouPay.footerPrompt}</p>
          <button
            type="button"
            onClick={onOpenScanner}
            className="rounded-xl bg-[#D4A843] px-6 py-3.5 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] min-h-[50px] cursor-pointer"
          >
            {t.beforeYouPay.footerBtn}
          </button>
        </div>
      )}
    </div>
  );
}
