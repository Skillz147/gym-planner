"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { Check, ChevronLeft, ChevronRight, Timer, Zap } from "lucide-react";
import { addGuestWorkout } from "@/lib/guest/repository";
import type { ActiveLogTarget } from "@/lib/session-workout";
import { EXERCISE_BY_ID } from "@/lib/training/library";
import { formatReps } from "@/lib/training/progression";
import { extraSessionAdjustment, targetsForDay } from "@/lib/training/store";
import { afterWorkoutLogged } from "@/lib/training/after-workout";
import { CoachNote, RpeChips, TargetLine } from "./coach-ui";
import type { GuestStore, GuestTrophy, GuestWorkoutSet } from "@/lib/guest/types";
import type { SessionShareInput } from "@/lib/session-share";
import {
  bindWakeLockVisibility,
  disableWakeLock,
  enableWakeLock,
  isWakeLockSupported,
} from "@/lib/wake-lock";
import { formatInTimezone } from "@/lib/timezone";
import { cn } from "@/lib/utils";
import { SheetFrame } from "./sheet-frame";
import { SheetHeader } from "./sheet-header";

export function GymMode({
  open,
  guest,
  target,
  onClose,
  onRefresh,
  onTrophiesEarned,
  onSessionShared,
}: {
  open: boolean;
  guest: GuestStore;
  target: ActiveLogTarget;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onTrophiesEarned?: (trophies: GuestTrophy[]) => void;
  onSessionShared?: (summary: SessionShareInput) => void;
}) {
  const [pending, startTransition] = useTransition();
  const [startedAt] = useState(() => new Date().toISOString());
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [loggedSets, setLoggedSets] = useState<GuestWorkoutSet[]>([]);
  const [inputs, setInputs] = useState<
    Record<string, { weight: number; reps: number; rpe: number | null }>
  >({});
  const [restLeft, setRestLeft] = useState(0);
  const [wakeOn, setWakeOn] = useState(false);
  const [wakeSupported] = useState(() => isWakeLockSupported());

  const exercises = useMemo(
    () =>
      target.exercises.map((ex) => ({
        row: ex,
        meta: guest.exercises.find((e) => e.id === ex.exercise_id),
        lib: EXERCISE_BY_ID.get(ex.exercise_id),
      })),
    [target.exercises, guest.exercises],
  );
  const targets = useMemo(
    () => targetsForDay(guest, target.planDay, undefined, target.quick ? null : target.session),
    [guest, target.planDay, target.quick, target.session],
  );
  const adjustment = useMemo(
    () => (target.quick ? null : extraSessionAdjustment(guest, target.session, target.planDay)),
    [guest, target.quick, target.session, target.planDay],
  );
  const coachNotes = target.quick ? target.quick.notes : adjustment ? [adjustment.reason] : [];

  const current = exercises[exerciseIndex] ?? exercises[0];
  const unit = guest.profile.units === "imperial" ? "lb" : "kg";

  useEffect(() => {
    if (!open) return;
    setExerciseIndex(0);
    setLoggedSets([]);
    setRestLeft(0);
    const next: Record<string, { weight: number; reps: number; rpe: number | null }> = {};
    for (const { row } of exercises) {
      const t = targets.get(row.exercise_id);
      next[row.exercise_id] = { weight: t?.weight ?? 0, reps: t?.reps ?? row.reps_min, rpe: null };
    }
    setInputs(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, target.session.id, target.planDay.id]);

  useEffect(() => {
    if (!open) {
      void disableWakeLock();
      setWakeOn(false);
      return;
    }
    let unbind = () => {};
    void (async () => {
      const ok = await enableWakeLock();
      setWakeOn(ok);
      unbind = bindWakeLockVisibility();
    })();
    return () => {
      unbind();
      void disableWakeLock();
    };
  }, [open]);

  useEffect(() => {
    if (restLeft <= 0) return;
    const id = window.setInterval(() => {
      setRestLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restLeft > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!current) return null;

  const done = loggedSets.filter((s) => s.exercise_id === current.row.exercise_id);
  const currentTarget = targets.get(current.row.exercise_id);
  const vals = inputs[current.row.exercise_id] ?? {
    weight: currentTarget?.weight ?? 0,
    reps: currentTarget?.reps ?? current.row.reps_min,
    rpe: null,
  };
  const timed = Boolean(current.lib?.timed);
  const loadable = current.lib?.loadable ?? true;
  const setTarget = currentTarget?.sets ?? current.row.target_sets;
  const resting = restLeft > 0;
  const totalTarget = exercises.reduce(
    (n, e) => n + (targets.get(e.row.exercise_id)?.sets ?? e.row.target_sets),
    0,
  );
  const totalDone = loggedSets.length;

  function logSet() {
    const setNumber = done.length + 1;
    if (setNumber > setTarget + 2) return;
    const entry: GuestWorkoutSet = {
      id: crypto.randomUUID(),
      exercise_id: current.row.exercise_id,
      set_number: setNumber,
      reps: vals.reps,
      weight_kg: loadable || vals.weight > 0 ? vals.weight : null,
      rpe: vals.rpe,
    };
    setLoggedSets((prev) => [...prev, entry]);
    setInputs((prev) => ({ ...prev, [current.row.exercise_id]: { ...vals, rpe: null } }));
    setRestLeft(currentTarget?.rest_seconds || current.row.rest_seconds || 90);
  }

  function finish() {
    if (loggedSets.length === 0) return;
    const setsSnapshot = loggedSets;
    const exerciseIds = new Set(setsSnapshot.map((s) => s.exercise_id));
    const completedAt = new Date();
    const durationMinutes = Math.max(
      1,
      Math.round(
        (completedAt.getTime() - new Date(startedAt).getTime()) / 60_000,
      ),
    );
    const workoutId = crypto.randomUUID();
    startTransition(async () => {
      const quick = target.quick;
      const { newlyEarned } = await addGuestWorkout({
        id: workoutId,
        day_label: target.planDay.label,
        user_plan_day_id: quick ? null : target.planDay.id,
        scheduled_session_id: quick ? null : target.session.id,
        started_at: startedAt,
        completed_at: completedAt.toISOString(),
        sets: setsSnapshot,
        ...(quick
          ? {
              extra: {
                focus: quick.focus,
                partner: quick.partner,
                minutes: quick.minutes,
                source: quick.source,
                exercises: quick.exercises.map((e) => ({
                  exercise_id: e.exercise_id,
                  sets: e.sets,
                  reps_min: e.reps_min,
                  reps_max: e.reps_max,
                  rest_seconds: e.rest_seconds,
                  rir: e.rir,
                })),
              },
            }
          : {}),
      });
      await onRefresh();
      onSessionShared?.({
        title: target.title,
        athleteName:
          guest.buddyProfile?.preferred_name || guest.profile.display_name,
        setCount: setsSnapshot.length,
        exerciseCount: exerciseIds.size,
        durationMinutes,
        lifts: target.lifts,
        whenLabel: formatInTimezone(
          completedAt.toISOString(),
          guest.profile.timezone,
          "EEE, MMM d · h:mm a",
        ),
      });
      if (newlyEarned.length) onTrophiesEarned?.(newlyEarned);
      void afterWorkoutLogged(workoutId).then(() => onRefresh());
      onClose();
    });
  }

  const restMin = Math.floor(restLeft / 60);
  const restSec = String(restLeft % 60).padStart(2, "0");

  return (
    <SheetFrame
      open={open}
      onClose={onClose}
      closeLabel="Exit gym mode"
      zIndex={60}
      panelClassName="gp-gym-sheet"
    >
        <SheetHeader
          icon={Zap}
          eyebrow={target.quick ? "Gym Mode · Extra session" : "Gym Mode"}
          title={target.title}
          subtitle={`${totalDone}/${totalTarget} sets logged`}
          meta={[
            ...(wakeSupported
              ? [wakeOn ? "Stay awake on" : "Stay awake off"]
              : []),
            `Lift ${exerciseIndex + 1}/${exercises.length}`,
          ]}
          onClose={onClose}
          closeLabel="Exit gym mode"
        />

        {resting ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 pb-5">
            <Timer className="h-10 w-10 text-primary" />
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Rest
            </p>
            <p className="font-display text-7xl font-bold tabular-nums tracking-tight">
              {restMin}:{restSec}
            </p>
            <p className="text-center text-sm text-muted-foreground">
              Next: {current.meta?.name ?? "Exercise"} · set {done.length + 1}
            </p>
            <button
              type="button"
              onClick={() => setRestLeft(0)}
              className="mt-4 rounded-2xl border border-border px-6 py-3 text-sm font-semibold"
            >
              Skip rest
            </button>
          </div>
        ) : (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 pt-3">
              <div className="mb-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={exerciseIndex <= 0}
                  onClick={() => setExerciseIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-border disabled:opacity-30"
                  aria-label="Previous exercise"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Lift {exerciseIndex + 1} / {exercises.length}
                </p>
                <button
                  type="button"
                  disabled={exerciseIndex >= exercises.length - 1}
                  onClick={() =>
                    setExerciseIndex((i) =>
                      Math.min(exercises.length - 1, i + 1),
                    )
                  }
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-border disabled:opacity-30"
                  aria-label="Next exercise"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              <h2 className="font-display text-3xl font-bold tracking-tight">
                {current.lib?.name ?? current.meta?.name ?? "Exercise"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {setTarget} sets · {formatReps(current.row.exercise_id, current.row.reps_min, current.row.reps_max)}
                {timed ? "" : " reps"} · {current.row.rest_seconds}s rest
              </p>
              {currentTarget ? (
                <TargetLine target={currentTarget} units={guest.profile.units} className="mt-3" />
              ) : null}
              {current.row.notes ? (
                <p className="mt-2 text-xs text-muted-foreground">{current.row.notes}</p>
              ) : null}
              {exerciseIndex === 0 && done.length === 0 && coachNotes.length > 0 ? (
                <div className="mt-3 space-y-1.5">
                  {coachNotes.map((n, i) => (
                    <CoachNote key={i} tone={i === 0 && target.quick?.fatigue.length ? "warn" : "info"}>
                      {n}
                    </CoachNote>
                  ))}
                  {target.planDay.warmup ? (
                    <p className="text-[11px] text-muted-foreground">Warm-up: {target.planDay.warmup}</p>
                  ) : null}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap gap-1.5">
                {Array.from({ length: setTarget }, (_, i) => {
                  const set = done[i];
                  return (
                    <span
                      key={i}
                      className={cn(
                        "inline-flex min-w-[3.25rem] items-center justify-center rounded-xl px-2 py-2 text-xs font-semibold",
                        set
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {set ? (
                        <>
                          <Check className="mr-1 h-3 w-3" />
                          {set.weight_kg != null && set.weight_kg > 0
                            ? `${set.weight_kg}${unit}×`
                            : ""}
                          {set.reps}
                          {timed ? "s" : ""}
                        </>
                      ) : (
                        `Set ${i + 1}`
                      )}
                    </span>
                  );
                })}
              </div>

              <div className={cn("mt-6 grid gap-3", loadable ? "grid-cols-2" : "grid-cols-1")}>
                {loadable && (
                <label className="text-xs font-medium text-muted-foreground">
                  Weight ({unit})
                  <input
                    type="number"
                    inputMode="decimal"
                    className="mt-2 w-full rounded-2xl border border-border bg-background px-4 py-4 text-2xl font-bold tabular-nums text-foreground"
                    value={vals.weight}
                    onChange={(e) =>
                      setInputs((prev) => ({
                        ...prev,
                        [current.row.exercise_id]: {
                          ...vals,
                          weight: Number(e.target.value),
                        },
                      }))
                    }
                  />
                </label>
                )}
                <label className="text-xs font-medium text-muted-foreground">
                  {timed ? "Seconds" : "Reps"}
                  <input
                    type="number"
                    inputMode="numeric"
                    className="mt-2 w-full rounded-2xl border border-border bg-background px-4 py-4 text-2xl font-bold tabular-nums text-foreground"
                    value={vals.reps}
                    onChange={(e) =>
                      setInputs((prev) => ({
                        ...prev,
                        [current.row.exercise_id]: {
                          ...vals,
                          reps: Number(e.target.value),
                        },
                      }))
                    }
                  />
                </label>
              </div>
              {!timed && (
                <RpeChips
                  className="mt-3 pb-2"
                  value={vals.rpe}
                  onChange={(rpe) =>
                    setInputs((prev) => ({
                      ...prev,
                      [current.row.exercise_id]: { ...vals, rpe },
                    }))
                  }
                />
              )}
            </div>

            <div className="shrink-0 space-y-2.5 border-t border-border px-5 pb-[calc(var(--sab)+0.75rem)] pt-3">
              <button
                type="button"
                onClick={logSet}
                className="w-full rounded-3xl bg-primary py-4 text-base font-bold text-primary-foreground"
              >
                Log set {done.length + 1}
              </button>
              {done.length >= setTarget &&
                exerciseIndex < exercises.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setExerciseIndex((i) => i + 1)}
                    className="w-full rounded-3xl border border-border py-3.5 text-sm font-semibold"
                  >
                    Next lift
                  </button>
                )}
              <button
                type="button"
                disabled={pending || loggedSets.length === 0}
                onClick={finish}
                className="w-full rounded-3xl border border-primary/40 bg-primary/10 py-3.5 text-sm font-semibold text-primary disabled:opacity-40"
              >
                {pending ? "Saving…" : "Finish session"}
              </button>
            </div>
          </>
        )}
    </SheetFrame>
  );
}
