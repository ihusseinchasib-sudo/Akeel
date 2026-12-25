import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

// Purge any residual PWA bypass flags from past testing sessions immediately
if (typeof window !== 'undefined') {
  try {
    sessionStorage.removeItem('akeel_pwa_launched');
    sessionStorage.removeItem('akeel_pwa_installed');
    sessionStorage.removeItem('akeel_pwa_mode');
    localStorage.removeItem('akeel_pwa_launched');
    localStorage.removeItem('akeel_pwa_installed');
    localStorage.removeItem('akeel_pwa_mode');
    if (window.location.search.includes('source=pwa') || window.location.hash.includes('source=pwa')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('source');
      const cleanSearch = url.searchParams.toString();
      const newUrl = url.pathname + (cleanSearch ? `?${cleanSearch}` : '') + (url.hash.replace(/[#?&]source=pwa/, '') || '');
      window.history.replaceState({}, '', newUrl);
    }
  } catch {
    // ignore
  }
}

// Recover once from stale chunk hashes after deployments by clearing old caches and reloading
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    try {
      const flagKey = 'akeel_preload_reload_once';
      if (sessionStorage.getItem(flagKey) === '1') return;
      sessionStorage.setItem(flagKey, '1');
      event.preventDefault();
      if ('caches' in window) {
        caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((k) => k.includes('workbox') || k.includes('vite-pwa'))
                .map((k) => caches.delete(k).catch(() => false))
            )
          )
          .finally(() => {
            window.location.reload();
          });
      } else {
        globalThis.location.reload();
      }
    } catch {
      // ignore
    }
  });
}

// Register PWA Service Worker only in production; in dev mode clean up any stale dev-sw.js / sw.js
// that could serve mismatched HTML/module hashes across dev server restarts.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          registration.update().catch(() => {});
        }
      },
      onRegisterError() {
        // Silently ignore SW registration errors in restricted iframes/WebViews
      },
    });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          reg.unregister().catch(() => {});
        }
      })
      .catch(() => {});
    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => {
          for (const key of keys) {
            if (key.includes('workbox') || key.includes('vite-pwa')) {
              caches.delete(key).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}

