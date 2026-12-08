import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// ─── Dynamic Import & Chunk Load Error Recovery (iOS Safari & PWAs) ─────────
const handleChunkError = (rawMsg: string) => {
  if (/Failed to fetch dynamically imported module|Loading chunk|error loading dynamically imported module/i.test(rawMsg)) {
    const lastAttempt = sessionStorage.getItem('chunk_reload_ts');
    const now = Date.now();
    if (!lastAttempt || now - Number(lastAttempt) > 8000) {
      sessionStorage.setItem('chunk_reload_ts', String(now));
      console.warn('[Cache-Buster] Stale chunk detected. Purging cache and reloading...');
      const reloadPage = () => {
        (window as any).location.reload();
      };
      if ('caches' in window) {
        caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).finally(reloadPage);
      } else {
        reloadPage();
      }
    }
  }
};

window.addEventListener('error', (event) => {
  handleChunkError(event?.message || '');
});

window.addEventListener('unhandledrejection', (event) => {
  const reason = event?.reason?.message || String(event?.reason || '');
  handleChunkError(reason);
});

// ─── Service Worker & Live Version Freshness Check ──────────────────────────
declare const __APP_BUILD_ID__: string;

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none', scope: '/' }).then((reg) => {
      const checkUpdate = () => {
        reg.update().catch(() => {});
      };
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkUpdate();
      });
      setInterval(checkUpdate, 5 * 60 * 1000);
    }).catch((err) => {
      console.warn('SW registration failed:', err);
    });
  });

  if (typeof __APP_BUILD_ID__ !== 'undefined') {
    const checkBuildVersion = async () => {
      try {
        const res = await fetch(`/version.json?_t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data.buildId && data.buildId !== __APP_BUILD_ID__) {
            console.log(`[Cache-Buster] New version detected: ${data.buildId}. Upgrading...`);
            if ('caches' in window) {
              const keys = await caches.keys();
              await Promise.all(keys.map((k) => caches.delete(k)));
            }
            if ('serviceWorker' in navigator) {
              const regs = await navigator.serviceWorker.getRegistrations();
              await Promise.all(regs.map((r) => r.unregister()));
            }
            window.location.reload();
          }
        }
      } catch (e) {}
    };

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkBuildVersion();
      }
    });
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
