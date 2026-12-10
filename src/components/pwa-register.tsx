"use client";

import { useEffect } from "react";
import { Download } from "lucide-react";
import { useState } from "react";

export function PwaRegister() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosTip, setShowIosTip] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => {});
    }
    const isIos =
      /iphone|ipad|ipod/i.test(navigator.userAgent) &&
      !(window as Window & { MSStream?: unknown }).MSStream;
    const standalone = window.matchMedia("(display-mode: standalone)").matches;
    if (isIos && !standalone) {
      queueMicrotask(() => setShowIosTip(true));
    }

    function onBip(e: Event) {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    }
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  return (
    <div className="px-4 py-2">
      {deferred && (
        <button
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-border py-2 text-xs"
          onClick={() => void deferred.prompt()}
        >
          <Download className="h-3.5 w-3.5" />
          Install Gym Planner
        </button>
      )}
      {showIosTip && (
        <p className="mt-2 text-center text-[10px] text-muted-foreground">
          On iPhone: tap Share, then Add to Home Screen to install and get reminders.
        </p>
      )}
    </div>
  );
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}