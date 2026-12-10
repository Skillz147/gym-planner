/**
 * Deterministic program generator — the fallback (and the guard rails) for the
 * AI planner. Builds a split from days/level/preference, fills movement slots
 * from the library while respecting equipment, injuries and level, then fits
 * the session to the athlete's time budget and checks weekly volume.
 */
import type { ExperienceLevel, Goal } from "@/types/database";
import {
  EXERCISE_BY_ID,
  EXERCISE_LIBRARY,
  equipmentForAccess,
  exerciseFits,
} from "./library";
import {
  MAJOR_MUSCLES,
  SPLIT_NAMES,
  WARMUP_MINUTES,
  chooseSplit,
  deloadEveryWeeks,
  doseFor,
  exerciseMinutes,
  weeklySetRange,
} from "./rules";
import {
  INJURY_LABELS,
  type FocusArea,
  type InjuryArea,
  type LibraryExercise,
  type MovementPattern,
  type Muscle,
  type ProgramDay,
  type ProgramExercise,
  type ResolvedProgram,
  type Split,
  type TrainingProfile,
} from "./types";

export type Role = "main" | "secondary" | "accessory" | "finisher";
type Slot = { patterns: MovementPattern[]; role: Role };
type DayTemplate = { label: string; slots: Slot[]; kind: "full" | "upper" | "lower" | "push" | "pull" | "legs" | "other" };

const S = (role: Role, ...patterns: MovementPattern[]): Slot => ({ role, patterns });

const FULL_A: DayTemplate = {
  label: "Full body A",
  kind: "full",
  slots: [
    S("main", "squat"),
    S("main", "horizontal_push"),
    S("secondary", "horizontal_pull"),
    S("secondary", "hinge", "glute"),
    S("accessory", "lateral_delt", "rear_delt"),
    S("accessory", "core"),
  ],
};
const FULL_B: DayTemplate = {
  label: "Full body B",
  kind: "full",
  slots: [
    S("main", "hinge"),
    S("main", "vertical_pull", "horizontal_pull"),
    S("secondary", "vertical_push", "horizontal_push"),
    S("secondary", "lunge"),
    S("accessory", "biceps", "triceps"),
    S("accessory", "core"),
  ],
};
const FULL_C: DayTemplate = {
  label: "Full body C",
  kind: "full",
  slots: [
    S("main", "squat", "lunge"),
    S("main", "horizontal_pull"),
    S("secondary", "horizontal_push"),
    S("secondary", "glute", "hinge"),
    S("accessory", "rear_delt", "lateral_delt"),
    S("accessory", "triceps", "biceps"),
    S("accessory", "core"),
  ],
};
const UPPER_A: DayTemplate = {
  label: "Upper A",
  kind: "upper",
  slots: [
    S("main", "horizontal_push"),
    S("main", "horizontal_pull"),
    S("secondary", "vertical_push"),
    S("secondary", "vertical_pull"),
    S("accessory", "lateral_delt"),
    S("accessory", "biceps"),
    S("accessory", "triceps"),
  ],
};
const UPPER_B: DayTemplate = {
  label: "Upper B",
  kind: "upper",
  slots: [
    S("main", "vertical_pull", "horizontal_pull"),
    S("main", "vertical_push", "horizontal_push"),
    S("secondary", "horizontal_push"),
    S("secondary", "horizontal_pull"),
    S("accessory", "rear_delt"),
    S("accessory", "triceps"),
    S("accessory", "biceps"),
  ],
};
const LOWER_A: DayTemplate = {
  label: "Lower A",
  kind: "lower",
  slots: [
    S("main", "squat"),
    S("secondary", "hinge"),
    S("secondary", "lunge"),
    S("accessory", "hamstring_iso", "glute"),
    S("accessory", "calf"),
    S("accessory", "core"),
  ],
};
const LOWER_B: DayTemplate = {
  label: "Lower B",
  kind: "lower",
  slots: [
    S("main", "hinge", "glute"),
    S("secondary", "squat", "lunge"),
    S("secondary", "glute"),
    S("accessory", "quad_iso", "lunge"),
    S("accessory", "calf"),
    S("accessory", "core"),
  ],
};
const PUSH: DayTemplate = {
  label: "Push",
  kind: "push",
  slots: [
    S("main", "horizontal_push"),
    S("secondary", "vertical_push"),
    S("secondary", "horizontal_push"),
    S("accessory", "chest_iso", "horizontal_push"),
    S("accessory", "lateral_delt"),
    S("accessory", "triceps"),
  ],
};
const PULL: DayTemplate = {
  label: "Pull",
  kind: "pull",
  slots: [
    S("main", "vertical_pull", "horizontal_pull"),
    S("secondary", "horizontal_pull"),
    S("secondary", "hinge"),
    S("accessory", "rear_delt"),
    S("accessory", "biceps"),
    S("accessory", "biceps"),
  ],
};
const LEGS: DayTemplate = {
  label: "Legs",
  kind: "legs",
  slots: [
    S("main", "squat"),
    S("secondary", "hinge"),
    S("secondary", "lunge"),
    S("accessory", "hamstring_iso", "glute"),
    S("accessory", "quad_iso", "glute"),
    S("accessory", "calf"),
    S("accessory", "core"),
  ],
};
const CHEST_TRI: DayTemplate = {
  label: "Chest & triceps",
  kind: "push",
  slots: [
    S("main", "horizontal_push"),
    S("secondary", "horizontal_push"),
    S("accessory", "chest_iso", "horizontal_push"),
    S("accessory", "triceps"),
    S("accessory", "triceps"),
  ],
};
const BACK_BI: DayTemplate = {
  label: "Back & biceps",
  kind: "pull",
  slots: [
    S("main", "vertical_pull", "horizontal_pull"),
    S("secondary", "horizontal_pull"),
    S("secondary", "horizontal_pull", "vertical_pull"),
    S("accessory", "biceps"),
    S("accessory", "biceps"),
  ],
};
const SHOULDERS_ARMS: DayTemplate = {
  label: "Shoulders & arms",
  kind: "other",
  slots: [
    S("main", "vertical_push"),
    S("accessory", "lateral_delt"),
    S("accessory", "rear_delt"),
    S("accessory", "biceps"),
    S("accessory", "triceps"),
    S("accessory", "core"),
  ],
};

