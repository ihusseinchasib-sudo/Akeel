import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type AppEnvironment = 'apk' | 'pwa' | 'web';

// Capture any own-app Android TWA/WebAPK referrer on initial page load before SPA navigation changes it.
let initialOwnAndroidAppReferrer = false;

// Immediate synchronous cleanup on module load:
// Clear legacy spoofable browser flags from previous sessions.
if (typeof window !== 'undefined') {
  try {
    const ref = (document.referrer || '').toLowerCase();
    if (ref.startsWith('android-app://') && /(akeel|hudlamic|twa|webapk)/i.test(ref)) {
      initialOwnAndroidAppReferrer = true;
    }
  } catch {
    // ignore
  }

  try {
    window.sessionStorage.removeItem('akeel_pwa_launched');
    window.sessionStorage.removeItem('akeel_pwa_installed');
    window.sessionStorage.removeItem('akeel_pwa_mode');
    window.localStorage.removeItem('akeel_pwa_launched');
    window.localStorage.removeItem('akeel_pwa_installed');
    window.localStorage.removeItem('akeel_pwa_mode');
  } catch {
    // ignore
  }

  // Clean up legacy ?source=pwa query param from the browser URL bar.
  try {
    if (window.location.search.includes('source=pwa') || window.location.hash.includes('source=pwa')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('source');
      const cleanSearch = url.searchParams.toString();
      const newUrl =
        url.pathname +
        (cleanSearch ? `?${cleanSearch}` : '') +
        (url.hash.replace(/[#?&]source=pwa/, '') || '');
      window.history.replaceState({}, '', newUrl);
    }
  } catch {
    // ignore
  }
}

/**
 * Returns true if the current page is running inside an iframe (e.g., web preview or embed).
 */
function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

interface NativeBridgeWindow extends Window {
  __IS_AKEEL_APK__?: boolean;
  __AKEEL_NATIVE__?: unknown;
  AkeelAPK?: unknown;
  AkeelNative?: unknown;
  Android?: unknown;
  AndroidBridge?: unknown;
  Capacitor?: { isNativePlatform?: () => boolean };
  cordova?: unknown;
  PhoneGap?: unknown;
  ReactNativeWebView?: unknown;
  flutter_inappwebview?: unknown;
  Median?: unknown;
  gonative?: unknown;
  __deferredPWAInstallPrompt?: BeforeInstallPromptEvent | null;
}

/**
 * Automatically detects in the background whether the app is opened inside an Android APK wrapper
 * (WebView, Capacitor, Cordova, Flutter InAppWebView, React Native WebView, Median/GoNative, or own TWA).
 * Excludes regular browsers, iframes, and third-party social/messaging in-app browsers.
 */
export function isAPKEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  if (isRunningInIframe()) return false;

  const win = window as NativeBridgeWindow;

  // 1. Explicit native APK / wrapper JavaScript bridges
  try {
    if (win.__IS_AKEEL_APK__ === true || Boolean(win.__AKEEL_NATIVE__) || Boolean(win.AkeelAPK) || Boolean(win.AkeelNative)) {
      return true;
    }
    if (win.Capacitor && typeof win.Capacitor.isNativePlatform === 'function' && win.Capacitor.isNativePlatform()) {
      return true;
    }
    if (
      Boolean(win.cordova) ||
      Boolean(win.PhoneGap) ||
      Boolean(win.ReactNativeWebView) ||
      Boolean(win.flutter_inappwebview) ||
      Boolean(win.Android) ||
      Boolean(win.AndroidBridge) ||
      Boolean(win.Median) ||
      Boolean(win.gonative)
    ) {
      return true;
    }
  } catch {
    // ignore bridge probe errors
  }

  // 2. Own-app Android TWA / WebAPK launcher referrer
  if (initialOwnAndroidAppReferrer) {
    return true;
  }
  try {
    const ref = (document.referrer || '').toLowerCase();
    if (ref.startsWith('android-app://') && /(akeel|hudlamic|twa|webapk)/i.test(ref)) {
      initialOwnAndroidAppReferrer = true;
      return true;
    }
  } catch {
    // ignore
  }

  // 3. Android APK WebView User-Agent detection (excluding known social/messaging in-app browsers)
  try {
    const ua = window.navigator.userAgent || '';
    if (/\b(akeelapk|akeelapp|akeel-android|hudlamic)\b/i.test(ua)) {
      return true;
    }

    const isAndroid = /android/i.test(ua);
    const isSocialInAppBrowser =
      /\b(fban|fbav|instagram|whatsapp|telegram|snapchat|tiktok|bytedancewebview|musical_ly|twitter|line\/|micromessenger|gsa\/|pinterest|linkedinapp|discord)\b/i.test(
        ua
      );

    if (isAndroid && !isSocialInAppBrowser) {
      // Official Android System WebView (used by APK wrappers) includes "; wv)" or "Version/X.X ... Chrome/"
      const hasWebViewToken = /;\s*wv\)/i.test(ua);
      const hasAndroidVersionChromePair = /\bversion\/\d+\.\d+/i.test(ua) && /\bchrome\/\d+/i.test(ua);
      if (hasWebViewToken || hasAndroidVersionChromePair) {
        return true;
      }
    }
  } catch {
    // ignore UA probe errors
  }

  return false;
}

/**
 * Returns true when running as an installed standalone PWA on iOS, Android, or Desktop.
 */
export function isPWAStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  if (isRunningInIframe()) return false;

  // 1. iOS Home Screen standalone mode
  if ((window.navigator as unknown as { standalone?: boolean })?.standalone === true) {
    return true;
  }

  // 2. Standard display-mode checks for installed PWAs / WebAPKs / TWAs
  try {
    if (window.matchMedia) {
      if (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: window-controls-overlay)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches
      ) {
        return true;
      }
    }
  } catch {
    // ignore
  }

  return false;
}

