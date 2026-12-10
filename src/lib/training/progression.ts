/**
 * Progression engine — reads logged sets (load, reps, RPE, gaps) and sets the
 * next session's targets with double progression, novice linear progression,
 * stall/plateau handling, return-from-break resets and deloads.
 */
import type { ExperienceLevel, Goal, Units } from "@/types/database";
import { EXERCISE_BY_ID } from "./library";
import { loadIncrement } from "./rules";
import type {
  LoggedSession,
  LoggedSet,
  NextTarget,
  ProgramDay,
  ProgramExercise,
  SessionFeedback,
} from "./types";

const DAY = 24 * 60 * 60 * 1000;

function roundLoad(w: number, units: Units): number {
  const step = units === "imperial" ? 2.5 : 0.5;
  return Math.max(0, Math.round(w / step) * step);
}

function fmtLoad(w: number, units: Units): string {
  const n = String(Math.round(w * 10) / 10);
  return `${n} ${units === "imperial" ? "lb" : "kg"}`;
}

export function startingLoad(
  exerciseId: string,
  units: Units,
  level: ExperienceLevel | null,
): number | null {
  const ex = EXERCISE_BY_ID.get(exerciseId);
  if (!ex || !ex.loadable) return null;
  const imperial = units === "imperial";
  const beginner = (level ?? "beginner") === "beginner";
  const tags = ex.equipment_tags;
  if (tags.includes("barbell") || tags.includes("trap_bar")) return imperial ? 45 : 20;
  if (tags.includes("dumbbell") || tags.includes("kettlebell")) {
    if (!ex.compound) return imperial ? (beginner ? 10 : 15) : beginner ? 4 : 6;
    return imperial ? (beginner ? 15 : 25) : beginner ? 6 : 10;
  }
  if (tags.some((t) => t === "machine" || t === "cable_machine" || t === "smith_machine")) {
    if (!ex.compound) return imperial ? (beginner ? 20 : 30) : beginner ? 10 : 15;
    return imperial ? (beginner ? 40 : 70) : beginner ? 20 : 30;
  }
  return null;
}

function isLowerBody(exerciseId: string): boolean {
  const p = EXERCISE_BY_ID.get(exerciseId)?.pattern;
  return p === "squat" || p === "hinge" || p === "lunge" || p === "glute";
}

/** Sessions that include this exercise, newest first. */
export function historyFor(history: LoggedSession[], exerciseId: string) {
  return history
    .filter((s) => s.completed_at && s.sets.some((x) => x.exercise_id === exerciseId && x.reps != null))
    .sort((a, b) => +new Date(b.started_at) - +new Date(a.started_at))
    .map((s) => ({
      at: s.started_at,
      sets: s.sets
        .filter((x) => x.exercise_id === exerciseId && x.reps != null)
        .sort((a, b) => a.set_number - b.set_number),
    }));
}

function topWeight(sets: LoggedSet[]): number | null {
  const ws = sets.map((s) => s.weight_kg).filter((w): w is number => w != null && w > 0);
  return ws.length ? Math.max(...ws) : null;
}

function avgRpe(sets: LoggedSet[]): number | null {
  const r = sets.map((s) => s.rpe).filter((v): v is number => typeof v === "number" && v > 0);
  return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null;
}

function sessionBelowRange(sets: LoggedSet[], repsMin: number): boolean {
  const below = sets.filter((s) => (s.reps ?? 0) < repsMin).length;
  return below >= Math.ceil(sets.length / 2);
}

export type ProgressionContext = {
  units: Units;
  level: ExperienceLevel | null;
  goal?: Goal | null;
  deload?: boolean;
  now?: Date;
};

