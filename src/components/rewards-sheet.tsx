"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Trophy } from "lucide-react";
import {
  STREAK_KICKSTART_DAYS,
  buildCheckInSnapshot,
  streakStatusLabel,
} from "@/lib/check-in";
import { updateCheckInGoals } from "@/lib/guest/repository";
import type { CheckInRewardId, GuestCheckInState } from "@/lib/guest/types";
import { TROPHY_CATALOG, rarityLabel } from "@/lib/trophies";
import { cn } from "@/lib/utils";
import { SheetHeader, SheetSectionLabel } from "./sheet-header";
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
    <div className="gp-sheet-root">
      <button
        type="button"
        className="gp-sheet-backdrop"
        aria-label="Close trophies"
        onClick={onClose}
      />
      <section className="gp-sheet-panel">
        <SheetHeader
          icon={Trophy}
          eyebrow="Rewards"
          title="Trophies"
          subtitle={streakStatusLabel(snap)}
          meta={[
            `${snap.points} prestige`,
            `${snap.trophyCount} earned`,
          ]}
          onClose={onClose}
          closeLabel="Close trophies"
        />

        <div className="overflow-y-auto px-5 pb-[max(1.25rem,var(--sab))] pt-3">
          <p className="rounded-2xl border border-primary/20 bg-primary/10 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
            Hard-earned only. No first-check-in medals. Streak trophies start at{" "}
            <span className="font-semibold text-primary">7 days</span>. Miss a
            day and the chain dies.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-3">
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
            <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
              Weekly check-ins
              <input
                type="number"
                min={1}
                max={7}
                value={weeklyGoal}
                onChange={(e) => setWeeklyGoal(Number(e.target.value))}
                className="rounded-2xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
              Streak target
              <input
                type="number"
                min={7}
                max={365}
                value={streakGoal}
                onChange={(e) => setStreakGoal(Number(e.target.value))}
                className="rounded-2xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
              />
            </label>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                run(() => updateCheckInGoals({ weeklyGoal, streakGoal }))
              }
              className="rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60 sm:col-span-2"
            >
              Save goals
            </button>
          </div>

          {snap.trophyCount > 0 && (
            <div className="mt-5">
              <SheetSectionLabel tone="primary">Your shelf</SheetSectionLabel>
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
            <SheetSectionLabel>Catalog — rare · epic · legendary</SheetSectionLabel>
            <ul className="gp-trophy-catalog space-y-2 md:space-y-0">
              {TROPHY_CATALOG.map((t) => {
                const earned = earnedIds.has(t.id);
                return (
                  <li key={t.id}>
                    <button
                      type="button"
                      disabled={!earned}
                      onClick={() => earned && onOpenTrophy?.(t.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors",
                        earned
                          ? "border-primary/25 bg-background hover:border-primary/45"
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
    <div className="rounded-2xl border border-border bg-background/70 p-3.5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
        {label}
      </p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight">{value}</p>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
