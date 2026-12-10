"use client";

import { useEffect, useState } from "react";
import { RefreshCw, X } from "lucide-react";
import { clientBuildId } from "@/lib/app-build";

const DISMISS_KEY = "gp-update-dismissed-build";

/**
 * After `vercel --prod`, open PWAs / long-lived tabs keep the old JS until reload.
 * Poll /api/version + service-worker updates, then offer a one-tap refresh.
 */
export function AppUpdatePrompt() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [remoteBuild, setRemoteBuild] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const localBuild = clientBuildId();

    function dismissedFor(buildId: string) {
      try {
        return sessionStorage.getItem(DISMISS_KEY) === buildId;
      } catch {
        return false;
      }
    }

    function showFor(buildId: string) {
      if (cancelled || dismissedFor(buildId)) return;
      setRemoteBuild(buildId);
      setOpen(true);
    }

    async function checkVersion() {
      if (cancelled || document.hidden) return;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: string };
        const remote = data.buildId?.trim();
        if (!remote || remote === "dev" || localBuild === "dev") return;
        if (remote !== localBuild) showFor(remote);
      } catch {
        /* offline / ignored */
      }
    }

    async function watchServiceWorker() {
      if (!("serviceWorker" in navigator)) return;
      try {
        const reg =
          (await navigator.serviceWorker.getRegistration()) ||
          (await navigator.serviceWorker.register("/sw.js", {
            updateViaCache: "none",
          }));

        const onUpdateFound = () => {
          const worker = reg.installing;
          if (!worker) return;
          worker.addEventListener("statechange", () => {
            if (
              worker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              showFor(`sw:${Date.now()}`);
            }
          });
        };

        reg.addEventListener("updatefound", onUpdateFound);
        if (reg.waiting && navigator.serviceWorker.controller) {
          showFor("sw:waiting");
        }

        void reg.update();
        const updateTimer = window.setInterval(() => {
          void reg.update();
        }, 5 * 60 * 1000);

        return () => {
          reg.removeEventListener("updatefound", onUpdateFound);
          window.clearInterval(updateTimer);
        };
      } catch {
        return () => {};
      }
    }

    const versionTimer = window.setTimeout(() => {
      void checkVersion();
    }, 2500);
    const pollTimer = window.setInterval(() => {
      void checkVersion();
    }, 5 * 60 * 1000);

    function onVisible() {
      if (document.visibilityState === "visible") void checkVersion();
    }
    function onFocus() {
      void checkVersion();
    }

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);

    let stopSw: (() => void) | undefined;
    void watchServiceWorker().then((stop) => {
      stopSw = stop;
    });

    return () => {
      cancelled = true;
      window.clearTimeout(versionTimer);
      window.clearInterval(pollTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
      stopSw?.();
    };
  }, []);

  async function reloadApp() {
    setBusy(true);
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        reg?.waiting?.postMessage({ type: "SKIP_WAITING" });
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
    } catch {
      /* still reload */
    }
    window.location.reload();
  }

  function dismiss() {
    try {
      if (remoteBuild) sessionStorage.setItem(DISMISS_KEY, remoteBuild);
    } catch {
      /* ignore */
    }
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div className="gp-float-above-tabbar fixed inset-x-0 z-[60] mx-auto w-full max-w-lg px-3">
      <div className="rounded-3xl border border-primary/30 bg-card p-4 shadow-[0_-8px_40px_rgba(0,0,0,0.45)]">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <RefreshCw className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-base font-semibold leading-tight">
                Update ready
              </p>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                aria-label="Later"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              A newer Gym Planner build is live. Reload to get it — no need to
              close the app.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void reloadApp()}
                className="flex-1 rounded-2xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {busy ? "Reloading…" : "Reload now"}
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-2xl border border-border px-3 py-2.5 text-sm font-medium"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
