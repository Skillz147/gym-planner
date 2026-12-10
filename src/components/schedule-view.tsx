"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronRight,
  Clock3,
  Dumbbell,
  ListChecks,
  Timer,
  X,
} from "lucide-react";
import { localDateKey } from "@/lib/check-in";
import type { GuestStore } from "@/lib/guest/types";
import {
  resolveSessionWorkout,
  type SessionWorkout,
} from "@/lib/session-workout";
import { formatInTimezone } from "@/lib/timezone";
import { cn } from "@/lib/utils";

function formatRest(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

function dayHeading(isoUtc: string, timezone: string, todayKey: string): string {
  const key = localDateKey(timezone, new Date(isoUtc));
  if (key === todayKey) return "Today";
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (key === localDateKey(timezone, tomorrow)) return "Tomorrow";
  return formatInTimezone(isoUtc, timezone, "EEEE, MMM d");
}

export function ScheduleView({
  guest,
  onStartGymMode,
}: {
  guest: GuestStore;
  onStartGymMode?: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const tz = guest.profile.timezone;
  const todayKey = localDateKey(tz);

  const upcoming = useMemo(() => {
    return guest.sessions
      .filter((s) => s.status === "planned" && new Date(s.scheduled_at) > new Date())
      .sort((a, b) => +new Date(a.scheduled_at) - +new Date(b.scheduled_at))
      .slice(0, 16)
      .map((session) => ({
        session,
        workout: resolveSessionWorkout(guest, session),
      }));
  }, [guest]);

  const selected = useMemo(() => {
    if (!selectedId) return null;
    return upcoming.find((row) => row.session.id === selectedId) ?? null;
  }, [selectedId, upcoming]);

  const groups = useMemo(() => {
    const map = new Map<
      string,
      { heading: string; rows: typeof upcoming }
    >();
    for (const row of upcoming) {
      const key = localDateKey(tz, new Date(row.session.scheduled_at));
      const heading = dayHeading(row.session.scheduled_at, tz, todayKey);
      const existing = map.get(key);
      if (existing) existing.rows.push(row);
      else map.set(key, { heading, rows: [row] });
    }
    return [...map.values()];
  }, [upcoming, tz, todayKey]);

  const next = upcoming[0] ?? null;

  return (
    <div className="gp-page space-y-5 px-4 py-6 md:px-8 md:py-8">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Schedule</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Tap a session for the full breakdown — sets, reps, and rest.
        </p>
      </div>

      {next?.workout && (
        <button
          type="button"
          onClick={() => setSelectedId(next.session.id)}
          className="w-full rounded-3xl border border-primary/35 bg-primary/10 px-4 py-4 text-left transition-colors hover:bg-primary/15"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                Up next
              </p>
              <p className="mt-1 font-display text-xl font-bold tracking-tight">
                {next.workout.title}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {formatInTimezone(next.session.scheduled_at, tz)} ·{" "}
                {next.session.duration_minutes} min · {next.workout.exercises.length}{" "}
                lifts
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          </div>
        </button>
      )}

      {upcoming.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-border px-4 py-10 text-center md:py-16">
          <CalendarDays className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 font-display text-lg font-semibold">No sessions yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Your week is still being set — check back after Buddy books it.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-5 md:hidden">
            {groups.map((group) => (
              <section key={group.heading} className="space-y-2">
                <h3 className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.heading}
                </h3>
                <ul className="space-y-2">
                  {group.rows.map(({ session, workout }) => (
                    <li key={session.id}>
                      <SessionCard
                        session={session}
                        workout={workout}
                        tz={tz}
                        onOpen={() => setSelectedId(session.id)}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>

          <ul className="hidden gap-3 md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {upcoming.map(({ session, workout }) => (
              <li key={session.id}>
                <SessionCard
                  session={session}
                  workout={workout}
                  tz={tz}
                  onOpen={() => setSelectedId(session.id)}
                  heading={dayHeading(session.scheduled_at, tz, todayKey)}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      <SessionDetailSheet
        open={Boolean(selected)}
        timezone={tz}
        sessionId={selected?.session.id ?? null}
        scheduledAt={selected?.session.scheduled_at ?? null}
        durationMinutes={selected?.session.duration_minutes ?? null}
        workout={selected?.workout ?? null}
        exercises={guest.exercises}
        onClose={() => setSelectedId(null)}
        onStartGymMode={
          onStartGymMode
            ? () => {
                setSelectedId(null);
                onStartGymMode();
              }
            : undefined
        }
      />
    </div>
  );
}

function SessionCard({
  session,
  workout,
  tz,
  onOpen,
  heading,
}: {
  session: GuestStore["sessions"][number];
  workout: SessionWorkout | null;
  tz: string;
  onOpen: () => void;
  heading?: string;
}) {
  const liftCount = workout?.exercises.length ?? 0;
  const preview =
    workout?.lifts.slice(0, 3).join(" · ") || `${session.duration_minutes} min`;
  const more =
    (workout?.lifts.length ?? 0) > 3
      ? ` +${(workout?.lifts.length ?? 0) - 3}`
      : "";

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full w-full items-center gap-3 rounded-2xl border border-border bg-card px-3 py-3 text-left transition-colors hover:bg-muted/40 active:scale-[0.99] md:px-4 md:py-4"
    >
      <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-muted/70 text-center">
        <span className="text-[10px] font-semibold uppercase text-muted-foreground">
          {formatInTimezone(session.scheduled_at, tz, "EEE")}
        </span>
        <span className="font-display text-lg font-bold leading-none">
          {formatInTimezone(session.scheduled_at, tz, "d")}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        {heading ? (
          <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
            {heading}
          </p>
        ) : null}
        <p className="truncate font-display text-base font-semibold tracking-tight">
          {workout?.title ?? "Training"}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {preview}
          {more}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock3 className="h-3 w-3" aria-hidden />
            {formatInTimezone(session.scheduled_at, tz, "h:mm a")}
          </span>
          <span className="inline-flex items-center gap-1">
            <Timer className="h-3 w-3" aria-hidden />
            {session.duration_minutes} min
          </span>
          <span className="inline-flex items-center gap-1">
            <Dumbbell className="h-3 w-3" aria-hidden />
            {liftCount} lift{liftCount === 1 ? "" : "s"}
          </span>
        </div>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}

function SessionDetailSheet({
  open,
  timezone,
  sessionId,
  scheduledAt,
  durationMinutes,
  workout,
  exercises,
  onClose,
  onStartGymMode,
}: {
  open: boolean;
  timezone: string;
  sessionId: string | null;
  scheduledAt: string | null;
  durationMinutes: number | null;
  workout: SessionWorkout | null;
  exercises: GuestStore["exercises"];
  onClose: () => void;
  onStartGymMode?: () => void;
}) {
  if (!open || !sessionId || !scheduledAt || !workout) return null;

  const rows = [...workout.exercises]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((row, index) => {
      const meta = exercises.find((e) => e.id === row.exercise_id);
      return { row, meta, index };
    });

  return (
    <div className="gp-sheet-root">
      <button
        type="button"
        className="gp-sheet-backdrop"
        aria-label="Close"
        onClick={onClose}
      />
      <section className="gp-sheet-panel">
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-4">
          <div className="min-w-0">
            <p className="font-display text-xl font-bold tracking-tight">
              {workout.title}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatInTimezone(scheduledAt, timezone)}
              {durationMinutes != null ? ` · ${durationMinutes} min` : ""}
            </p>
            {workout.planDay.focus ? (
              <p className="mt-1 text-xs text-muted-foreground">{workout.planDay.focus}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 pb-[max(1.25rem,var(--sab))] pt-1">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
            <ListChecks className="h-3.5 w-3.5" aria-hidden />
            {rows.length} exercise{rows.length === 1 ? "" : "s"}
          </div>

          <ol className="space-y-2.5">
            {rows.map(({ row, meta, index }) => (
              <li
                key={row.id}
                className="rounded-2xl border border-border bg-background px-3.5 py-3"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={cn(
                      "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      "bg-primary/15 text-primary",
                    )}
                  >
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">
                      {meta?.name ?? "Exercise"}
                    </p>
                    {meta?.muscle_groups?.length ? (
                      <p className="mt-0.5 text-[11px] capitalize text-muted-foreground">
                        {meta.muscle_groups.join(" · ")}
                      </p>
                    ) : null}

                    <div className="mt-2.5 grid grid-cols-3 gap-2">
                      <DetailChip label="Sets" value={String(row.target_sets)} />
                      <DetailChip
                        label="Reps"
                        value={`${row.reps_min}–${row.reps_max}`}
                      />
                      <DetailChip
                        label="Rest"
                        value={formatRest(row.rest_seconds)}
                      />
                    </div>

                    {row.notes ? (
                      <p className="mt-2 text-xs text-muted-foreground">{row.notes}</p>
                    ) : null}
                    {meta?.instructions ? (
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        {meta.instructions}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {onStartGymMode ? (
            <button
              type="button"
              onClick={onStartGymMode}
              className="mt-4 mb-2 w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground"
            >
              Start Gym Mode
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function DetailChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/60 px-2 py-1.5 text-center">
      <p className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums">{value}</p>
    </div>
  );
}
