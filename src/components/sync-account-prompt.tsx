"use client";

import { useEffect, useState } from "react";
import { Cloud, X } from "lucide-react";
import { signInWithGoogle } from "@/lib/auth-client";
import { useApp } from "./providers/app-provider";

const DISMISS_KEY = "gym-planner-sync-prompt-dismissed";

export function SyncAccountPrompt({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { flags, user } = useApp();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!flags.supabase || user) return;
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      /* show */
    }
    const t = window.setTimeout(() => setOpen(true), 900);
    return () => window.clearTimeout(t);
  }, [flags.supabase, user]);

  if (!open || user || !flags.supabase) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setOpen(false);
  }

  async function google() {
    setBusy(true);
    setErr("");
    const { error } = await signInWithGoogle();
    if (error) {
      setErr(error);
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-[4.75rem] z-40 mx-auto w-full max-w-lg px-3">
      <div className="rounded-3xl border border-border bg-card p-4 shadow-[0_-8px_40px_rgba(0,0,0,0.35)]">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <Cloud className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-base font-semibold leading-tight">
                Save your trainer profile
              </p>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Keep Buddy, your plan, and progress on any device. Google is fastest — email works too.
            </p>
            {err ? <p className="mt-2 text-xs text-red-400">{err}</p> : null}
            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void google()}
                className="w-full rounded-2xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
              >
                {busy ? "Opening Google…" : "Continue with Google"}
              </button>
              <button
                type="button"
                onClick={() => {
                  dismiss();
                  onOpenSettings();
                }}
                className="w-full rounded-2xl border border-border py-2.5 text-sm font-medium"
              >
                Use email instead
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}