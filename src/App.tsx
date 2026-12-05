import { useEffect, useState } from 'react';
import { AwarenessPage } from './components/AwarenessPage';
import { BeforeYouPayView } from './components/BeforeYouPayView';
import { DashboardView } from './components/DashboardView';
import { Header, type AppRoute } from './components/Header';
import { LandingPage } from './components/LandingPage';
import { OfflineBanner } from './components/OfflineBanner';
import { RiskReportView } from './components/RiskReportView';
import { ScanHistoryView } from './components/ScanHistoryView';
import { ScannerWorkspace } from './components/ScannerWorkspace';
import { ShareConfirmView } from './components/ShareConfirmView';
import { UrlScannerSection } from './components/UrlScannerSection';
import { VoiceScannerSection } from './components/VoiceScannerSection';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { fetchHealth } from './lib/api';
import {
  getLanguageOption,
  getTranslations,
  loadLargeTextMode,
  loadSavedLanguage,
  saveLanguage,
  saveLargeTextMode,
  type LanguageCode,
} from './lib/i18n';
import { clearShareTargetFromUrl, extractSharedPayload, type SharedPayload } from './lib/shareTarget';
import { stopSpeaking, warmUpSpeechVoices } from './lib/speech';
import {
  buildHistoryItem,
  getSupabaseConfig,
  loadScanHistory,
  saveScanHistoryList,
  syncScanSummaryToSupabase,
} from './lib/storage';
import type { AnalysisReport, ScanHistoryItem, ScanMode } from './types/scam';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [scannerMode, setScannerMode] = useState<ScanMode>('message');
  const [prefilledUrl, setPrefilledUrl] = useState<string | undefined>(undefined);
  const [scanResetKey, setScanResetKey] = useState(0);
  const [history, setHistory] = useState<ScanHistoryItem[]>(() => loadScanHistory());
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<ScanHistoryItem | null>(null);
  const [urlscanConfigured, setUrlscanConfigured] = useState<boolean | null>(null);

  const [language, setLanguage] = useState<LanguageCode>(() => loadSavedLanguage());
  const [largeText, setLargeText] = useState<boolean>(() => loadLargeTextMode());
  const [sharedPayload, setSharedPayload] = useState<SharedPayload | null>(() =>
    typeof window !== 'undefined'
      ? extractSharedPayload(window.location.pathname, window.location.search)
      : null
  );

  const isOnline = useOnlineStatus();
  const t = getTranslations(language);
  const langOption = getLanguageOption(language);

  useEffect(() => {
    warmUpSpeechVoices();
  }, []);

  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    void fetchHealth()
      .then((health) => {
        if (!cancelled) {
          setUrlscanConfigured(Boolean(health.capabilities?.urlscan));
        }
      })
      .catch(() => {
        // Ignore transient health lookup failures; consent flow degrades safely
      });
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  useEffect(() => {
    saveScanHistoryList(history);
  }, [history]);

  useEffect(() => {
    saveLanguage(language);
    document.documentElement.lang = language;
    document.documentElement.dir = langOption.rtl ? 'rtl' : 'ltr';
  }, [language, langOption.rtl]);

  useEffect(() => {
    saveLargeTextMode(largeText);
    document.documentElement.classList.toggle('large-text-mode', largeText);
  }, [largeText]);

  const handleChangeLanguage = (nextLang: LanguageCode) => {
    stopSpeaking();
    setLanguage(nextLang);
  };

  const handleToggleLargeText = () => {
    setLargeText((prev) => !prev);
  };

  const dismissShareTarget = () => {
    setSharedPayload(null);
    clearShareTargetFromUrl();
  };

  const openScanner = (mode: ScanMode, urlToPrefill?: string) => {
    stopSpeaking();
    dismissShareTarget();
    setSelectedHistoryItem(null);
    setScannerMode(mode);
    setPrefilledUrl(urlToPrefill);
    setScanResetKey((k) => k + 1);
    setRoute(mode === 'url' ? 'url-scanner' : mode === 'voice' ? 'voice-scanner' : 'scanner');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateTo = (nextRoute: AppRoute) => {
    stopSpeaking();
    dismissShareTarget();
    setSelectedHistoryItem(null);
    setPrefilledUrl(undefined);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleScanComplete = (
    report: AnalysisReport,
    meta: { saveExcerpt: boolean; rawExcerpt: string }
  ) => {
    const newItem = buildHistoryItem(report, {
      saveExcerptLocally: meta.saveExcerpt,
      rawInputExcerpt: meta.rawExcerpt,
    });

    setHistory((prev) => [newItem, ...prev.filter((x) => x.id !== newItem.id)].slice(0, 100));

    const supaConfig = getSupabaseConfig();
    if (supaConfig.enabled) {
      void syncScanSummaryToSupabase(newItem, supaConfig).then((res) => {
        if (res.ok) {
          setHistory((curr) =>
            curr.map((item) => (item.id === newItem.id ? { ...item, syncedToSupabase: true } : item))
          );
        }
      });
    }
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const handleMergeRemoteItems = (remoteItems: ScanHistoryItem[]) => {
    setHistory((prev) => {
      const byId = new Map<string, ScanHistoryItem>();
      for (const item of [...prev, ...remoteItems]) {
        byId.set(item.id, item);
      }
      return Array.from(byId.values())
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 100);
    });
  };

  return (
    <div
      dir={langOption.rtl ? 'rtl' : 'ltr'}
      className="min-h-screen flex flex-col bg-[#0B1220] text-[#FAF8F4]"
    >
      <Header
        activeRoute={route}
        onNavigate={navigateTo}
        onStartQuickScan={() => openScanner('message')}
        language={language}
        onChangeLanguage={handleChangeLanguage}
        largeText={largeText}
        onToggleLargeText={handleToggleLargeText}
        t={t}
      />

      <OfflineBanner t={t} />

      <main className="flex-1 py-6 sm:py-10">
        {sharedPayload ? (
          <ShareConfirmView
            shared={sharedPayload}
            language={language}
            t={t}
            urlscanConfigured={urlscanConfigured}
            onScanComplete={handleScanComplete}
            onCancel={() => {
              dismissShareTarget();
              setRoute('landing');
            }}
            onOpenBeforeYouPay={() => {
              dismissShareTarget();
              navigateTo('before-you-pay');
            }}
            onOpenManualUrl={(url) => openScanner('url', url)}
          />
        ) : selectedHistoryItem ? (
          <div className="mx-auto max-w-5xl px-4 sm:px-6">
            <RiskReportView
              report={selectedHistoryItem.report}
              originalText={selectedHistoryItem.savedExcerpt}
              language={language}
              t={t}
              urlscanConfigured={urlscanConfigured}
              onBackToScanner={() => {
                setSelectedHistoryItem(null);
                setRoute('history');
              }}
              onOpenBeforeYouPay={() => {
                setSelectedHistoryItem(null);
                setRoute('before-you-pay');
              }}
              onInspectExtractedUrl={(rawUrl) => openScanner('url', rawUrl)}
              onReportUpdated={(updated) => {
                setSelectedHistoryItem((curr) =>
                  curr ? { ...curr, report: updated, score: updated.score, riskLevel: updated.riskLevel } : null
                );
                setHistory((prev) =>
                  prev.map((h) =>
                    h.id === updated.id ? { ...h, report: updated, score: updated.score, riskLevel: updated.riskLevel } : h
                  )
                );
              }}
            />
          </div>
        ) : (
          <>
            {route === 'landing' && (
              <LandingPage
                language={language}
                onChangeLanguage={handleChangeLanguage}
                largeText={largeText}
                onToggleLargeText={handleToggleLargeText}
                t={t}
                urlscanConfigured={urlscanConfigured}
                onOpenScanner={(mode) => openScanner(mode)}
                onOpenUrlScanner={() => openScanner('url')}
                onOpenBeforeYouPay={() => navigateTo('before-you-pay')}
                onOpenAwareness={() => navigateTo('awareness')}
                onScanComplete={handleScanComplete}
              />
            )}

            {route === 'dashboard' && (
              <div className="px-4 sm:px-6">
                <DashboardView
                  history={history}
                  t={t}
                  onOpenScanner={(mode) => openScanner(mode)}
                  onOpenBeforeYouPay={() => navigateTo('before-you-pay')}
                  onOpenHistory={() => navigateTo('history')}
                  onInspectHistoryItem={(item) => {
                    setSelectedHistoryItem(item);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />
              </div>
            )}

            {route === 'scanner' && (
              <div className="px-4 sm:px-6">
                <ScannerWorkspace
                  initialMode={scannerMode}
                  prefilledUrl={prefilledUrl}
                  resetKey={scanResetKey}
                  language={language}
                  t={t}
                  urlscanConfigured={urlscanConfigured}
                  onScanComplete={handleScanComplete}
                  onOpenBeforeYouPay={() => navigateTo('before-you-pay')}
                />
              </div>
            )}

            {route === 'voice-scanner' && (
              <div className="mx-auto max-w-5xl px-4 sm:px-6">
                <VoiceScannerSection
                  language={language}
                  t={t}
                  urlscanConfigured={urlscanConfigured}
                  onScanComplete={handleScanComplete}
                  onOpenBeforeYouPay={() => navigateTo('before-you-pay')}
                  onInspectExtractedUrl={(rawUrl) => openScanner('url', rawUrl)}
                />
              </div>
            )}

            {route === 'url-scanner' && (
              <div className="px-4 sm:px-6">
                <UrlScannerSection
                  prefilledUrl={prefilledUrl}
                  language={language}
                  t={t}
                  urlscanConfigured={urlscanConfigured}
                  onScanComplete={handleScanComplete}
                  onOpenBeforeYouPay={() => navigateTo('before-you-pay')}
                />
              </div>
            )}

            {route === 'before-you-pay' && (
              <div className="px-4 sm:px-6">
                <BeforeYouPayView
                  language={language}
                  t={t}
                  onOpenScanner={() => openScanner('message')}
                />
              </div>
            )}

            {route === 'history' && (
              <div className="px-4 sm:px-6">
                <ScanHistoryView
                  history={history}
                  t={t}
                  onInspectItem={(item) => {
                    setSelectedHistoryItem(item);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onDeleteItem={handleDeleteHistoryItem}
                  onClearAll={handleClearHistory}
                  onMergeRemoteItems={handleMergeRemoteItems}
                  onStartScan={() => openScanner('message')}
                />
              </div>
            )}

            {route === 'awareness' && (
              <div className="px-4 sm:px-6">
                <AwarenessPage
                  t={t}
                  onOpenScanner={() => openScanner('message')}
                  onOpenBeforeYouPay={() => navigateTo('before-you-pay')}
                />
              </div>
            )}
          </>
        )}
      </main>

      <footer className="border-t border-[#FAF8F4]/15 bg-[#080E1A]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-[#CBD3DF] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <p className="font-bold text-[#FAF8F4]">
              {t.brand} · {t.tagline}
            </p>
            <p>{t.footer.notice}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 font-medium">
            <button
              type="button"
              onClick={() => openScanner('message')}
              className="hover:text-[#FAF8F4] cursor-pointer min-h-[40px]"
            >
              {t.nav.scanners}
            </button>
            <button
              type="button"
              onClick={() => openScanner('voice')}
              className="hover:text-[#FAF8F4] cursor-pointer min-h-[40px]"
            >
              {t.nav.voiceScanner}
            </button>
            <button
              type="button"
              onClick={() => openScanner('url')}
              className="hover:text-[#FAF8F4] cursor-pointer min-h-[40px]"
            >
              {t.nav.urlScanner}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('before-you-pay')}
              className="hover:text-[#FAF8F4] cursor-pointer min-h-[40px]"
            >
              {t.nav.beforeYouPay}
            </button>
            <button
              type="button"
              onClick={() => navigateTo('awareness')}
              className="hover:text-[#FAF8F4] cursor-pointer min-h-[40px]"
            >
              {t.nav.awareness}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
