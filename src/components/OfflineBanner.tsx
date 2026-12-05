import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { TranslationBundle } from '../lib/i18n';

interface OfflineBannerProps {
  t: TranslationBundle;
}

export function OfflineBanner({ t }: OfflineBannerProps) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-400/50 bg-amber-950/90 px-4 py-3 text-[#FAF8F4]"
    >
      <div className="mx-auto flex max-w-6xl items-start gap-3 sm:items-center">
        <WifiOff className="h-5 w-5 text-amber-300 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
        <p className="text-sm sm:text-base">
          <span className="font-bold text-amber-200">{t.pwa.offlineTitle}: </span>
          <span>{t.pwa.offlineBody}</span>
        </p>
      </div>
    </div>
  );
}