export function nextTargetFor(
  rx: ProgramExercise,
  history: LoggedSession[],
  ctx: ProgressionContext,
): NextTarget {
  const now = ctx.now ?? new Date();
  const ex = EXERCISE_BY_ID.get(rx.exercise_id);
  const loadable = ex?.loadable ?? true;
  const base: NextTarget = {
    exercise_id: rx.exercise_id,
    sets: rx.sets,
    reps: rx.reps_min,
    reps_min: rx.reps_min,
    reps_max: rx.reps_max,
    weight: null,
    rest_seconds: rx.rest_seconds,
    rir: rx.rir,
    status: "start",
    reason: "",
  };
  const past = historyFor(history, rx.exercise_id);
  const unitWord = ex?.timed ? "seconds" : "reps";

  let target: NextTarget;
  if (!past.length) {
    const w = startingLoad(rx.exercise_id, ctx.units, ctx.level);
    target = {
      ...base,
      weight: w,
      reps: Math.round((rx.reps_min + rx.reps_max) / 2),
      status: "start",
      reason: loadable
        ? `First time — start light enough to finish every set with ~${Math.max(2, rx.rir)} ${unitWord} left in the tank, then log it.`
        : `First time — find a version you can do for ${rx.reps_min}–${rx.reps_max} ${unitWord} with good form.`,
    };
  } else {
    const last = past[0]!;
    const sets = last.sets;
    const lastW = topWeight(sets);
    const rpe = avgRpe(sets);
    const reps = sets.map((s) => s.reps ?? 0);
    const minReps = Math.min(...reps);
    const allTop = sets.length >= Math.max(1, rx.sets - 1) && reps.every((r) => r >= rx.reps_max);
    const below = sessionBelowRange(sets, rx.reps_min);
    const gapDays = (now.getTime() - new Date(last.at).getTime()) / DAY;
    const inc = loadIncrement({
      units: ctx.units,
      lowerBody: isLowerBody(rx.exercise_id),
      dumbbell: Boolean(ex?.equipment_tags.includes("dumbbell")),
      level: ctx.level,
    });
    const novice =
      (ctx.level ?? "beginner") === "beginner" && Boolean(ex?.compound) && loadable;
    const mid = Math.ceil((rx.reps_min + rx.reps_max) / 2);

    // consecutive stalls (below range at same-or-heavier load)
    let stalls = 0;
    for (const s of past.slice(0, 4)) {
      if (sessionBelowRange(s.sets, rx.reps_min)) stalls += 1;
      else break;
    }

    if (gapDays > 28 && loadable && lastW != null) {
      target = {
        ...base,
        weight: roundLoad(lastW * 0.8, ctx.units),
        reps: rx.reps_min,
        status: "return",
        reason: `Welcome back — it's been ${Math.round(gapDays / 7)} weeks, so we restart ~20% lighter and build up fast.`,
      };
    } else if (gapDays > 14 && loadable && lastW != null) {
      target = {
        ...base,
        weight: roundLoad(lastW * 0.9, ctx.units),
        reps: rx.reps_min,
        status: "return",
        reason: `About ${Math.round(gapDays)} days off this lift — ~10% lighter today to ease back in.`,
      };
    } else if (!loadable || lastW == null) {
      if (allTop) {
        const lo = Math.min(rx.reps_min + 2, ex?.timed ? 120 : 25);
        const hi = Math.min(rx.reps_max + 2, ex?.timed ? 150 : 30);
        target = {
          ...base,
          reps_min: lo,
          reps_max: hi,
          reps: lo,
          status: "increase",
          reason: `You hit ${rx.reps_max} on every set — range moves up to ${lo}–${hi}. Slow the lowering or try a harder variation when ready.`,
        };
      } else {
        const aim = Math.min(rx.reps_max, Math.max(rx.reps_min, minReps + 1));
        target = {
          ...base,
          reps: aim,
          status: "add_reps",
          reason: `Last time your lowest set was ${minReps}. Aim for ${aim}+ on every set.`,
        };
      }
    } else if (allTop && (rpe == null || rpe <= 9)) {
      target = {
        ...base,
        weight: roundLoad(lastW + inc, ctx.units),
        reps: rx.reps_min,
        status: "increase",
        reason: `You hit ${rx.reps_max} on every set at ${fmtLoad(lastW, ctx.units)} — add ${fmtLoad(inc, ctx.units)} and restart at ${rx.reps_min}.`,
      };
    } else if (allTop) {
      target = {
        ...base,
        weight: lastW,
        reps: rx.reps_max,
        status: "hold",
        reason: `Top reps, but it was a grind (RPE ${rpe?.toFixed(1)}). Same load until it feels smoother.`,
      };
    } else if (novice && minReps >= mid && (rpe == null || rpe <= 8.5)) {
      target = {
        ...base,
        weight: roundLoad(lastW + inc, ctx.units),
        reps: rx.reps_min,
        status: "increase",
        reason: `Beginner gains: solid sets at ${fmtLoad(lastW, ctx.units)}, so add ${fmtLoad(inc, ctx.units)} this time.`,
      };
    } else if (rpe != null && rpe <= 6.5 && minReps >= rx.reps_min) {
      target = {
        ...base,
        weight: roundLoad(lastW + inc, ctx.units),
        reps: rx.reps_min,
        status: "increase",
        reason: `That felt easy (RPE ${rpe.toFixed(1)}) — add ${fmtLoad(inc, ctx.units)}.`,
      };
    } else if (below && stalls >= 2) {
      const lighter = roundLoad(lastW * 0.9, ctx.units);
      target = {
        ...base,
        weight: lighter,
        reps: rx.reps_min,
        status: stalls >= 3 ? "swap" : "reduce",
        reason:
          stalls >= 3
            ? `Stuck for ${stalls} sessions — drop to ${fmtLoad(lighter, ctx.units)} and consider swapping to a variation for a few weeks.`
            : `Two tough sessions in a row — drop ~10% to ${fmtLoad(lighter, ctx.units)} and build back up with clean reps.`,
      };
    } else if (below) {
      target = {
        ...base,
        weight: lastW,
        reps: rx.reps_min,
        status: "hold",
        reason: `Came in under ${rx.reps_min} reps last time — same ${fmtLoad(lastW, ctx.units)}, aim for ${rx.reps_min}+ on each set.`,
      };
    } else {
      const aim = Math.min(rx.reps_max, Math.max(rx.reps_min, minReps + 1));
      target = {
        ...base,
        weight: lastW,
        reps: aim,
        status: "add_reps",
        reason: `Same ${fmtLoad(lastW, ctx.units)} — add a rep: aim for ${aim} on every set, then the load goes up.`,
      };
    }
  }

  if (ctx.deload) {
    target = {
      ...target,
      sets: Math.max(1, Math.round(target.sets * 0.6)),
      weight: target.weight != null ? roundLoad(target.weight * 0.9, ctx.units) : null,
      rir: Math.min(5, target.rir + 2),
      status: "deload",
      reason: "Deload week: fewer sets and ~10% lighter so you come back fresher and stronger.",
    };
  }
  return target;
}