function templatesFor(split: Split, days: number): DayTemplate[] {
  const d = Math.min(6, Math.max(1, days));
  switch (split) {
    case "full_body":
      return [FULL_A, FULL_B, FULL_C, FULL_A, FULL_B, FULL_C].slice(0, d).map((t, i) =>
        i >= 3 ? { ...t, label: `${t.label} (2)` } : t,
      );
    case "upper_lower": {
      const base = [UPPER_A, LOWER_A, UPPER_B, LOWER_B];
      if (d <= 4) return base.slice(0, Math.max(2, d));
      if (d === 5) return [...base, { ...FULL_C, label: "Full body + focus" }];
      return [...base, { ...UPPER_A, label: "Upper C" }, { ...LOWER_A, label: "Lower C" }];
    }
    case "push_pull_legs": {
      if (d <= 3) return [PUSH, PULL, LEGS];
      if (d === 4) return [PUSH, PULL, LEGS, { ...FULL_B, label: "Full body" }];
      if (d === 5) return [PUSH, PULL, LEGS, UPPER_A, LOWER_B];
      return [PUSH, PULL, LEGS, { ...PUSH, label: "Push B" }, { ...PULL, label: "Pull B" }, { ...LEGS, label: "Legs B" }];
    }
    case "body_part": {
      const base = [CHEST_TRI, BACK_BI, LEGS, SHOULDERS_ARMS];
      if (d <= 4) return base;
      if (d === 5) return [...base, { ...LOWER_B, label: "Glutes & hamstrings" }];
      return [...base, { ...LOWER_B, label: "Glutes & hamstrings" }, { ...UPPER_B, label: "Upper pump" }];
    }
  }
}

