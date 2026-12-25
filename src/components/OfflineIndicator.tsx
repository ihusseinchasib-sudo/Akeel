import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import type { EffectiveLanguage } from '../services/settings';

interface OfflineIndicatorProps {
  effectiveLanguage?: EffectiveLanguage;
  isRTL?: boolean;
}

const OFFLINE_TEXT: Record<EffectiveLanguage, string> = {
  ar: 'وضع عدم الاتصال — البيانات محفوظة محلياً على جهازك',
  en: 'Offline mode — Data is saved locally on your device',
  fa: 'حالت آفلاین — داده‌ها به‌صورت محلی روی دستگاه شما ذخیره می‌شوند',
  ku: 'دۆخی ئۆفلاین — زانیارییەکان بە شێوەی ناوخۆیی لەسەر ئامێرەکەت پاشەکەوتکراون',
  tk: 'ئوفلاین یاغدایی — ماغلوماتلار ئەنجامیڭیزدا یەرلی یاددا ساقلانیار',
};

export function OfflineIndicator({
  effectiveLanguage = 'ar',
  isRTL = true,
}: OfflineIndicatorProps) {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      id="offline-indicator"
      dir={isRTL ? 'rtl' : 'ltr'}
      className="fixed bottom-[calc(1rem+var(--app-safe-bottom))] left-4 right-4 md:right-auto md:left-4 z-50 flex items-center justify-center gap-2 rounded-full bg-[#172610]/95 text-[#f2f6eb] px-4 py-2.5 text-xs font-semibold shadow-xl border border-[#3e5628]"
    >
      <WifiOff className="w-4 h-4 text-[#c7eb5d] shrink-0" />
      <span>{OFFLINE_TEXT[effectiveLanguage] || OFFLINE_TEXT.ar}</span>
    </div>
  );
}