/** Deload check: planned cadence or fatigue signals from recent RPE / stalls. */
export function deloadStatus(input: {
  history: LoggedSession[];
  startedAt?: string | null;
  everyWeeks: number;
  deloadUntil?: string | null;
  lastDeloadAt?: string | null;
  now?: Date;
}): { active: boolean; reason: string | null } {
  const now = input.now ?? new Date();
  if (input.deloadUntil && new Date(input.deloadUntil) > now) {
    return { active: true, reason: "You asked for an easier week — recovery first." };
  }
  const done = input.history
    .filter((h) => h.completed_at)
    .sort((a, b) => +new Date(b.started_at) - +new Date(a.started_at));
  const anchor = input.lastDeloadAt ?? input.startedAt;
  if (input.everyWeeks > 0 && anchor) {
    const weeks = Math.floor((now.getTime() - new Date(anchor).getTime()) / (7 * DAY));
    const sinceAnchor = done.filter((h) => new Date(h.started_at) > new Date(anchor)).length;
    if (weeks >= input.everyWeeks - 1 && weeks < input.everyWeeks && sinceAnchor >= (input.everyWeeks - 1) * 2) {
      return { active: true, reason: `Week ${input.everyWeeks} of your block — planned lighter week.` };
    }
  }
  const recent = done.slice(0, 3);
  if (recent.length >= 3) {
    const rpes = recent.map((s) => avgRpe(s.sets)).filter((v): v is number => v != null);
    if (rpes.length >= 3 && rpes.every((r) => r >= 9.2)) {
      return { active: true, reason: "Your last three sessions were all near-max effort — a lighter week will help you bounce back." };
    }
  }
  return { active: false, reason: null };
}

function e1rm(weight: number, reps: number): number {
  return weight * (1 + reps / 30);
}

