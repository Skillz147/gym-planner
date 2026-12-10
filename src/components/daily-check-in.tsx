"use client";

import { useMemo, useTransition } from "react";
import { Check, Flame } from "lucide-react";
import { buildCheckInSnapshot, streakStatusLabel } from "@/lib/check-in";
import { recordDailyCheckIn } from "@/lib/guest/repository";
import type { GuestCheckInState, GuestTrophy } from "@/lib/guest/types";
import { cn } from "@/lib/utils";

export function DailyCheckIn({
  checkIn,
  timezone,
  onRefresh,
  onTrophiesEarned,
}: {
  checkIn: GuestCheckInState;
  timezone: string;
  onRefresh: () => Promise<void>;
  onTrophiesEarned?: (trophies: GuestTrophy[]) => void;
}) {
  const [pending, startTransition] = useTransition();
  const snap = useMemo(
    () => buildCheckInSnapshot(checkIn, timezone),
    [checkIn, timezone],
  );

  function checkInToday() {
    startTransition(async () => {
      const { newlyEarned } = await recordDailyCheckIn();
      await onRefresh();
      if (newlyEarned.length) onTrophiesEarned?.(newlyEarned);
    });
  }

  return (
    <section className="space-y-3 rounded-3xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
            Daily check-in
          </p>
          <p className="font-display text-xl font-bold tracking-tight">
            {snap.checkedToday ? "Checked in" : "Check in today"}
          </p>
          <p className="text-xs text-muted-foreground">
            {streakStatusLabel(snap)}
            {snap.missedLast7 > 0 ? ` · ${snap.missedLast7} missed` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div
            className={cn(
              "flex h-11 min-w-11 flex-col items-center justify-center rounded-2xl px-2",
              snap.streakActive
                ? "bg-primary/12 text-primary"
                : "bg-muted text-muted-foreground",
            )}
            title={
              snap.streakActive
                ? "Active streak — miss a day and it resets"
                : "3 consecutive days starts your streak"
            }
          >
            <Flame className="h-3.5 w-3.5" aria-hidden />
            <span className="font-display text-base font-bold leading-none">
              {snap.streakActive ? snap.streak : snap.consecutive}
            </span>
          </div>
          {!snap.checkedToday && (
            <button
              type="button"
              disabled={pending}
              onClick={checkInToday}
              className="shrink-0 whitespace-nowrap rounded-2xl bg-primary px-3.5 py-2.5 text-xs font-semibold text-primary-foreground disabled:opacity-60"
            >
              {pending ? "…" : "Check in"}
            </button>
          )}
        </div>
      </div>

      {!snap.streakActive && snap.consecutive > 0 && (
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{
              width: `${Math.round((snap.consecutive / 3) * 100)}%`,
            }}
          />
        </div>
      )}

      <div className="grid grid-cols-7 gap-1.5">
        {snap.weekDays.map((d) => (
          <div key={d.dateLocal} className="flex flex-col items-center gap-1">
            <span className="text-[10px] uppercase text-muted-foreground">{d.label}</span>
            <div
              className={cn(
                "flex h-8 w-full items-center justify-center rounded-lg text-xs font-semibold",
                d.status === "checked" && "bg-primary text-primary-foreground",
                d.status === "missed" && "bg-muted text-muted-foreground/70",
                d.status === "today" &&
                  "border border-dashed border-primary/50 bg-primary/5 text-primary",
              )}
              title={d.dateLocal}
            >
              {d.status === "checked" ? (
                <Check className="h-3.5 w-3.5" aria-hidden />
              ) : (
                "·"
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