const FOCUS_SLOTS: Record<FocusArea, { patterns: MovementPattern[]; kinds: DayTemplate["kind"][] }> = {
  glutes: { patterns: ["glute"], kinds: ["full", "lower", "legs"] },
  legs: { patterns: ["quad_iso", "hamstring_iso", "lunge"], kinds: ["full", "lower", "legs"] },
  chest: { patterns: ["chest_iso", "horizontal_push"], kinds: ["full", "upper", "push"] },
  back: { patterns: ["horizontal_pull", "vertical_pull"], kinds: ["full", "upper", "pull"] },
  shoulders: { patterns: ["lateral_delt"], kinds: ["full", "upper", "push", "other"] },
  arms: { patterns: ["biceps", "triceps"], kinds: ["full", "upper", "push", "pull", "other"] },
  core: { patterns: ["core"], kinds: ["full", "lower", "legs", "other"] },
  conditioning: { patterns: ["conditioning"], kinds: ["full", "lower", "legs", "upper", "push", "pull", "other"] },
};

export function hashSeed(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function levelCap(level: ExperienceLevel | null): 1 | 2 | 3 {
  return level === "advanced" ? 3 : level === "intermediate" ? 2 : 1;
}

export function availableTags(profile: TrainingProfile): Set<string> {
  if (profile.equipment_tags?.length) {
    const tags = new Set(profile.equipment_tags);
    tags.add("bodyweight");
    return tags;
  }
  return equipmentForAccess(profile.equipment_access, profile.training_location);
}

/** Injury areas from chips + free-text ("left knee", "lower back pain"). */
export function injuriesFor(profile: Pick<TrainingProfile, "injury_areas" | "injuries_text">): InjuryArea[] {
  const set = new Set<InjuryArea>(profile.injury_areas ?? []);
  const text = (profile.injuries_text ?? "").toLowerCase();
  if (text) {
    if (/knee|acl|menisc|patell/.test(text)) set.add("knee");
    if (/back|spine|disc|lumbar|sciatic/.test(text)) set.add("lower_back");
    if (/shoulder|rotator|labrum/.test(text)) set.add("shoulder");
    if (/hip/.test(text)) set.add("hip");
    if (/wrist|carpal/.test(text)) set.add("wrist");
    if (/elbow|tennis elbow|golfer/.test(text)) set.add("elbow");
    if (/neck|cervical/.test(text)) set.add("neck");
    if (/ankle|achilles/.test(text)) set.add("ankle");
  }
  return [...set];
}

/** Movement candidates for a pattern that respect equipment, level and injuries. */
export function candidatesFor(input: {
  patterns: MovementPattern[];
  tags: Set<string>;
  cap: 1 | 2 | 3;
  injuries: InjuryArea[];
}): LibraryExercise[] {
  return EXERCISE_LIBRARY.filter(
    (e) =>
      input.patterns.includes(e.pattern) &&
      exerciseFits(e, input.tags) &&
      e.level <= input.cap &&
      !e.avoid.some((a) => input.injuries.includes(a)),
  );
}

export function exerciseAllowed(
  ex: LibraryExercise,
  profile: TrainingProfile,
): boolean {
  const injuries = injuriesFor(profile);
  return (
    exerciseFits(ex, availableTags(profile)) &&
    ex.level <= levelCap(profile.experience_level) &&
    !ex.avoid.some((a) => injuries.includes(a))
  );
}

export function scoreCandidate(input: {
  ex: LibraryExercise;
  role: Role;
  goal: Goal | null;
  level: ExperienceLevel | null;
  injuries: InjuryArea[];
  usedProgram: Map<string, number>;
  usedDay: Set<string>;
  seed: number;
  index: number;
  gymAccess?: boolean;
}): number {
  const { ex, role, goal, level, injuries } = input;
  if (input.usedDay.has(ex.id)) return -1000;
  let score = 0;
  score += ex.friendly.filter((f) => injuries.includes(f)).length * 3;
  if (role === "main" || role === "secondary") score += ex.compound ? 2 : -1;
  if (ex.loadable) score += role === "main" ? 3 : 1.5;
  const barbell = ex.equipment_tags.includes("barbell");
  const machine = ex.equipment_tags.some((t) => t === "machine" || t === "cable_machine");
  if (level === "beginner") {
    score += ex.level === 1 ? 1 : -2;
    if (machine) score += 0.5;
  } else {
    if (role === "main" && barbell) score += goal === "strength" ? 3 : 1.5;
    if (role === "accessory" && machine) score += 0.75;
  }
  if (goal === "strength" && role === "main" && !ex.loadable) score -= 3;
  if (input.gymAccess && ex.equipment_tags.every((t) => t === "band")) score -= 1.5;
  if (ex.timed && role !== "accessory" && role !== "finisher") score -= 2;
  score -= (input.usedProgram.get(ex.id) ?? 0) * 1.6;
  // deterministic jitter
  score += ((hashSeed(`${input.seed}:${input.index}:${ex.id}`) % 1000) / 1000) * 0.9;
  return score;
}

export function prescribe(
  ex: LibraryExercise,
  role: Role,
  goal: Goal | null,
  level: ExperienceLevel | null,
): ProgramExercise {
  const dose = doseFor(goal, level);
  if (ex.pattern === "conditioning") {
    if (ex.id === "ex-brisk-walk") {
      return { exercise_id: ex.id, sets: 1, reps_min: 600, reps_max: 900, rest_seconds: 0, rir: 3, notes: "Easy-to-moderate pace — you can still talk." };
    }
    return { exercise_id: ex.id, sets: level === "beginner" ? 4 : 6, reps_min: 20, reps_max: 30, rest_seconds: 60, rir: 2, notes: "Hard but steady intervals." };
  }
  if (ex.timed) {
    const hold: [number, number] = level === "beginner" ? [20, 40] : [30, 60];
    return { exercise_id: ex.id, sets: 2 + (level === "beginner" ? 0 : 1), reps_min: hold[0], reps_max: hold[1], rest_seconds: 45, rir: 2 };
  }
  if (role === "main") {
    return {
      exercise_id: ex.id,
      sets: dose.sets[0],
      reps_min: ex.loadable ? dose.compound[0] : Math.max(8, dose.compound[0]),
      reps_max: ex.loadable ? dose.compound[1] : Math.max(15, dose.compound[1]),
      rest_seconds: dose.rest_compound,
      rir: dose.rir[0],
    };
  }
  if (role === "secondary" && ex.compound) {
    const lo = goal === "strength" ? dose.compound[0] + 2 : dose.compound[0];
    const hi = goal === "strength" ? dose.compound[1] + 4 : dose.compound[1];
    return {
      exercise_id: ex.id,
      sets: Math.max(2, dose.sets[0] - (level === "beginner" ? 1 : 0)),
      reps_min: ex.loadable ? lo : Math.max(8, lo),
      reps_max: ex.loadable ? hi : Math.max(15, hi),
      rest_seconds: Math.max(60, dose.rest_compound - 30),
      rir: dose.rir[0],
    };
  }
  return {
    exercise_id: ex.id,
    sets: dose.sets[1],
    reps_min: ex.loadable ? dose.accessory[0] : Math.max(10, dose.accessory[0]),
    reps_max: ex.loadable ? dose.accessory[1] : Math.max(20, dose.accessory[1]),
    rest_seconds: dose.rest_accessory,
    rir: dose.rir[1],
  };
}

export function dayMinutes(day: Pick<ProgramDay, "exercises">): number {
  return Math.round(
    WARMUP_MINUTES +
      day.exercises.reduce((sum, e) => {
        const timed = EXERCISE_BY_ID.get(e.exercise_id)?.timed;
        const reps = timed ? e.reps_max / 4 : (e.reps_min + e.reps_max) / 2;
        return sum + exerciseMinutes(e.sets, reps, e.rest_seconds);
      }, 0),
  );
}

/** Weekly sets per muscle — primary muscle counts 1, secondary muscles 0.5. */
export function weeklySets(days: Pick<ProgramDay, "exercises">[]): Partial<Record<Muscle, number>> {
  const out: Partial<Record<Muscle, number>> = {};
  for (const d of days) {
    for (const e of d.exercises) {
      const ex = EXERCISE_BY_ID.get(e.exercise_id);
      if (!ex || ex.pattern === "conditioning") continue;
      ex.muscle_groups.forEach((m, i) => {
        out[m] = (out[m] ?? 0) + e.sets * (i === 0 ? 1 : 0.5);
      });
    }
  }
  for (const k of Object.keys(out) as Muscle[]) out[k] = Math.round((out[k] ?? 0) * 2) / 2;
  return out;
}

function focusLine(exercises: ProgramExercise[]): string {
  const counts = new Map<string, number>();
  for (const e of exercises) {
    const ex = EXERCISE_BY_ID.get(e.exercise_id);
    if (!ex || ex.pattern === "conditioning") continue;
    const m = ex.muscle_groups[0]!;
    counts.set(m, (counts.get(m) ?? 0) + e.sets);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m]) => m);
  return top.map((m) => m.charAt(0).toUpperCase() + m.slice(1)).join(" · ");
}

