import { Download, HelpCircle, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { TranslationBundle } from '../lib/i18n';

interface PWAInstallButtonProps {
  t: TranslationBundle;
  variant?: 'header' | 'banner';
}

export function PWAInstallButton({ t, variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleAction = () => {
    if (isInstallable) {
      void install();
    } else {
      setShowInstallGuide(true);
    }
  };

  if (variant === 'banner') {
    return (
      <>
        <div className="rounded-2xl border border-[#D4A843]/45 bg-[#142038] p-5 sm:p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3.5 max-w-2xl">
            <Smartphone className="h-6 w-6 text-[#D4A843] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[#FAF8F4]">{t.pwa.installBannerTitle}</h2>
              <p className="text-sm sm:text-base text-[#CBD3DF] leading-relaxed">
                {t.pwa.installBannerDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {isInstallable && (
              <button
                type="button"
                onClick={handleAction}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4A843] px-5 py-3.5 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] min-h-[50px] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-5 w-5" aria-hidden="true" />
                <span>{t.pwa.installBtn}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowInstallGuide(true)}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-base font-bold min-h-[50px] cursor-pointer whitespace-nowrap ${
                isInstallable
                  ? 'border border-[#FAF8F4]/30 bg-[#0B1220] text-[#FAF8F4] hover:border-[#D4A843]'
                  : 'bg-[#D4A843] text-[#0B1220] hover:bg-[#E5BE5E]'
              }`}
            >
              <HelpCircle className="h-5 w-5" aria-hidden="true" />
              <span>{t.pwa.installGuideBtn}</span>
            </button>
          </div>
        </div>

        {showInstallGuide && (
          <MobileInstallModal t={t} onClose={() => setShowInstallGuide(false)} />
        )}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleAction}
        aria-label={isInstallable ? t.pwa.installBtn : isIOS ? t.pwa.iosInstallBtn : t.pwa.installBtn}
        title={isInstallable ? t.pwa.installBtn : t.pwa.installGuideBtn}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4A843]/60 bg-[#142038] px-3 py-2 text-sm font-semibold text-[#E5BE5E] hover:bg-[#192846] min-h-[44px] cursor-pointer whitespace-nowrap"
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">
          {isInstallable ? t.pwa.installBtn : t.pwa.iosInstallBtn}
        </span>
      </button>

      {showInstallGuide && (
        <MobileInstallModal t={t} onClose={() => setShowInstallGuide(false)} />
      )}
    </>
  );
}

function MobileInstallModal({ t, onClose }: { t: TranslationBundle; onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-install-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#FAF8F4]/20 bg-[#111B2E] p-6 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <h3 id="mobile-install-title" className="text-xl font-bold text-[#FAF8F4]">
            {t.pwa.iosModalTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.pwa.closeBtn}
            className="rounded-lg p-2 text-[#CBD3DF] hover:text-[#FAF8F4] min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-xl border border-[#D4A843]/35 bg-[#0B1220] p-4 space-y-2">
          <h4 className="text-base font-bold text-[#E5BE5E]">{t.pwa.androidTitle}</h4>
          <ol className="space-y-2 text-sm sm:text-base text-[#E2E8F0]">
            <li>{t.pwa.androidStep1}</li>
            <li>{t.pwa.androidStep2}</li>
            <li>{t.pwa.androidStep3}</li>
          </ol>
        </div>

        <div className="rounded-xl border border-[#FAF8F4]/15 bg-[#0B1220] p-4 space-y-2">
          <h4 className="text-base font-bold text-[#E5BE5E]">{t.pwa.iosTitle}</h4>
          <ol className="space-y-2 text-sm sm:text-base text-[#E2E8F0]">
            <li>{t.pwa.iosStep1}</li>
            <li>{t.pwa.iosStep2}</li>
          </ol>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-[#D4A843] py-3.5 text-base font-bold text-[#0B1220] hover:bg-[#E5BE5E] min-h-[48px] cursor-pointer"
        >
          {t.pwa.closeBtn}
        </button>
      </div>
    </div>
  );
}
