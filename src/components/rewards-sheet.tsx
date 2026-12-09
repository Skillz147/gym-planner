"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Trophy, X } from "lucide-react";
import {
  STREAK_KICKSTART_DAYS,
  buildCheckInSnapshot,
  streakStatusLabel,
} from "@/lib/check-in";
import { updateCheckInGoals } from "@/lib/guest/repository";
import type { CheckInRewardId, GuestCheckInState } from "@/lib/guest/types";
import { TROPHY_CATALOG, rarityLabel } from "@/lib/trophies";
import { cn } from "@/lib/utils";
import { TrophyBadge, TrophyRarityChip } from "./trophy-badge";

export function RewardsSheet({
  open,
  onClose,
  checkIn,
  timezone,
  onRefresh,
  onOpenTrophy,
}: {
  open: boolean;
  onClose: () => void;
  checkIn: GuestCheckInState;
  timezone: string;
  onRefresh: () => Promise<void>;
  onOpenTrophy?: (id: CheckInRewardId) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [weeklyGoal, setWeeklyGoal] = useState(checkIn.weeklyGoal);
  const [streakGoal, setStreakGoal] = useState(checkIn.streakGoal);

  useEffect(() => {
    if (!open) return;
    setWeeklyGoal(checkIn.weeklyGoal);
    setStreakGoal(checkIn.streakGoal);
  }, [open, checkIn.weeklyGoal, checkIn.streakGoal]);

  const snap = useMemo(
    () => buildCheckInSnapshot(checkIn, timezone),
    [checkIn, timezone],
  );

  const earnedIds = useMemo(
    () => new Set((checkIn.trophies ?? []).map((t) => t.id)),
    [checkIn.trophies],
  );

  const streakDisplay = snap.streakActive ? snap.streak : snap.consecutive;
  const streakTarget = snap.streakActive
    ? Math.max(snap.streakGoal, 7)
    : STREAK_KICKSTART_DAYS;
  const streakPct = Math.min(
    100,
    Math.round((streakDisplay / Math.max(1, streakTarget)) * 100),
  );
  const weekPct = Math.min(100, Math.round((snap.weekDone / snap.weeklyGoal) * 100));

  if (!open) return null;

  function run(action: () => Promise<unknown>) {
    startTransition(async () => {
      await action();
      await onRefresh();
    });
  }

  return (
    <div className="fixed inset-0 z-50 mx-auto w-full max-w-lg">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label="Close trophies"
        onClick={onClose}
      />
      <section className="absolute inset-x-0 bottom-0 z-20 flex max-h-[min(88dvh,100%)] w-full flex-col rounded-t-[1.75rem] bg-card shadow-[0_-18px_50px_rgba(0,0,0,0.55)]">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-primary">
              <Trophy className="h-4.5 w-4.5" aria-hidden />
            </div>
            <div>
              <p className="font-display text-xl font-bold tracking-tight">
                Trophies
              </p>
              <p className="text-xs text-muted-foreground">
                {snap.points} prestige · {snap.trophyCount} earned ·{" "}
                {streakStatusLabel(snap)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
          <p className="rounded-2xl bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
            Hard-earned only. No first-check-in medals. Streak trophies start at{" "}
            <span className="font-semibold text-foreground">7 days</span>. Miss a
            day and the chain dies.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <ProgressCard
              label="Week goal"
              value={`${snap.weekDone}/${snap.weeklyGoal}`}
              pct={weekPct}
            />
            <ProgressCard
              label={snap.streakActive ? "Streak" : "Ignite streak"}
              value={`${streakDisplay}/${streakTarget}`}
              pct={streakPct}
            />
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs text-muted-foreground">
              Weekly check-ins
              <input
                type="number"
                min={1}
                max={7}
                value={weeklyGoal}
                onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              Streak target
              <input
                type="number"
                min={7}
                max={365}
                value={streakGoal}
                onChange={(e) => setStreakGoal(Number(e.target.value))}
                className="rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </label>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(() => updateCheckInGoals({ weeklyGoal, streakGoal }))
              }
              className="rounded-xl bg-foreground py-2 text-sm font-medium text-background sm:col-span-2"
            >
              Save goals
            </button>
          </div>

          {snap.trophyCount > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-primary">
                Your shelf
              </p>
              <ul className="grid grid-cols-3 gap-2">
                {TROPHY_CATALOG.filter((t) => earnedIds.has(t.id)).map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => onOpenTrophy?.(t.id)}
                      className="flex w-full flex-col items-center gap-1.5 rounded-2xl border border-border bg-background px-2 py-3 text-center transition-colors hover:border-primary/40"
                    >
                      <TrophyBadge trophy={t} size="sm" />
                      <span className="line-clamp-2 text-[10px] font-semibold leading-tight">
                        {t.title}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-5 pb-2">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Catalog — rare · epic · legendary
            </p>
            <ul className="space-y-2">
              {TROPHY_CATALOG.map((t) => {
                const earned = earnedIds.has(t.id);
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      disabled={!earned}
                      onClick={() => earned && onOpenTrophy?.(t.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left",
                        earned
                          ? "border-border bg-background"
                          : "border-transparent bg-muted/40 opacity-60",
                      )}
                    >
                      <TrophyBadge trophy={t} locked={!earned} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold">{t.title}</p>
                          <TrophyRarityChip rarity={t.rarity} />
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {earned
                            ? `Earned · +${t.prestige} prestige`
                            : t.requirement}
                        </p>
                      </div>
                      {!earned && (
                        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {rarityLabel(t.rarity)}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}

function ProgressCard({
  label,
  value,
  pct,
}: {
  label: string;
  value: string;
  pct: number;
}) {
  return (
    <div className="rounded-2xl bg-muted/60 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight">{value}</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