export function warmupFor(input: {
  exercises: ProgramExercise[];
  injuries: InjuryArea[];
  kind?: string;
}): string {
  const first = input.exercises.find((e) => EXERCISE_BY_ID.get(e.exercise_id)?.loadable);
  const firstName = first ? EXERCISE_BY_ID.get(first.exercise_id)?.name : null;
  const lower = input.exercises.some((e) => {
    const p = EXERCISE_BY_ID.get(e.exercise_id)?.pattern;
    return p === "squat" || p === "hinge" || p === "lunge";
  });
  const mobility = lower
    ? "leg swings, hip circles, 10 bodyweight squats"
    : "arm circles, band pull-aparts or wall slides, 10 slow push-ups";
  const parts = [`5 min easy cardio, then ${mobility}.`];
  if (firstName) parts.push(`2 lighter ramp-up sets of ${firstName} before your working sets.`);
  if (input.injuries.length) {
    parts.push(
      `Ease your ${input.injuries.map((i) => INJURY_LABELS[i].toLowerCase()).join(" and ")} in with pain-free range — stop if anything feels sharp.`,
    );
  }
  return parts.join(" ");
}

export type ProgramInput = {
  profile: TrainingProfile;
  seed?: string;
};

export function trainingDaysCount(profile: TrainingProfile): number {
  if (profile.training_days?.length) return Math.min(6, Math.max(1, profile.training_days.length));
  return Math.min(6, Math.max(1, profile.days_per_week ?? 3));
}

