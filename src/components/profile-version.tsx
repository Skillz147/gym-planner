"use client";

import { useEffect, useState, useTransition } from "react";
import { CheckCircle2, RefreshCw } from "lucide-react";
import { APP_VERSION, clientBuildId } from "@/lib/app-build";
import { cn } from "@/lib/utils";

function shortId(id: string) {
  if (!id || id === "dev") return "dev";
  return id.length > 10 ? id.slice(0, 10) : id;
}

/** Version readout + manual update check for the Profile footer. */
export function ProfileVersion() {
  const localBuild = clientBuildId();
  const [remoteBuild, setRemoteBuild] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [reloading, setReloading] = useState(false);

  const updateAvailable =
    Boolean(remoteBuild) &&
    remoteBuild !== "dev" &&
    localBuild !== "dev" &&
    remoteBuild !== localBuild;

  async function check(force = false) {
    setError(null);
    try {
      const res = await fetch("/api/version", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not reach version service");
      const data = (await res.json()) as { buildId?: string };
      const remote = data.buildId?.trim() || null;
      setRemoteBuild(remote);
      setCheckedAt(new Date());
      if (force && remote && remote !== localBuild && localBuild !== "dev") {
        /* leave UI to show update CTA */
      }
    } catch {
      setError("Couldn’t check for updates right now.");
    }
  }

  useEffect(() => {
    const t = window.setTimeout(() => {
      startTransition(() => {
        void check();
      });
    }, 800);
    return () => window.clearTimeout(t);
  }, []);

  async function reloadApp() {
    setReloading(true);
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

  return (
    <section className="rounded-3xl border border-border bg-muted/20 px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            App version
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground">
            v{APP_VERSION}
            <span className="ml-2 font-mono text-xs font-medium tabular-nums text-muted-foreground">
              {shortId(localBuild)}
            </span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {updateAvailable ? (
              <>
                Newer build live:{" "}
                <span className="font-mono text-foreground">
                  {shortId(remoteBuild!)}
                </span>
              </>
            ) : remoteBuild ? (
              "You’re on the latest deploy."
            ) : (
              "Checks the live deploy when online."
            )}
          </p>
          {checkedAt && (
            <p className="mt-0.5 text-[10px] text-muted-foreground/80">
              Checked {checkedAt.toLocaleTimeString()}
            </p>
          )}
          {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
        </div>
        <div
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl",
            updateAvailable
              ? "bg-primary/15 text-primary"
              : "bg-muted text-muted-foreground",
          )}
          aria-hidden
        >
          {updateAvailable ? (
            <RefreshCw className="h-4 w-4" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        {updateAvailable ? (
          <button
            type="button"
            disabled={reloading}
            onClick={() => void reloadApp()}
            className="flex-1 rounded-2xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
          >
            {reloading ? "Reloading…" : "Reload to update"}
          </button>
        ) : null}
        <button
          type="button"
          disabled={pending || reloading}
          onClick={() =>
            startTransition(() => {
              void check(true);
            })
          }
          className={cn(
            "rounded-2xl border border-border py-2.5 text-sm font-medium disabled:opacity-60",
            updateAvailable ? "px-3" : "w-full",
          )}
        >
          {pending ? "Checking…" : "Check for update"}
        </button>
      </div>
    </section>
  );
}
