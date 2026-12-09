"use client";

import { useState, useTransition } from "react";
import { Download, Share2, X } from "lucide-react";
import {
  renderSessionPng,
  shareSession,
  type SessionShareInput,
} from "@/lib/session-share";

export function SessionShareSheet({
  open,
  summary,
  onClose,
}: {
  open: boolean;
  summary: SessionShareInput | null;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<string | null>(null);

  if (!open || !summary) return null;

  function onShare() {
    if (!summary) return;
    startTransition(async () => {
      const result = await shareSession(summary);
      setNote(
        result === "shared"
          ? "Shared"
          : result === "copied"
            ? "Copied to clipboard"
            : "Couldn’t share",
      );
    });
  }

  function onSave() {
    if (!summary) return;
    startTransition(async () => {
      const blob = await renderSessionPng(summary);
      if (!blob) {
        setNote("Couldn’t save image");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "gym-planner-session.png";
      a.click();
      URL.revokeObjectURL(url);
      setNote("Saved PNG");
    });
  }

  return (
    <div className="fixed inset-0 z-[60] mx-auto w-full max-w-lg">
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        aria-label="Close"
        onClick={onClose}
      />
      <section className="absolute inset-x-0 bottom-0 z-20 flex max-h-[min(92dvh,100%)] w-full flex-col overflow-hidden rounded-t-[1.75rem] bg-[#0f141b] text-slate-100 shadow-[0_-24px_60px_rgba(0,0,0,0.65)]">
        <div className="flex items-center justify-between px-5 pb-1 pt-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c6ff3d]">
            Session complete
          </p>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-white/5"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">
          <h2 className="font-display text-3xl font-bold tracking-tight">
            {summary.title}
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            {summary.setCount} sets · {summary.exerciseCount} lifts
            {summary.durationMinutes
              ? ` · ${summary.durationMinutes} min`
              : ""}
          </p>
          {summary.lifts && summary.lifts.length > 0 && (
            <p className="mt-3 text-sm text-slate-300">
              {summary.lifts.slice(0, 6).join(" · ")}
            </p>
          )}

          <p className="mt-6 text-center text-xs text-slate-500">
            Share a card — free proof you showed up.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={onShare}
              className="flex items-center justify-center gap-2 rounded-2xl bg-[#c6ff3d] px-3 py-3 text-sm font-semibold text-slate-900 disabled:opacity-60"
            >
              <Share2 className="h-4 w-4" />
              Share
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={onSave}
              className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-3 py-3 text-sm font-semibold text-slate-100 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              Save PNG
            </button>
          </div>

          {note && (
            <p className="mt-3 text-center text-xs text-slate-400">{note}</p>
          )}

          <button
            type="button"
            onClick={onClose}
            className="mt-4 w-full py-2 text-sm text-slate-500"
          >
            Done
          </button>
        </div>
      </section>
    </div>
  );
}