export function buildCuratedProgram({ profile, seed = "base" }: ProgramInput): ResolvedProgram {
  const goal = profile.goal ?? "general_fitness";
  const level = profile.experience_level ?? "beginner";
  const days = trainingDaysCount(profile);
  const split = chooseSplit(days, level, profile.preferred_split);
  const templates = templatesFor(split, days);
  const tags = availableTags(profile);
  const injuries = injuriesFor(profile);
  const cap = levelCap(level);
  const budget = Math.max(20, Math.min(120, profile.session_length_minutes ?? 45));
  const seedN = hashSeed(seed);
  const usedProgram = new Map<string, number>();
  const focus = profile.focus_areas ?? [];

  const builtDays: ProgramDay[] = templates.map((tpl, dayIndex) => {
    const slots: Slot[] = [...tpl.slots];
    // focus areas add accessory slots on matching days
    for (const f of focus) {
      const fs = FOCUS_SLOTS[f];
      if (!fs?.kinds.includes(tpl.kind)) continue;
      if (f === "conditioning") continue;
      const patterns: MovementPattern[] =
        f === "arms" && tpl.kind === "push"
          ? ["triceps"]
          : f === "arms" && tpl.kind === "pull"
            ? ["biceps"]
            : fs.patterns;
      slots.splice(Math.max(2, slots.length - 1), 0, S("accessory", ...patterns));
    }
    const wantsFinisher =
      focus.includes("conditioning") ||
      (goal === "fat_loss" && dayIndex % 2 === 0) ||
      (goal === "general_fitness" && dayIndex === templates.length - 1);
    if (wantsFinisher) slots.push(S("finisher", "conditioning"));

    const usedDay = new Set<string>();
    const exercises: ProgramExercise[] = [];
    slots.forEach((slot, slotIndex) => {
      const cands = candidatesFor({ patterns: slot.patterns, tags, cap, injuries });
      if (!cands.length) return;
      const best = cands
        .map((ex) => ({
          ex,
          s: scoreCandidate({
            ex,
            role: slot.role,
            goal,
            level,
            injuries,
            usedProgram,
            usedDay,
            seed: seedN,
            index: dayIndex * 31 + slotIndex,
            gymAccess: tags.has("cable_machine") || tags.has("machine"),
          }),
        }))
        .sort((a, b) => b.s - a.s)[0];
      if (!best || best.s < -500) return;
      usedDay.add(best.ex.id);
      usedProgram.set(best.ex.id, (usedProgram.get(best.ex.id) ?? 0) + 1);
      const rx = prescribe(best.ex, slot.role, goal, level);
      exercises.push(rx);
    });

    // Fit to the time budget: drop accessories from the end, then trim sets.
    const day: ProgramDay = { label: tpl.label, focus: "", warmup: "", exercises, est_minutes: 0 };
    let guard = 0;
    while (dayMinutes(day) > budget + 3 && guard++ < 30) {
      const finisherIdx = day.exercises.findIndex(
        (e) => EXERCISE_BY_ID.get(e.exercise_id)?.pattern === "conditioning",
      );
      const accessoryCount = day.exercises.length;
      if (accessoryCount > 4) {
        // remove the last non-finisher accessory
        const idx = [...day.exercises]
          .map((e, i) => ({ e, i }))
          .reverse()
          .find(({ e, i }) => i >= 3 && i !== finisherIdx && !EXERCISE_BY_ID.get(e.exercise_id)?.compound)?.i;
        if (idx != null) {
          day.exercises.splice(idx, 1);
          continue;
        }
      }
      const trimmable = [...day.exercises].reverse().find((e) => e.sets > 2);
      if (trimmable) {
        trimmable.sets -= 1;
        continue;
      }
      if (day.exercises.length > 3) {
        day.exercises.splice(day.exercises.length - 1, 1);
        continue;
      }
      break;
    }
    // Extra time: add a set to main lifts (cap 5).
    guard = 0;
    while (dayMinutes(day) < budget - 12 && guard++ < 6) {
      const target = day.exercises.find((e) => e.sets < 5 && EXERCISE_BY_ID.get(e.exercise_id)?.compound);
      if (!target) break;
      target.sets += 1;
    }
    day.focus = focusLine(day.exercises);
    day.warmup = warmupFor({ exercises: day.exercises, injuries, kind: tpl.kind });
    day.est_minutes = dayMinutes(day);
    return day;
  });

  balanceVolume(builtDays, level, goal, budget);
  for (const d of builtDays) d.est_minutes = dayMinutes(d);

  const weekly = weeklySets(builtDays);
  return {
    name: `${SPLIT_NAMES[split]} · ${goalName(goal)}`,
    split,
    source: "curated",
    days: builtDays,
    weekly_sets: weekly,
    rationale: programRationale({ profile, split, days, weekly, injuries, tags }),
    tips: trainingTips({ goal, level, injuries }),
    deload_every_weeks: deloadEveryWeeks(level),
  };
}