/** Rule-based coaching feedback for a just-finished session. */
export function sessionFeedbackRules(input: {
  session: LoggedSession;
  day: Pick<ProgramDay, "label" | "exercises"> | null;
  history: LoggedSession[];
  ctx: ProgressionContext;
  name?: string;
  style?: "tough" | "balanced" | "supportive";
}): SessionFeedback & { next: NextTarget[] } {
  const { session, day, ctx } = input;
  const prior = input.history.filter((h) => h.id !== session.id);
  const planned = day?.exercises.reduce((n, e) => n + e.sets, 0) ?? 0;
  const done = session.sets.length;
  const highlights: string[] = [];
  const adjustments: string[] = [];
  const next: NextTarget[] = [];

  const byEx = new Map<string, LoggedSet[]>();
  for (const s of session.sets) {
    const list = byEx.get(s.exercise_id) ?? [];
    list.push(s);
    byEx.set(s.exercise_id, list);
  }
  for (const [id, sets] of byEx) {
    const ex = EXERCISE_BY_ID.get(id);
    const name = ex?.name ?? "Lift";
    const prev = historyFor(prior, id)[0];
    const best = sets.reduce(
      (acc, s) => {
        const v = s.weight_kg && s.reps ? e1rm(s.weight_kg, s.reps) : s.reps ?? 0;
        return v > acc.v ? { v, s } : acc;
      },
      { v: 0, s: sets[0]! },
    );
    if (prev) {
      const prevBest = Math.max(
        ...prev.sets.map((s) => (s.weight_kg && s.reps ? e1rm(s.weight_kg, s.reps) : s.reps ?? 0)),
      );
      if (best.v > prevBest * 1.005) {
        highlights.push(
          best.s.weight_kg
            ? `${name}: ${fmtLoad(best.s.weight_kg, ctx.units)} × ${best.s.reps} — better than last time.`
            : `${name}: ${best.s.reps} reps — more than last time.`,
        );
      }
    }
  }
  const rx = day?.exercises ?? [];
  const merged = [session, ...prior];
  for (const r of rx) {
    if (!byEx.has(r.exercise_id)) continue;
    const t = nextTargetFor(r, merged, { ...ctx, deload: false });
    next.push(t);
    const name = EXERCISE_BY_ID.get(r.exercise_id)?.name ?? "Lift";
    if (t.status === "increase") {
      adjustments.push(
        t.weight != null
          ? `${name}: up to ${fmtLoad(t.weight, ctx.units)} next time.`
          : `${name}: rep range moves up to ${t.reps_min}–${t.reps_max}.`,
      );
    } else if (t.status === "reduce" || t.status === "swap") {
      adjustments.push(`${name}: ${t.reason}`);
    }
  }
  const skipped = rx.filter((r) => !byEx.has(r.exercise_id)).map((r) => EXERCISE_BY_ID.get(r.exercise_id)?.name ?? "a lift");
  const rpe = avgRpe(session.sets);
  if (planned && done >= planned) highlights.unshift(`All ${planned} planned sets done.`);
  if (skipped.length) adjustments.push(`Skipped ${skipped.slice(0, 2).join(" and ")} — fine once, keep it in next time.`);
  if (rpe != null && rpe >= 9.3) adjustments.push("Effort ran very high — keep 1–2 reps in reserve next time.");

  const name = input.name?.trim();
  const pct = planned ? Math.round((Math.min(done, planned) / planned) * 100) : 100;
  const style = input.style ?? "balanced";
  const headline =
    pct >= 100
      ? style === "tough"
        ? "Session done. Now recover and come back heavier."
        : style === "supportive"
          ? `Great work${name ? `, ${name}` : ""} — full session done!`
          : `Solid session${name ? `, ${name}` : ""}.`
      : pct >= 60
        ? style === "tough"
          ? `${pct}% of the plan. Finish the job next time.`
          : `Good work — ${pct}% of the plan done.`
        : style === "supportive"
          ? "Showing up counts. Short sessions still move you forward."
          : `Short one — ${pct}% done. Consistency wins, keep showing up.`;
  const message = adjustments.length
    ? `Next time: ${adjustments[0]}`
    : highlights.length
      ? "Keep the same loads and add a rep where you can."
      : "Log RPE on your sets so I can tune the loads better.";
  return {
    headline,
    message,
    highlights: highlights.slice(0, 4),
    adjustments: adjustments.slice(0, 5),
    source: "rules",
    created_at: new Date().toISOString(),
    next,
  };
}

/** Human-friendly rep/seconds formatting for timed holds and intervals. */
export function formatReps(exerciseId: string, min: number, max: number): string {
  const ex = EXERCISE_BY_ID.get(exerciseId);
  if (ex?.timed) {
    if (max >= 300) return `${Math.round(min / 60)}–${Math.round(max / 60)} min`;
    return `${min}–${max}s`;
  }
  return min === max ? `${min}` : `${min}–${max}`;
}
