"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, X, AlertCircle } from "lucide-react";
import { SIGN_IN_ERROR } from "@/lib/auth-client";

type Notice = { kind: "ok" | "error"; text: string };

/** Reads the result of the sign-in redirect, shows a neutral message, and cleans the URL. */
export function AuthNotice() {
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    const failed = url.searchParams.has("auth_error");
    const synced = url.searchParams.has("synced");
    if (!failed && !synced) return;
    url.searchParams.delete("auth_error");
    url.searchParams.delete("synced");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    // Defer so the state update isn't synchronous inside the effect body.
    const t = window.setTimeout(
      () =>
        setNotice(
          failed
            ? { kind: "error", text: SIGN_IN_ERROR }
            : {
                kind: "ok",
                text: "Welcome back — your program is loaded on this device.",
              },
        ),
      0,
    );
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(t);
  }, [notice]);

  if (!notice) return null;
  const Icon = notice.kind === "ok" ? CheckCircle2 : AlertCircle;
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-[calc(var(--sat)+0.75rem)] z-50 mx-auto flex w-full max-w-lg px-3"
    >
      <div className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-sm shadow-lg">
        <Icon
          className={
            notice.kind === "ok"
              ? "h-5 w-5 shrink-0 text-primary"
              : "h-5 w-5 shrink-0 text-red-400"
          }
          aria-hidden
        />
        <p className="min-w-0 flex-1">{notice.text}</p>
        <button
          type="button"
          onClick={() => setNotice(null)}
          className="rounded-full p-1 text-muted-foreground hover:bg-muted"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