/** Nudge weekly volume into the research range for major muscles. */
export function balanceVolume(
  days: ProgramDay[],
  level: ExperienceLevel,
  goal: Goal,
  budget: number,
) {
  const [lo, hi] = weeklySetRange(level, goal);
  for (let pass = 0; pass < 12; pass++) {
    const weekly = weeklySets(days);
    let changed = false;
    for (const m of MAJOR_MUSCLES) {
      const v = weekly[m] ?? 0;
      if (v > hi) {
        // trim the biggest accessory hitting this muscle as primary
        for (const d of days) {
          const e = [...d.exercises]
            .slice(2)
            .reverse()
            .find((x) => EXERCISE_BY_ID.get(x.exercise_id)?.muscle_groups[0] === m && x.sets > 2);
          if (e) {
            e.sets -= 1;
            changed = true;
            break;
          }
        }
      } else if (v < lo) {
        for (const d of days) {
          if (dayMinutes(d) > budget) continue;
          const e = d.exercises.find(
            (x) => EXERCISE_BY_ID.get(x.exercise_id)?.muscle_groups[0] === m && x.sets < 5,
          );
          if (e) {
            e.sets += 1;
            if (dayMinutes(d) > budget + 3) {
              e.sets -= 1;
              continue;
            }
            changed = true;
            break;
          }
        }
      }
    }
    if (!changed) break;
  }
}

