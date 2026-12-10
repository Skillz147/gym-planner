"use client";

import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, Users, Zap } from "lucide-react";
import { SheetFrame } from "./sheet-frame";
import { SheetHeader } from "./sheet-header";
import { ChipGroup } from "./ui/chip-group";
import { SpinIcon } from "./coach-ui";
import type { GuestStore } from "@/lib/guest/types";
import { quickDefaults, requestQuickSession } from "@/lib/training/client";
import { fatigueCheck, fatigueNote } from "@/lib/training/quick-session";
import { toLoggedSessions } from "@/lib/training/store";
import {
  EQUIPMENT_ACCESS,
  EQUIPMENT_ACCESS_LABELS,
  QUICK_FOCUS,
  QUICK_FOCUS_LABELS,
  type EquipmentAccess,
  type QuickFocus,
  type QuickSessionPlan,
  type QuickSessionRequest,
} from "@/lib/training/types";
import { cn } from "@/lib/utils";

const MINUTES = [30, 45, 60, 75, 90];

/** "Train now" — pick muscles, time and place; the coach plans one session. */
export function TrainNowSheet({
  open,
  guest,
  prefill,
  onClose,
  onReady,
}: {
  open: boolean;
  guest: GuestStore;
  prefill?: Partial<QuickSessionRequest> | null;
  onClose: () => void;
  onReady: (plan: QuickSessionPlan) => void | Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const [req, setReq] = useState<QuickSessionRequest>(() => {
    const base = quickDefaults(guest);
    const minutes = prefill?.minutes ?? base.minutes;
    return {
      ...base,
      ...prefill,
      focus: prefill?.focus ?? [],
      minutes: MINUTES.reduce((a, b) => (Math.abs(b - minutes) < Math.abs(a - minutes) ? b : a)),
    };
  });
  const [error, setError] = useState<string | null>(null);

  const fatigue = useMemo(
    () => (req.focus.length ? fatigueCheck(toLoggedSessions(guest.workouts), req.focus) : []),
    [guest.workouts, req.focus],
  );

  if (!open) return null;

  function plan() {
    if (!req.focus.length) return;
    setError(null);
    startTransition(async () => {
      try {
        const { plan } = await requestQuickSession(req);
        await onReady(plan);
      } catch {
        setError("Couldn't plan that one — try again.");
      }
    });
  }

  const note = fatigueNote(fatigue);

  return (
    <SheetFrame open={open} onClose={pending ? () => {} : onClose} zIndex={55}>
      <SheetHeader
        icon={Zap}
        eyebrow="Train now"
        title="Quick session"
        subtitle="Pick what you want to hit — your coach plans it around your history."
        onClose={onClose}
      />
      <div className="space-y-4 overflow-y-auto px-5 pb-[calc(var(--sab)+0.75rem)] pt-3">
        <ChipGroup<QuickFocus>
          label="Focus"
          hint="Up to three."
          options={QUICK_FOCUS.map((f) => ({ value: f, label: QUICK_FOCUS_LABELS[f] }))}
          value={req.focus}
          max={3}
          columns={4}
          onChange={(focus) => {
            // Full body replaces the others and vice versa.
            const last = focus[focus.length - 1];
            const next = last === "full_body" ? ["full_body" as const] : focus.filter((f) => f !== "full_body");
            setReq((r) => ({ ...r, focus: next }));
          }}
        />

        {note ? (
          <p className="flex items-start gap-1.5 rounded-2xl bg-amber-500/15 px-3 py-2 text-[11px] font-medium leading-snug text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{note}</span>
          </p>
        ) : null}

        <ChipGroup<number>
          label="Time"
          options={MINUTES.map((m) => ({ value: m, label: `${m} min` }))}
          value={[req.minutes]}
          multiple={false}
          columns={5}
          onChange={([m]) => setReq((r) => ({ ...r, minutes: m ?? r.minutes }))}
        />

        <ChipGroup<EquipmentAccess>
          label="Where / equipment"
          options={EQUIPMENT_ACCESS.map((e) => ({ value: e, label: EQUIPMENT_ACCESS_LABELS[e].label }))}
          value={req.equipment_access ? [req.equipment_access] : []}
          multiple={false}
          columns={2}
          onChange={([e]) =>
            setReq((r) => ({
              ...r,
              equipment_access: e ?? r.equipment_access,
              training_location: e === "full_gym" || e === "basic_gym" ? "gym" : "home",
            }))
          }
        />

        <button
          type="button"
          role="switch"
          aria-checked={req.partner}
          onClick={() => setReq((r) => ({ ...r, partner: !r.partner }))}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3 text-left"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">Training with a partner</span>
              <span className="block text-[11px] text-muted-foreground">Alternate sets — your rest is their set.</span>
            </span>
          </span>
          <span
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors",
              req.partner ? "bg-primary" : "bg-muted",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-5 w-5 rounded-full bg-background shadow transition-transform",
                req.partner ? "translate-x-[1.375rem]" : "translate-x-0.5",
              )}
            />
          </span>
        </button>

        {error ? <p className="text-xs text-destructive">{error}</p> : null}

        <button
          type="button"
          disabled={pending || !req.focus.length}
          onClick={plan}
          className="flex w-full items-center justify-center gap-2 rounded-3xl bg-primary py-4 text-base font-bold text-primary-foreground disabled:opacity-40"
        >
          {pending ? (
            <>
              <SpinIcon spinning className="h-4 w-4" />
              Planning your session…
            </>
          ) : (
            <>
              <Zap className="h-4 w-4" aria-hidden />
              {req.focus.length ? "Plan it & start" : "Pick a focus"}
            </>
          )}
        </button>
      </div>
    </SheetFrame>
  );
}

/** A quick session planned in the last 16 h that hasn't been logged yet. */
export function pendingQuickSession(guest: GuestStore): QuickSessionPlan | null {
  const q = guest.quickSession;
  if (!q) return null;
  const age = Date.now() - new Date(q.created_at).getTime();
  return age >= 0 && age < 16 * 3_600_000 ? q : null;
}

/** Home / Schedule entry point for an unplanned session. */
export function TrainNowCard({
  guest,
  onTrainNow,
  onResume,
  compact,
}: {
  guest: GuestStore;
  onTrainNow: () => void;
  onResume: () => void;
  compact?: boolean;
}) {
  const pendingPlan = pendingQuickSession(guest);
  return (
    <section
      className={cn(
        "rounded-3xl border border-border bg-card",
        compact ? "p-4" : "p-5 md:p-6",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className={cn("font-display font-semibold", compact ? "text-base" : "text-lg md:text-xl")}>
            Not on the plan today?
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground md:text-sm">
            Tell your coach what to hit and how long you have — it plans one session on the spot.
          </p>
        </div>
        <Zap className="h-6 w-6 shrink-0 text-primary" aria-hidden />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onTrainNow}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
        >
          <Zap className="h-4 w-4" aria-hidden />
          Train now
        </button>
        {pendingPlan ? (
          <button
            type="button"
            onClick={onResume}
            className="inline-flex flex-1 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm font-semibold text-primary"
          >
            Resume {pendingPlan.label}
          </button>
        ) : null}
      </div>
    </section>
  );
}
