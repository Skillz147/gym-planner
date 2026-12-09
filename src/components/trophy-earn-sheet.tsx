"use client";

import { useState, useTransition } from "react";
import { Download, Link2, Share2, X } from "lucide-react";
import { TrophyBadge, TrophyRarityChip } from "./trophy-badge";
import { earnPageUrl } from "@/lib/earn";
import {
  renderTrophyPng,
  shareTrophy,
  trophyById,
} from "@/lib/trophies";
import type { CheckInRewardId } from "@/lib/guest/types";

export function TrophyEarnSheet({
  trophyId,
  athleteName,
  onClose,
}: {
  trophyId: CheckInRewardId;
  athleteName?: string;
  onClose: () => void;
}) {
  const trophy = trophyById(trophyId);
  const [pending, startTransition] = useTransition();
  const [shareNote, setShareNote] = useState<string | null>(null);
  const pageUrl = trophy ? earnPageUrl(trophy.id, athleteName) : "";

  if (!trophy) return null;

  function onShare() {
    if (!trophy) return;
    startTransition(async () => {
      const result = await shareTrophy({
        id: trophy.id,
        title: trophy.title,
        body: trophy.body,
        rarity: trophy.rarity,
        athleteName,
        pageUrl,
      });
      setShareNote(
        result === "shared"
          ? "Shared"
          : result === "copied"
            ? "Copied to clipboard"
            : "Couldn’t share",
      );
    });
  }

  function onCopyLink() {
    startTransition(async () => {
      try {
        await navigator.clipboard.writeText(pageUrl);
        setShareNote("Earn page link copied");
      } catch {
        setShareNote("Couldn’t copy link");
      }
    });
  }

  function onSave() {
    if (!trophy) return;
    startTransition(async () => {
      const blob = await renderTrophyPng({
        title: trophy.title,
        body: trophy.body,
        rarity: trophy.rarity,
        prestige: trophy.prestige,
        athleteName,
      });
      if (!blob) {
        setShareNote("Couldn’t save image");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `gym-planner-${trophy.id}.png`;
      a.click();
      URL.revokeObjectURL(url);
      setShareNote("Saved PNG");
    });
  }

  return (
    <div className="fixed inset-0 z-[60] mx-auto w-full max-w-lg">
      <button
        type="button"
        className="absolute inset-0 bg-black/60"
        aria-label="Close trophy"
        onClick={onClose}
      />
      <section className="absolute inset-x-0 bottom-0 z-20 flex max-h-[min(92dvh,100%)] w-full flex-col overflow-hidden rounded-t-[1.75rem] bg-[#0f141b] text-slate-100 shadow-[0_-24px_60px_rgba(0,0,0,0.65)]">
        <div className="flex items-center justify-between px-5 pb-1 pt-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            Trophy earned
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
          <div className="flex flex-col items-center text-center">
            <TrophyBadge trophy={trophy} size="lg" />
            <div className="mt-4">
              <TrophyRarityChip rarity={trophy.rarity} />
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold tracking-tight">
              {trophy.title}
            </h2>
            <p className="mt-2 max-w-sm text-sm text-slate-400">{trophy.body}</p>
            <p className="mt-3 text-xs font-semibold text-slate-300">
              +{trophy.prestige} prestige · {trophy.requirement}
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-slate-500">
            Share it — hard trophies motivate the next athlete.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={onShare}
              className="flex items-center justify-center gap-2 rounded-2xl bg-white px-3 py-3 text-sm font-semibold text-slate-900 disabled:opacity-60"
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
          <button
            type="button"
            disabled={pending}
            onClick={onCopyLink}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 px-3 py-2.5 text-xs font-semibold text-slate-300 disabled:opacity-60"
          >
            <Link2 className="h-3.5 w-3.5" />
            Copy public earn page
          </button>
          <p className="mt-2 break-all text-center text-[10px] text-slate-600">
            {pageUrl}
          </p>

          {shareNote && (
            <p className="mt-3 text-center text-xs text-slate-400">{shareNote}</p>
          )}

          <button
            type="button"
            onClick={onClose}
            className="mt-4 w-full py-2 text-sm text-slate-500"
          >
            Keep training
          </button>
        </div>
      </section>
    </div>
  );
}
