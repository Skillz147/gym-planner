"use client";

import { useEffect } from "react";

/**
 * iOS can leave the visual viewport offset after Buddy chat focuses an input,
 * which makes position:fixed chrome (tab bar) look permanently raised.
 * Snap scroll/offset back when the keyboard is gone.
 */
export function ViewportStability() {
  useEffect(() => {
    function reset() {
      window.scrollTo(0, 0);
      const vv = window.visualViewport;
      if (!vv) return;
      // Keyboard closed / viewport restored
      if (vv.offsetTop === 0 && vv.offsetLeft === 0) {
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      }
    }

    function onViewportChange() {
      const vv = window.visualViewport;
      if (!vv) return;
      // Only reset when the viewport has settled back (keyboard dismissed)
      if (vv.height >= window.innerHeight * 0.9 && vv.offsetTop < 1) {
        reset();
      }
    }

    reset();
    window.addEventListener("pageshow", reset);
    window.addEventListener("focus", reset);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") reset();
    });
    window.visualViewport?.addEventListener("resize", onViewportChange);
    window.visualViewport?.addEventListener("scroll", onViewportChange);

    return () => {
      window.removeEventListener("pageshow", reset);
      window.removeEventListener("focus", reset);
      window.visualViewport?.removeEventListener("resize", onViewportChange);
      window.visualViewport?.removeEventListener("scroll", onViewportChange);
    };
  }, []);

  return null;
}
