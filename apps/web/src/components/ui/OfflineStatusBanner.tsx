import { useEffect, useState } from 'react';
import { Download, Wifi, WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function OfflineStatusBanner() {
  const { t } = useTranslation();
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onInstall);
    };
  }, []);

  if (isOnline && !installPrompt) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
        isOnline
          ? 'bg-orange-50 text-brand-charcoal border-b border-orange-200'
          : 'bg-amber-900 text-amber-50'
      }`}
    >
      <div className="flex items-center gap-2">
        {isOnline ? (
          <Wifi className="w-4 h-4 text-brand-orange shrink-0" />
        ) : (
          <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
        )}
        <span>
          {isOnline
            ? 'Install Udaan PWA on your home screen for quick workshop access.'
            : t('common.offlineBanner')}
        </span>
      </div>
      {isOnline && installPrompt && (
        <button
          type="button"
          onClick={async () => {
            await installPrompt.prompt();
            setInstallPrompt(null);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-orange text-white font-semibold hover:bg-orange-700"
        >
          <Download className="w-3.5 h-3.5" />
          Install App
        </button>
      )}
    </div>
  );
}
