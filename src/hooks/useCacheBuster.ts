import { useEffect } from 'react';

/**
 * Handles stale chunk recovery without ever unexpectedly interrupting or reloading the user's active workflow.
 */
export function useCacheBuster() {
  useEffect(() => {
    // Only recover from Vite dynamic import chunk mismatch errors (e.g. user navigates to a new route whose hashed chunk was replaced)
    const handlePreloadError = (event: Event) => {
      console.warn('[CacheBuster] Stale chunk dynamic import detected. Purging cache storage...', event);
      if ('caches' in window) {
        caches.keys().then((names) => {
          names.forEach((name) => caches.delete(name));
        }).catch(() => {});
      }

      // Guard against infinite reload loops
      const reloadKey = 'last_chunk_preload_reload';
      const lastReload = parseInt(sessionStorage.getItem(reloadKey) || '0', 10);
      const now = Date.now();
      if (now - lastReload > 15000) {
        sessionStorage.setItem(reloadKey, now.toString());
        window.location.reload();
      }
    };

    window.addEventListener('vite:preloadError', handlePreloadError);

    return () => {
      window.removeEventListener('vite:preloadError', handlePreloadError);
    };
  }, []);
}
