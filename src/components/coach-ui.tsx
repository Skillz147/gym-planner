"use client";

import {
  ArrowDown,
  ArrowUp,
  BatteryCharging,
  Equal,
  Plus,
  RefreshCw,
  Repeat,
  Sparkles,
  Undo2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type React from "react";
import { formatLoad } from "@/lib/training/store";
import { formatReps } from "@/lib/training/progression";
import type { NextTarget, SessionFeedback, TargetStatus } from "@/lib/training/types";
import { cn } from "@/lib/utils";

const STATUS: Record<TargetStatus, { label: string; icon: LucideIcon; tone: string }> = {
  start: { label: "First time", icon: Sparkles, tone: "bg-primary/12 text-primary" },
  increase: { label: "Load up", icon: ArrowUp, tone: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  add_reps: { label: "Add reps", icon: Plus, tone: "bg-primary/12 text-primary" },
  hold: { label: "Hold", icon: Equal, tone: "bg-muted text-muted-foreground" },
  reduce: { label: "Reset", icon: ArrowDown, tone: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  deload: { label: "Light week", icon: BatteryCharging, tone: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
  return: { label: "Welcome back", icon: Undo2, tone: "bg-sky-500/15 text-sky-600 dark:text-sky-400" },
  swap: { label: "Try a swap", icon: Repeat, tone: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
};

export function TargetBadge({ status }: { status: TargetStatus }) {
  const s = STATUS[status];
  const Icon = s.icon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
        s.tone,
      )}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {s.label}
    </span>
  );
}

/** "3 × 8 @ 22.5 kg · 2 in reserve" */
export function targetText(t: NextTarget, units: "metric" | "imperial"): string {
  const reps = formatReps(t.exercise_id, t.reps, t.reps);
  const load = t.weight != null ? ` @ ${formatLoad(t.weight, units)}` : "";
  return `${t.sets} × ${reps}${load}`;
}

export function TargetLine({
  target,
  units,
  className,
}: {
  target: NextTarget;
  units: "metric" | "imperial";
  className?: string;
}) {
  return (
    <div className={cn("rounded-2xl bg-muted/50 px-3 py-2", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold tabular-nums">{targetText(target, units)}</p>
        <TargetBadge status={target.status} />
      </div>
      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{target.reason}</p>
    </div>
  );
}

const RPE_OPTIONS: { value: number; label: string }[] = [
  { value: 6, label: "Easy" },
  { value: 7, label: "Solid" },
  { value: 8, label: "Hard" },
  { value: 9, label: "1 left" },
  { value: 10, label: "Max" },
];

/** Optional effort tap (RPE) — feeds the progression engine. */
export function RpeChips({
  value,
  onChange,
  className,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      <span className="text-[11px] text-muted-foreground">Effort</span>
      {RPE_OPTIONS.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(value === o.value ? null : o.value)}
          className={cn(
            "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
            value === o.value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function FeedbackCard({
  feedback,
  title = "Coach review",
  onAsk,
  className,
}: {
  feedback: SessionFeedback;
  title?: string;
  onAsk?: () => void;
  className?: string;
}) {
  return (
    <section className={cn("rounded-3xl border border-primary/25 bg-primary/5 p-4", className)}>
      <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        {title}
      </p>
      <p className="mt-1 font-display text-lg font-bold tracking-tight">{feedback.headline}</p>
      {feedback.message ? (
        <p className="mt-1 text-sm text-muted-foreground">{feedback.message}</p>
      ) : null}
      {feedback.highlights.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm">
          {feedback.highlights.map((h) => (
            <li key={h} className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
              <span>{h}</span>
            </li>
          ))}
        </ul>
      )}
      {feedback.adjustments.length > 0 && (
        <div className="mt-3 rounded-2xl bg-background/70 px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            Next time
          </p>
          <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
            {feedback.adjustments.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        </div>
      )}
      {onAsk ? (
        <button
          type="button"
          onClick={onAsk}
          className="mt-3 text-xs font-semibold text-primary underline-offset-2 hover:underline"
        >
          Talk it through with your trainer
        </button>
      ) : null}
    </section>
  );
}

export function SpinIcon({ spinning, className }: { spinning: boolean; className?: string }) {
  return <RefreshCw className={cn("h-4 w-4", spinning && "animate-spin", className)} aria-hidden />;
}

/** Small coach note (eased session after extra work, fatigue, partner tips). */
export function CoachNote({
  children,
  tone = "info",
  className,
}: {
  children: React.ReactNode;
  tone?: "info" | "warn";
  className?: string;
}) {
  return (
    <p
      className={cn(
        "flex items-start gap-1.5 rounded-2xl px-3 py-2 text-[11px] font-medium leading-snug",
        tone === "warn"
          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
          : "bg-sky-500/15 text-sky-700 dark:text-sky-300",
        className,
      )}
    >
      <BatteryCharging className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
