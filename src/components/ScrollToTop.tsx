import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * ScrollToTop ensures that whenever navigation occurs in the application,
 * the viewport resets to the top of the page (top: 0, left: 0),
 * unless a specific hash or anchor is intentionally targeted (e.g. #contact).
 *
 * This prevents mobile browsers from retaining previous scroll offsets or landing
 * in the center/middle of the destination page.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation();

  // Prevent mobile browsers (iOS Safari, Chrome mobile) from forcibly restoring
  // stale scroll positions in single-page navigation.
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useLayoutEffect(() => {
    // If the URL has an anchor hash (e.g. #features, #contact), allow it to scroll to that element
    if (hash) {
      const id = hash.replace('#', '');
      const element = document.getElementById(id);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
        return;
      }

      // Retry once after render in case DOM element took a frame to mount
      const timer = setTimeout(() => {
        const delayedEl = document.getElementById(id);
        if (delayedEl) {
          delayedEl.scrollIntoView({ behavior: 'smooth' });
        }
      }, 100);

      return () => clearTimeout(timer);
    }

    // Default route change: Always reset scroll to the top of the page
    const resetScroll = () => {
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: 'instant' as ScrollBehavior,
      });
      if (document.documentElement) {
        document.documentElement.scrollTop = 0;
      }
      if (document.body) {
        document.body.scrollTop = 0;
      }
    };

    resetScroll();

    // Additional raf and short timeout safeguard against mobile layout reflows or dynamic content shifts
    const rafId = requestAnimationFrame(resetScroll);
    const timeoutId = setTimeout(resetScroll, 50);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
    };
  }, [pathname, hash]);

  return null;
}
