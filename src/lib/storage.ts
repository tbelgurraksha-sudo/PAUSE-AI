import type { AnalysisReport, ScanHistoryItem } from '../types/scam';

const HISTORY_STORAGE_KEY = 'pause_ai_scan_history_v1';
const SUPABASE_CONFIG_KEY = 'pause_ai_supabase_config_v1';

export interface SupabaseClientConfig {
  url: string;
  anonKey: string;
  enabled: boolean;
}

export function loadScanHistory(): ScanHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as ScanHistoryItem[];
  } catch {
    return [];
  }
}

export function saveScanHistoryList(items: ScanHistoryItem[]): void {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function buildHistoryItem(
  report: AnalysisReport,
  options: { saveExcerptLocally: boolean; rawInputExcerpt?: string }
): ScanHistoryItem {
  const sanitizedReport: AnalysisReport = {
    ...report,
    ...(report.voiceDetails
      ? {
          voiceDetails: {
            ...report.voiceDetails,
            transcript: '',
            transcriptOmittedForPrivacy: true,
          },
        }
      : {}),
  };

  return {
    id: report.id,
    timestamp: report.timestamp,
    mode: report.mode,
    score: report.score,
    riskLevel: report.riskLevel,
    category: report.category,
    privacyPreview: report.privacyPreview,
    savedExcerpt:
      report.mode !== 'voice' && options.saveExcerptLocally && options.rawInputExcerpt
        ? options.rawInputExcerpt.trim().slice(0, 160)
        : undefined,
    report: sanitizedReport,
    syncedToSupabase: false,
  };
}

export function getSupabaseConfig(): SupabaseClientConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

  if (envUrl && envKey) {
    return { url: envUrl.replace(/\/+$/, ''), anonKey: envKey, enabled: true };
  }

  try {
    const raw = localStorage.getItem(SUPABASE_CONFIG_KEY);
    if (!raw) return { url: '', anonKey: '', enabled: false };
    const parsed = JSON.parse(raw) as Partial<SupabaseClientConfig>;
    return {
      url: (parsed.url || '').trim().replace(/\/+$/, ''),
      anonKey: (parsed.anonKey || '').trim(),
      enabled: Boolean(parsed.enabled && parsed.url && parsed.anonKey),
    };
  } catch {
    return { url: '', anonKey: '', enabled: false };
  }
}

export function saveSupabaseConfig(config: SupabaseClientConfig): void {
  try {
    localStorage.setItem(
      SUPABASE_CONFIG_KEY,
      JSON.stringify({
        url: config.url.trim().replace(/\/+$/, ''),
        anonKey: config.anonKey.trim(),
        enabled: config.enabled,
      })
    );
  } catch {
    // Ignore storage error
  }
}

export async function syncScanSummaryToSupabase(
  item: ScanHistoryItem,
  config: SupabaseClientConfig
): Promise<{ ok: boolean; error?: string }> {
  if (!config.enabled || !config.url || !config.anonKey) {
    return { ok: false, error: 'Supabase sync is not enabled.' };
  }
  if (!config.url.startsWith('https://') && !config.url.startsWith('http://localhost')) {
    return { ok: false, error: 'Supabase URL must use https://.' };
  }

  try {
    const res = await fetch(`${config.url}/rest/v1/pause_ai_scans`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.anonKey,
        Authorization: `Bearer ${config.anonKey}`,
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id: item.id,
        created_at: item.timestamp,
        mode: item.mode,
        score: item.score,
        risk_level: item.riskLevel,
        category: item.category,
        privacy_preview: item.privacyPreview,
        report: item.report,
      }),
    });

    if (!res.ok) {
      const msg = await res.text();
      return { ok: false, error: `Supabase sync failed (${res.status}): ${msg.slice(0, 140)}` };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach Supabase endpoint.',
    };
  }
}

export async function fetchSupabaseHistory(
  config: SupabaseClientConfig
): Promise<{ items: ScanHistoryItem[]; error?: string }> {
  if (!config.enabled || !config.url || !config.anonKey) {
    return { items: [], error: 'Supabase sync is not enabled.' };
  }
  if (!config.url.startsWith('https://') && !config.url.startsWith('http://localhost')) {
    return { items: [], error: 'Supabase URL must use https://.' };
  }

  try {
    const res = await fetch(
      `${config.url}/rest/v1/pause_ai_scans?select=id,created_at,mode,score,risk_level,category,privacy_preview,report&order=created_at.desc&limit=50`,
      {
        method: 'GET',
        headers: {
          apikey: config.anonKey,
          Authorization: `Bearer ${config.anonKey}`,
        },
      }
    );

    if (!res.ok) {
      return { items: [], error: `Supabase read failed (${res.status}).` };
    }

    const rows = (await res.json()) as Array<{
      id: string;
      created_at: string;
      mode: ScanHistoryItem['mode'];
      score: number;
      risk_level: ScanHistoryItem['riskLevel'];
      category: string;
      privacy_preview: string;
      report: AnalysisReport;
    }>;

    return {
      items: rows.map((row) => ({
        id: row.id,
        timestamp: row.created_at,
        mode: row.mode,
        score: row.score,
        riskLevel: row.risk_level,
        category: row.category,
        privacyPreview: row.privacy_preview,
        report: row.report,
        syncedToSupabase: true,
      })),
    };
  } catch (err) {
    return {
      items: [],
      error: err instanceof Error ? err.message : 'Unable to connect to Supabase.',
    };
  }
}