/**
 * Classifies the current runtime environment automatically as 'apk', 'pwa', or 'web'.
 */
export function detectAppEnvironment(): AppEnvironment {
  if (isAPKEnvironment()) return 'apk';
  if (isPWAStandalone()) return 'pwa';
  return 'web';
}

/**
 * Returns true whenever the app is running inside either an installed PWA or an Android APK wrapper.
 */
export function isInstalledAppEnvironment(): boolean {
  return detectAppEnvironment() !== 'web';
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window !== 'undefined' && (window as NativeBridgeWindow).__deferredPWAInstallPrompt) {
      return (window as NativeBridgeWindow).__deferredPWAInstallPrompt ?? null;
    }
    return null;
  });

  const [environment, setEnvironment] = useState<AppEnvironment>(() => detectAppEnvironment());
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const syncEnvironment = () => {
      const env = detectAppEnvironment();
      setEnvironment(env);
      if (typeof document !== 'undefined') {
        const root = document.documentElement;
        root.dataset.env = env;
        if (env === 'apk') {
          const screenH = window.screen?.height || 0;
          const screenW = window.screen?.width || 0;
          const viewH = window.innerHeight || root.clientHeight || 0;
          const maxDim = Math.max(screenH, screenW);
          const isLandscape = window.innerWidth > window.innerHeight;
          const refHeight = isLandscape ? Math.min(screenH, screenW) : maxDim;
          // Edge-to-edge WebViews fill nearly the entire physical screen height (no system bar deducted)
          const fillsScreen = refHeight > 0 && viewH >= refHeight - 28;
          if (fillsScreen) {
            root.dataset.edgeToEdge = 'true';
          } else {
            delete root.dataset.edgeToEdge;
          }
        } else {
          delete root.dataset.edgeToEdge;
        }
      }
    };

    syncEnvironment();

    const win = window as NativeBridgeWindow;
    if (win.__deferredPWAInstallPrompt) {
      setDeferredPrompt(win.__deferredPWAInstallPrompt);
    }

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      win.__deferredPWAInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      win.__deferredPWAInstallPrompt = null;
      setEnvironment((prev) => (prev === 'apk' ? 'apk' : 'pwa'));
      setDeferredPrompt(null);
    };

    // Re-check automatically if native APK bridges finish injecting shortly after initial render.
    const handleNativeReady = () => syncEnvironment();
    const bridgeTimer1 = window.setTimeout(syncEnvironment, 250);
    const bridgeTimer2 = window.setTimeout(syncEnvironment, 900);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncEnvironment();
      }
    };

    const mediaQueries: MediaQueryList[] = [];
    const handleDisplayModeChange = () => syncEnvironment();
    try {
      for (const query of [
        '(display-mode: standalone)',
        '(display-mode: window-controls-overlay)',
        '(display-mode: minimal-ui)',
      ]) {
        const mql = window.matchMedia(query);
        mql.addEventListener('change', handleDisplayModeChange);
        mediaQueries.push(mql);
      }
    } catch {
      // ignore
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('resize', handleNativeReady);
    window.addEventListener('orientationchange', handleNativeReady);
    document.addEventListener('deviceready', handleNativeReady);
    window.addEventListener('akeel:native-ready', handleNativeReady);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearTimeout(bridgeTimer1);
      window.clearTimeout(bridgeTimer2);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('resize', handleNativeReady);
      window.removeEventListener('orientationchange', handleNativeReady);
      document.removeEventListener('deviceready', handleNativeReady);
      window.removeEventListener('akeel:native-ready', handleNativeReady);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      for (const mql of mediaQueries) {
        try {
          mql.removeEventListener('change', handleDisplayModeChange);
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const install = async () => {
    const win = window as NativeBridgeWindow;
    const targetPrompt = deferredPrompt || win.__deferredPWAInstallPrompt;
    if (!targetPrompt) return false;
    await targetPrompt.prompt();
    const { outcome } = await targetPrompt.userChoice;
    if (outcome === 'accepted') {
      win.__deferredPWAInstallPrompt = null;
      setEnvironment((prev) => (prev === 'apk' ? 'apk' : 'pwa'));
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  const isAPK = environment === 'apk';
  const isPWA = environment === 'pwa';
  const isInstalled = isAPK || isPWA;

  return {
    isInstallable: !!(deferredPrompt || (typeof window !== 'undefined' && (window as NativeBridgeWindow).__deferredPWAInstallPrompt)),
    isInstalled,
    isAPK,
    isPWA,
    environment,
    isIOS,
    install,
  };
}
