"use client";

import { CloudOff, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "./providers/app-provider";

const DISMISS_KEY = "gym-planner-sync-chip-dismissed";

export function SyncStatusChip({ onSignIn }: { onSignIn: () => void }) {
  const { flags, user } = useApp();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    try {
      setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    } catch {
      setDismissed(false);
    }
  }, []);

  if (flags.supabase && user) return null;
  if (dismissed) return null;

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setDismissed(true);
  }

  return (
    <div className="inline-flex items-center gap-0.5 rounded-full border border-primary/25 bg-primary/10 p-0.5 pl-2">
      <button
        type="button"
        onClick={onSignIn}
        className="inline-flex max-w-[9.5rem] items-center gap-1.5 py-1 text-[11px] font-medium sm:max-w-none"
      >
        <CloudOff className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
        <span className="truncate">Local · sync</span>
        <UserRound className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <button
        type="button"
        onClick={dismiss}
        className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:bg-background/50"
        aria-label="Dismiss"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}