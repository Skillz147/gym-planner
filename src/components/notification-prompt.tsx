"use client";

import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import {
  markNotificationPromptShownThisVisit,
  notificationPermission,
  notificationPromptCopy,
  recordNotificationDeclined,
  shouldShowNotificationPrompt,
} from "@/lib/notification-prompt";
import { ensureNotificationPermission } from "@/lib/buddy-client";

export function NotificationPrompt() {
  const [open, setOpen] = useState(false);
  const copy = notificationPromptCopy();

  useEffect(() => {
    if (!shouldShowNotificationPrompt()) return;
    const t = window.setTimeout(() => setOpen(true), 600);
    return () => window.clearTimeout(t);
  }, []);

  if (!open) return null;
  if (notificationPermission() === "granted") return null;

  async function enable() {
    markNotificationPromptShownThisVisit();
    const ok = await ensureNotificationPermission();
    if (ok) {
      setOpen(false);
      return;
    }
    recordNotificationDeclined();
    setOpen(false);
  }

  function dismiss() {
    recordNotificationDeclined();
    setOpen(false);
  }

  return (
    <div className="gp-float-above-tabbar fixed inset-x-0 z-50 mx-auto w-full max-w-lg px-3">
      <div className="rounded-3xl border border-border bg-card p-4 shadow-[0_-8px_40px_rgba(0,0,0,0.35)]">
        <div className="flex gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <Bell className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="font-display text-base font-semibold leading-tight">{copy.title}</p>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-full p-1 text-muted-foreground hover:bg-muted"
                aria-label="Not now"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{copy.body}</p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => void enable()}
                className="flex-1 rounded-2xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground"
              >
                Enable alerts
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-2xl border border-border px-3 py-2.5 text-sm font-medium"
              >
                Not now
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}