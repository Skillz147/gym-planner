"use client";

import { useEffect } from "react";

/**
 * Keeps --app-height in sync with the *visible* viewport.
 * iOS Safari / PWA lie about 100dvh and fixed inset:0, which leaves a dead
 * gap under the tab bar. visualViewport.height is what the user actually sees.
 */
export function AppViewport() {
  useEffect(() => {
    const root = document.documentElement;

    const sync = () => {
      const vv = window.visualViewport;
      const height = Math.round(vv?.height ?? window.innerHeight);
      const offsetTop = Math.round(vv?.offsetTop ?? 0);
      root.style.setProperty("--app-height", `${height}px`);
      root.style.setProperty("--app-top", `${offsetTop}px`);
    };

    sync();
    window.visualViewport?.addEventListener("resize", sync);
    window.visualViewport?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    window.addEventListener("orientationchange", sync);

    return () => {
      window.visualViewport?.removeEventListener("resize", sync);
      window.visualViewport?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      window.removeEventListener("orientationchange", sync);
    };
  }, []);

  return null;
}