export function goalName(goal: Goal): string {
  return goal === "fat_loss"
    ? "Fat loss"
    : goal === "muscle"
      ? "Muscle"
      : goal === "strength"
        ? "Strength"
        : "General fitness";
}

export function programRationale(input: {
  profile: TrainingProfile;
  split: Split;
  days: number;
  weekly: Partial<Record<Muscle, number>>;
  injuries: InjuryArea[];
  tags: Set<string>;
}): string[] {
  const { profile, split, days } = input;
  const goal = profile.goal ?? "general_fitness";
  const level = profile.experience_level ?? "beginner";
  const dose = doseFor(goal, level);
  const [lo, hi] = weeklySetRange(level, goal);
  const lines: string[] = [];
  const freq =
    split === "full_body"
      ? `${days}× full body — every muscle gets trained ${Math.min(days, 3)}× a week.`
      : split === "upper_lower"
        ? `Upper / lower across ${days} days — each muscle hit about twice a week.`
        : split === "push_pull_legs"
          ? `Push / pull / legs across ${days} days — ${days >= 6 ? "each muscle twice a week" : "high quality volume per session"}.`
          : `Body-part split across ${days} days, with extra focus where you asked.`;
  lines.push(freq);
  lines.push(
    `Main lifts ${dose.compound[0]}–${dose.compound[1]} reps, stopping ~${dose.rir[0]} reps short of failure; accessories ${dose.accessory[0]}–${dose.accessory[1]} reps.`,
  );
  const majors = MAJOR_MUSCLES.map((m) => input.weekly[m] ?? 0).filter((v) => v > 0);
  if (majors.length) {
    const avg = Math.round(majors.reduce((a, b) => a + b, 0) / majors.length);
    lines.push(`About ${avg} hard sets per muscle each week (your range: ${lo}–${hi}).`);
  }
  if (input.injuries.length) {
    lines.push(
      `Built around your ${input.injuries.map((i) => INJURY_LABELS[i].toLowerCase()).join(" and ")} — swaps in gentler variations.`,
    );
  }
  const access = profile.equipment_tags?.length
    ? "your saved equipment"
    : profile.equipment_access === "bodyweight"
      ? "no equipment"
      : profile.equipment_access === "dumbbells"
        ? "dumbbells at home"
        : profile.equipment_access === "basic_gym"
          ? "a basic gym"
          : profile.training_location === "home"
            ? "home training"
            : "a full gym";
  lines.push(`Uses ${access}, fitted to about ${profile.session_length_minutes ?? 45} min per session.`);
  const deload = deloadEveryWeeks(level);
  lines.push(
    deload
      ? `Lighter deload week every ${deload} weeks, or sooner if sessions feel very hard.`
      : "No planned deload — you'll add load session to session while it keeps moving.",
  );
  return lines;
}

export function trainingTips(input: {
  goal: Goal;
  level: ExperienceLevel;
  injuries: InjuryArea[];
}): string[] {
  const tips: string[] = [];
  if (input.level === "beginner") {
    tips.push("Own the technique first — add weight only when every rep looks the same.");
  }
  tips.push("Log every set: your next targets come straight from what you lifted.");
  if (input.goal === "fat_loss") tips.push("Aim for 7–10k steps a day — it burns more than a finisher ever will.");
  if (input.goal === "muscle") tips.push("Sleep 7–9 hours — growth happens between sessions.");
  if (input.goal === "strength") tips.push("Rest the full time on main lifts; quality beats speed.");
  if (input.injuries.length) tips.push("Pain above 3/10 or anything sharp: stop that move and swap it.");
  tips.push("Rate how hard sets feel (RPE) — it lets your coach tune the load safely.");
  return tips;
}
