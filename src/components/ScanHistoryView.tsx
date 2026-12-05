import { Cloud, Database, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { TranslationBundle } from '../lib/i18n';
import {
  fetchSupabaseHistory,
  getSupabaseConfig,
  saveSupabaseConfig,
  syncScanSummaryToSupabase,
} from '../lib/storage';
import type { RiskLevel, ScanHistoryItem, ScanMode } from '../types/scam';

interface ScanHistoryViewProps {
  history: ScanHistoryItem[];
  t: TranslationBundle;
  onInspectItem: (item: ScanHistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
  onMergeRemoteItems: (items: ScanHistoryItem[]) => void;
  onStartScan: () => void;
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

export function ScanHistoryView({
  history,
  t,
  onInspectItem,
  onDeleteItem,
  onClearAll,
  onMergeRemoteItems,
  onStartScan,
}: ScanHistoryViewProps) {
  const [filter, setFilter] = useState<'all' | ScanMode>('all');
  const [search, setSearch] = useState('');
  const [showSupabasePanel, setShowSupabasePanel] = useState(false);

  const initialConfig = getSupabaseConfig();
  const [supaUrl, setSupaUrl] = useState(initialConfig.url);
  const [supaKey, setSupaKey] = useState(initialConfig.anonKey);
  const [supaEnabled, setSupaEnabled] = useState(initialConfig.enabled);
  const [supaStatus, setSupaStatus] = useState<string | null>(null);
  const [supaBusy, setSupaBusy] = useState(false);

  const filterTabs: { id: 'all' | ScanMode; label: string }[] = [
    { id: 'all', label: t.history.filterAll },
    { id: 'message', label: t.history.filterMessages },
    { id: 'voice', label: t.history.filterVoice },
    { id: 'email', label: t.history.filterEmails },
    { id: 'url', label: t.history.filterLinks },
    { id: 'manipulation', label: t.history.filterPressure },
  ];

  const filtered = history.filter((item) => {
    if (filter !== 'all' && item.mode !== filter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      item.privacyPreview.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.riskLevel.toLowerCase().includes(q)
    );
  });

  const isValidSupabaseUrl = (raw: string) => {
    if (!raw.trim()) return true;
    try {
      const parsed = new URL(raw.trim());
      return parsed.protocol === 'https:' || parsed.hostname === 'localhost';
    } catch {
      return false;
    }
  };

  const handleSaveSupabaseSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidSupabaseUrl(supaUrl)) {
      setSupaStatus('Please enter a valid https:// Supabase project URL.');
      return;
    }
    const cleanConfig = {
      url: supaUrl.trim().replace(/\/+$/, ''),
      anonKey: supaKey.trim(),
      enabled: Boolean(supaUrl.trim() && supaKey.trim()),
    };
    saveSupabaseConfig(cleanConfig);
    setSupaEnabled(cleanConfig.enabled);
    setSupaStatus(
      cleanConfig.enabled
        ? 'Cloud backup settings saved in this browser.'
        : 'Cloud backup disabled. History stays on this device only.'
    );
  };

  const handlePushAndPullSupabase = async () => {
    const config = {
      url: supaUrl.trim().replace(/\/+$/, ''),
      anonKey: supaKey.trim(),
      enabled: true,
    };
    if (!config.url || !config.anonKey) {
      setSupaStatus('Enter your Supabase Project URL and Anon Key first.');
      return;
    }
    if (!isValidSupabaseUrl(config.url)) {
      setSupaStatus('Please enter a valid https:// Supabase project URL.');
      return;
    }

    setSupaBusy(true);
    setSupaStatus(null);
    saveSupabaseConfig(config);
    setSupaEnabled(true);

    try {
      let syncedCount = 0;
      for (const item of history.slice(0, 20)) {
        if (!item.syncedToSupabase) {
          const res = await syncScanSummaryToSupabase(item, config);
          if (res.ok) syncedCount += 1;
        }
      }
      const remote = await fetchSupabaseHistory(config);
      if (remote.error) {
        setSupaStatus(remote.error);
      } else {
        onMergeRemoteItems(remote.items);
        setSupaStatus(`Synced ${syncedCount} items and loaded ${remote.items.length} records.`);
      }
    } finally {
      setSupaBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#FAF8F4]/15 pb-6">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold text-[#FAF8F4] sm:text-3xl">{t.history.title}</h1>
          <p className="text-base sm:text-lg text-[#CBD3DF]">{t.history.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowSupabasePanel((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#FAF8F4]/25 bg-[#111B2E] px-4 py-3 text-sm font-semibold text-[#FAF8F4] hover:border-[#D4A843] min-h-[48px] cursor-pointer"
          >
            <Database className="h-4 w-4 text-[#D4A843]" aria-hidden="true" />
            <span>{supaEnabled ? `${t.history.optionalCloudBtn}: On` : t.history.optionalCloudBtn}</span>
          </button>

          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-950/30 px-4 py-3 text-sm font-semibold text-red-200 hover:bg-red-950/50 min-h-[48px] cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{t.history.clearAllBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Optional Supabase Configuration Drawer */}
      {showSupabasePanel && (
        <section className="rounded-2xl border border-[#D4A843]/40 bg-[#111B2E] p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Cloud className="h-5 w-5 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#FAF8F4]">{t.history.optionalCloudBtn}</h2>
              <p className="text-sm text-[#CBD3DF]">
                Connect your own Supabase project to back up risk scores and categories across
                devices using <span className="font-mono text-[#E5BE5E]">supabase/schema.sql</span>.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveSupabaseSettings} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="supa-url" className="block text-sm font-medium text-[#FAF8F4]">
                Supabase Project URL
              </label>
              <input
                id="supa-url"
                type="url"
                dir="ltr"
                value={supaUrl}
                onChange={(e) => setSupaUrl(e.target.value)}
                placeholder="https://your-project.supabase.co"
                className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] px-3.5 py-3 font-mono text-sm text-[#FAF8F4] min-h-[46px]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="supa-key" className="block text-sm font-medium text-[#FAF8F4]">
                Supabase Public Anon Key
              </label>
              <input
                id="supa-key"
                type="password"
                dir="ltr"
                value={supaKey}
                onChange={(e) => setSupaKey(e.target.value)}
                placeholder="eyJ..."
                className="w-full rounded-xl border border-[#FAF8F4]/25 bg-[#0B1220] px-3.5 py-3 font-mono text-sm text-[#FAF8F4] min-h-[46px]"
              />
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="rounded-xl border border-[#FAF8F4]/25 px-4 py-2.5 text-sm font-semibold text-[#FAF8F4] hover:border-[#D4A843] min-h-[44px] cursor-pointer"
              >
                Save Connection Locally
              </button>
              <button
                type="button"
                disabled={supaBusy}
                onClick={handlePushAndPullSupabase}
                className="rounded-xl bg-[#D4A843] px-4 py-2.5 text-sm font-bold text-[#0B1220] hover:bg-[#E5BE5E] disabled:opacity-60 min-h-[44px] cursor-pointer"
              >
                {supaBusy ? 'Syncing...' : 'Sync Summaries Now'}
              </button>
              {supaStatus && <p className="text-sm text-[#E5BE5E]">{supaStatus}</p>}
            </div>
          </form>
        </section>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#FAF8F4]/15 bg-[#111B2E] p-1.5">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-4 py-2.5 text-sm font-bold transition-colors min-h-[44px] cursor-pointer whitespace-nowrap ${
                  active ? 'bg-[#D4A843] text-[#0B1220]' : 'text-[#CBD3DF] hover:text-[#FAF8F4]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[250px]">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A3AEBE]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.history.searchPlaceholder}
            className="w-full rounded-xl border border-[#FAF8F4]/20 bg-[#111B2E] py-3 pl-10 pr-4 text-base text-[#FAF8F4] placeholder:text-[#6E7A8E] min-h-[48px]"
          />
        </div>
      </div>

      {/* History List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] p-10 text-center space-y-3">
          <p className="text-xl font-bold text-[#FAF8F4]">
            {history.length === 0 ? t.history.emptyTitle : t.history.noMatchesTitle}
          </p>
          <p className="text-base text-[#CBD3DF]">
            {history.length === 0 ? t.history.emptyBody : t.history.noMatchesBody}
          </p>
          {history.length === 0 && (
            <button
              type="button"
              onClick={onStartScan}
              className="mt-2 rounded-xl bg-[#D4A843] px-6 py-3.5 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] min-h-[50px] cursor-pointer"
            >
              {t.nav.checkMessageBtn}
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-[#FAF8F4]/15 bg-[#111B2E] divide-y divide-[#FAF8F4]/12">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm text-[#CBD3DF] tabular-nums">
                  <span className="font-bold text-[#E5BE5E]">
                    {localizeRiskLevel(item.riskLevel, t)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">
                    {t.history.scoreLabel} {item.score}/100
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(item.timestamp).toLocaleString()}</span>
                </div>
                <p className="text-lg font-bold text-[#FAF8F4] truncate">{item.privacyPreview}</p>
                {item.savedExcerpt && (
                  <p className="text-sm text-[#CBD3DF] truncate">&ldquo;{item.savedExcerpt}&rdquo;</p>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onInspectItem(item)}
                  className="rounded-xl bg-[#182640] px-5 py-3 text-sm font-bold text-[#FAF8F4] hover:bg-[#223557] min-h-[46px] cursor-pointer whitespace-nowrap"
                >
                  {t.history.openReportBtn}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  aria-label={`Delete ${item.privacyPreview}`}
                  className="rounded-xl border border-[#FAF8F4]/20 p-2.5 text-[#CBD3DF] hover:border-red-400/60 hover:text-red-300 min-h-[46px] min-w-[46px] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
