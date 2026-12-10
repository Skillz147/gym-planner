"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "default";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div className="gp-sheet-root" style={{ zIndex: 70 }} role="presentation">
      <button
        type="button"
        className="gp-sheet-backdrop"
        aria-label="Dismiss"
        disabled={busy}
        onClick={() => {
          if (!busy) onCancel();
        }}
      />
      <section
        className="gp-dialog-panel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="gp-confirm-title"
        aria-describedby="gp-confirm-body"
      >
        <div className="flex items-start gap-3">
          <div
            className={
              tone === "danger"
                ? "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-500/15 text-red-400"
                : "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary"
            }
          >
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="gp-confirm-title"
              className="font-display text-lg font-bold tracking-tight"
            >
              {title}
            </h2>
            <p
              id="gp-confirm-body"
              className="mt-1.5 text-sm leading-relaxed text-muted-foreground"
            >
              {body}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-2xl border border-border px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={
              tone === "danger"
                ? "rounded-2xl bg-red-500 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                : "rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            }
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
