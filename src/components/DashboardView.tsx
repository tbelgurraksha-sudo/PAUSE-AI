import { ArrowRight, Brain, Hand, History, Link2, Mail, MessageSquareWarning, Mic, ShieldCheck } from 'lucide-react';
import type { TranslationBundle } from '../lib/i18n';
import type { RiskLevel, ScanHistoryItem, ScanMode } from '../types/scam';

interface DashboardViewProps {
  history: ScanHistoryItem[];
  t: TranslationBundle;
  onOpenScanner: (mode: ScanMode) => void;
  onOpenBeforeYouPay: () => void;
  onOpenHistory: () => void;
  onInspectHistoryItem: (item: ScanHistoryItem) => void;
}

function localizeRiskLevel(level: RiskLevel, t: TranslationBundle): string {
  switch (level) {
    case 'Critical Scam':
      return t.report.riskLevels.critical;
    case 'High Risk':
      return t.report.riskLevels.high;
    case 'Suspicious':
      return t.report.riskLevels.suspicious;
    case 'Caution':
      return t.report.riskLevels.caution;
    case 'Unverified':
      return t.report.riskLevels.unverified;
    case 'Low Risk':
    default:
      return t.report.riskLevels.low;
  }
}

export function DashboardView({
  history,
  t,
  onOpenScanner,
  onOpenBeforeYouPay,
  onOpenHistory,
  onInspectHistoryItem,
}: DashboardViewProps) {
  const totalScans = history.length;
  const highRiskCount = history.filter(
    (h) => h.riskLevel === 'High Risk' || h.riskLevel === 'Critical Scam'
  ).length;
  const paymentPausesCount = history.filter((h) => h.report.shouldTriggerPaymentPause).length;
  const unverifiedUrlCount = history.filter((h) => h.riskLevel === 'Unverified').length;

  const tools = [
    {
      mode: 'message' as ScanMode,
      title: t.home.primaryCheckMessageTitle,
      desc: t.home.primaryCheckMessageDesc,
      Icon: MessageSquareWarning,
    },
    {
      mode: 'voice' as ScanMode,
      title: t.home.voiceCardTitle,
      desc: t.home.voiceCardDesc,
      Icon: Mic,
    },
    {
      mode: 'email' as ScanMode,
      title: t.home.emailCardTitle,
      desc: t.home.emailCardDesc,
      Icon: Mail,
    },
    {
      mode: 'url' as ScanMode,
      title: t.home.primaryCheckUrlTitle,
      desc: t.home.primaryCheckUrlDesc,
      Icon: Link2,
    },
    {
      mode: 'manipulation' as ScanMode,
      title: t.home.manipulationCardTitle,
      desc: t.home.manipulationCardDesc,
      Icon: Brain,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#FAF8F4]/15 pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#FAF8F4] sm:text-3xl">{t.dashboard.title}</h1>
          <p className="text-base sm:text-lg text-[#CBD3DF]">{t.dashboard.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onOpenBeforeYouPay}
          className="inline-flex items-center gap-2 rounded-xl bg-[#D4A843] px-5 py-3.5 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] min-h-[50px] cursor-pointer whitespace-nowrap"
        >
          <Hand className="h-5 w-5" aria-hidden="true" />
          <span>{t.nav.beforeYouPay}</span>
        </button>
      </div>

      {/* Real Local Metrics Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-5">
          <p className="text-sm text-[#CBD3DF]">{t.dashboard.totalChecks}</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#FAF8F4]">
            {totalScans}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-5">
          <p className="text-sm text-[#CBD3DF]">{t.dashboard.highRiskChecks}</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-red-300">
            {highRiskCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-5">
          <p className="text-sm text-[#CBD3DF]">{t.dashboard.paymentPauses}</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#E5BE5E]">
            {paymentPausesCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-5">
          <p className="text-sm text-[#CBD3DF]">{t.dashboard.unverifiedLinks}</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-[#CBD3DF]">
            {unverifiedUrlCount}
          </p>
        </div>
      </div>

      {/* Quick Launch Tools */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-[#FAF8F4]">{t.dashboard.toolsTitle}</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tools.map(({ mode, title, desc, Icon }) => (
            <button
              key={mode}
              type="button"
              onClick={() => onOpenScanner(mode)}
              className="flex flex-col justify-between text-left rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 transition-colors hover:border-[#D4A843] hover:bg-[#162238] cursor-pointer min-h-[180px]"
            >
              <div>
                <Icon className="h-6 w-6 text-[#D4A843]" aria-hidden="true" />
                <h3 className="mt-3 text-lg font-bold text-[#FAF8F4]">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#CBD3DF]">{desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#D4A843]">
                <span>{t.dashboard.openTool}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Recent Local Scan Summaries */}
      <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#D4A843]" aria-hidden="true" />
            <h2 className="text-xl font-bold text-[#FAF8F4]">{t.dashboard.recentTitle}</h2>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="text-base font-semibold text-[#D4A843] hover:underline cursor-pointer min-h-[44px]"
            >
              {t.dashboard.viewAll}
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="rounded-xl border border-[#FAF8F4]/12 bg-[#0B1220] p-8 text-center space-y-3">
            <ShieldCheck className="mx-auto h-9 w-9 text-[#D4A843]" aria-hidden="true" />
            <p className="text-lg font-bold text-[#FAF8F4]">{t.dashboard.emptyTitle}</p>
            <p className="mx-auto max-w-md text-base text-[#CBD3DF]">{t.dashboard.emptyBody}</p>
            <button
              type="button"
              onClick={() => onOpenScanner('message')}
              className="mt-2 rounded-xl bg-[#D4A843] px-6 py-3.5 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] min-h-[50px] cursor-pointer"
            >
              {t.dashboard.firstCheckBtn}
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#FAF8F4]/12">
            {history.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-base font-bold text-[#FAF8F4] truncate">
                    {item.privacyPreview}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-[#CBD3DF] tabular-nums">
                    <span>{localizeRiskLevel(item.riskLevel, t)}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.history.scoreLabel} {item.score}/100
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(item.timestamp).toLocaleString()}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectHistoryItem(item)}
                  className="rounded-xl border border-[#FAF8F4]/25 px-4 py-2.5 text-sm font-bold text-[#FAF8F4] hover:border-[#D4A843] min-h-[44px] cursor-pointer whitespace-nowrap"
                >
                  {t.dashboard.openReportBtn}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
