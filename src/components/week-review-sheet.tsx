"use client";

import { CalendarRange } from "lucide-react";
import { buildWeekReview } from "@/lib/week-review";
import type { GuestStore } from "@/lib/guest/types";
import { cn } from "@/lib/utils";
import { SheetHeader } from "./sheet-header";

export function WeekReviewSheet({
  open,
  onClose,
  guest,
}: {
  open: boolean;
  onClose: () => void;
  guest: GuestStore;
}) {
  if (!open) return null;

  const review = buildWeekReview(guest);
  const unit = guest.profile.units === "imperial" ? "lb" : "kg";

  return (
    <div className="gp-sheet-root">
      <button
        type="button"
        className="gp-sheet-backdrop"
        aria-label="Close"
        onClick={onClose}
      />
      <section className="gp-sheet-panel">
        <SheetHeader
          icon={CalendarRange}
          eyebrow="Week in review"
          title={review.headline}
          meta={[`${review.weekStartKey} → ${review.weekEndKey}`]}
          onClose={onClose}
        />

        <div className="overflow-y-auto px-5 pb-[max(1.25rem,var(--sab))] pt-3">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {review.summary}
          </p>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                ["Workouts", String(review.stats.workoutsLogged)],
                ["Sets", String(review.stats.setsLogged)],
                [
                  "Check-ins",
                  `${review.stats.checkIns}/${review.stats.weeklyGoal}`,
                ],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-border bg-background px-3 py-3 text-center"
              >
                <p className="font-display text-xl font-bold tabular-nums">{value}</p>
                <p className="mt-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                  {label}
                </p>
              </div>
            ))}
          </div>

          {review.stats.volumeKg > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              Rough volume: {review.stats.volumeKg.toLocaleString()} {unit}×reps
              {review.stats.streakActive
                ? ` · streak ${review.stats.streak}d`
                : ""}
            </p>
          )}

          <div className="mt-5 flex justify-between gap-1">
            {review.days.map((d) => (
              <div key={d.dateLocal} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] text-muted-foreground">{d.label}</span>
                <span
                  className={cn(
                    "h-8 w-8 rounded-full text-[10px] font-bold leading-8",
                    d.trained
                      ? "bg-primary text-primary-foreground"
                      : d.checked
                        ? "bg-primary/20 text-primary"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {d.trained ? "T" : d.checked ? "✓" : "·"}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
              {review.trainerName}
            </p>
            <p className="mt-1 text-sm leading-relaxed">{review.tip}</p>
          </div>

          {review.stats.hasDietPlan && review.stats.dietTitle && (
            <p className="mt-4 text-xs text-muted-foreground">
              Diet this week: {review.stats.dietTitle}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
