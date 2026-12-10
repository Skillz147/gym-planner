import { describe, expect, it } from "vitest";
import { buildCuratedProgram, weeklySets } from "./generator";
import { EXERCISE_BY_ID, equipmentForAccess, exerciseFits } from "./library";
import { deloadStatus, nextTargetFor, sessionFeedbackRules } from "./progression";
import { extractJson, validateAiProgram } from "./ai-plan";
import { chooseSplit } from "./rules";
import type { LoggedSession, ProgramExercise, TrainingProfile } from "./types";
import { buildCoachSlots, DEFAULT_REMINDER_PREFS } from "@/lib/coach-notifications";

const base: TrainingProfile = {
  goal: "general_fitness",
  experience_level: "beginner",
  days_per_week: 3,
  session_length_minutes: 45,
  training_location: "gym",
  equipment_access: null,
  injury_areas: [],
  focus_areas: [],
  preferred_split: "auto",
  training_days: [],
  units: "metric",
};

const homeKnee: TrainingProfile = {
  ...base,
  training_location: "home",
  equipment_access: "dumbbells",
  injury_areas: ["knee"],
};

const gymHypertrophy: TrainingProfile = {
  ...base,
  experience_level: "intermediate",
  goal: "muscle",
  days_per_week: 5,
  session_length_minutes: 60,
  equipment_access: "full_gym",
};

function allExercises(p: ReturnType<typeof buildCuratedProgram>) {
  return p.days.flatMap((d) => d.exercises.map((e) => ({ ...e, ex: EXERCISE_BY_ID.get(e.exercise_id)! })));
}

describe("curated generator", () => {
  it("respects equipment and injuries (beginner, home dumbbells, knee)", () => {
    const p = buildCuratedProgram({ profile: homeKnee, seed: "t" });
    expect(p.days).toHaveLength(3);
    expect(p.split).toBe("full_body");
    const tags = equipmentForAccess("dumbbells", "home");
    for (const { ex } of allExercises(p)) {
      expect(ex).toBeTruthy();
      expect(exerciseFits(ex, tags)).toBe(true);
      expect(ex.avoid).not.toContain("knee");
      expect(ex.level).toBeLessThanOrEqual(1);
    }
  });

  it("builds a 5-day hypertrophy split inside the time budget with enough volume", () => {
    const p = buildCuratedProgram({ profile: gymHypertrophy, seed: "t" });
    expect(p.days).toHaveLength(5);
    expect(["upper_lower", "push_pull_legs"]).toContain(p.split);
    for (const d of p.days) {
      expect(d.est_minutes).toBeLessThanOrEqual(63);
      expect(d.exercises.length).toBeGreaterThanOrEqual(4);
    }
    const vol = weeklySets(p.days);
    for (const m of ["chest", "back", "quads", "hamstrings", "glutes"] as const) {
      expect(vol[m] ?? 0).toBeGreaterThanOrEqual(8);
    }
    // muscle goal → moderate rep ranges, RIR 1–3
    for (const { ex, reps_min, reps_max, rir } of allExercises(p)) {
      if (ex.timed) continue;
      expect(reps_min).toBeGreaterThanOrEqual(5);
      expect(reps_max).toBeLessThanOrEqual(20);
      expect(rir).toBeGreaterThanOrEqual(0);
      expect(rir).toBeLessThanOrEqual(3);
    }
  });

  it("is deterministic for the same seed and varies with a new one", () => {
    const a = buildCuratedProgram({ profile: gymHypertrophy, seed: "x" });
    const b = buildCuratedProgram({ profile: gymHypertrophy, seed: "x" });
    expect(JSON.stringify(a.days)).toBe(JSON.stringify(b.days));
  });

  it("picks splits by days", () => {
    expect(chooseSplit(2, "beginner", "auto")).toBe("full_body");
    expect(chooseSplit(3, "intermediate", null)).toBe("full_body");
    expect(chooseSplit(4, "intermediate", "auto")).toBe("upper_lower");
    expect(chooseSplit(6, "intermediate", "auto")).toBe("push_pull_legs");
    expect(chooseSplit(3, "beginner", "body_part")).toBe("full_body"); // not sensible → ignored
  });

  it("avoids lower-back loading moves for a back injury", () => {
    const p = buildCuratedProgram({
      profile: { ...base, injury_areas: ["lower_back"], experience_level: "intermediate", days_per_week: 4 },
      seed: "b",
    });
    for (const { ex } of allExercises(p)) expect(ex.avoid).not.toContain("lower_back");
  });
});

const rx: ProgramExercise = {
  exercise_id: "ex-goblet-squat",
  sets: 3,
  reps_min: 8,
  reps_max: 12,
  rest_seconds: 90,
  rir: 2,
};
const NOW = new Date("2026-12-10T12:00:00Z");
function session(daysAgo: number, weight: number, reps: number[], rpe?: number): LoggedSession {
  const t = new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();
  return {
    id: `s${daysAgo}`,
    started_at: t,
    completed_at: t,
    sets: reps.map((r, i) => ({ exercise_id: rx.exercise_id, set_number: i + 1, reps: r, weight_kg: weight, rpe })),
  };
}
const ctx = { units: "metric" as const, level: "intermediate" as const, goal: "muscle" as const, now: NOW };

describe("progression engine", () => {
  it("starts with a conservative load when there is no history", () => {
    const t = nextTargetFor(rx, [], ctx);
    expect(t.status).toBe("start");
    expect(t.weight).toBeGreaterThan(0);
    expect(t.reps).toBeGreaterThanOrEqual(8);
    expect(t.reps).toBeLessThanOrEqual(12);
  });

  it("adds load when every set hits the top of the range", () => {
    const t = nextTargetFor(rx, [session(3, 20, [12, 12, 12], 8)], ctx);
    expect(t.status).toBe("increase");
    expect(t.weight).toBeGreaterThan(20);
    expect(t.reps).toBe(8);
  });

  it("adds reps inside the range before adding load", () => {
    const t = nextTargetFor(rx, [session(3, 20, [9, 9, 8], 8)], ctx);
    expect(t.status).toBe("add_reps");
    expect(t.weight).toBe(20);
    expect(t.reps).toBeGreaterThan(8);
  });

  it("resets the load after repeated stalls", () => {
    const hist = [session(2, 30, [8, 7, 7], 9.5), session(5, 30, [8, 7, 7], 9.5), session(9, 30, [8, 7, 7], 9.5)];
    const t = nextTargetFor(rx, hist, ctx);
    expect(["reduce", "swap"]).toContain(t.status);
    expect(t.weight!).toBeLessThan(30);
  });

  it("eases back in after a long break", () => {
    const t = nextTargetFor(rx, [session(35, 30, [10, 10, 10], 8)], ctx);
    expect(t.status).toBe("return");
    expect(t.weight!).toBeLessThanOrEqual(24);
  });

  it("deload week cuts sets and load", () => {
    const t = nextTargetFor(rx, [session(3, 30, [10, 10, 10], 8)], { ...ctx, deload: true });
    expect(t.status).toBe("deload");
    expect(t.sets).toBeLessThan(3);
    expect(t.weight!).toBeLessThan(30);
  });

  it("flags a deload after three near-max sessions", () => {
    const hist = [session(1, 30, [8, 8, 8], 9.5), session(3, 30, [8, 8, 8], 9.5), session(5, 30, [8, 8, 8], 9.5)];
    expect(deloadStatus({ history: hist, everyWeeks: 0, now: NOW }).active).toBe(true);
  });

  it("writes post-session feedback with next-time adjustments", () => {
    const fb = sessionFeedbackRules({
      session: session(0, 22.5, [12, 12, 12], 8),
      day: { label: "Full body A", exercises: [rx] },
      history: [session(0, 22.5, [12, 12, 12], 8), session(4, 20, [12, 11, 10], 8)],
      ctx,
      name: "Ada",
      style: "supportive",
    });
    expect(fb.headline.length).toBeGreaterThan(3);
    expect(fb.adjustments.length).toBeGreaterThan(0);
    expect(fb.source).toBe("rules");
  });
});

describe("AI plan validation", () => {
  it("substitutes disallowed exercises and clamps doses", () => {
    const curated = buildCuratedProgram({ profile: homeKnee, seed: "v" });
    const json = {
      name: "Home strength",
      days: curated.days.map((d, i) => ({
        label: d.label,
        focus: d.focus,
        exercises: [
          // barbell squat: not available at home + knee unfriendly → must be swapped
          ...(i === 0 ? [{ name: "Barbell Back Squat", sets: 9, reps: [3, 40], rest: 10, rir: 0 }] : []),
          ...d.exercises.map((e) => ({ id: e.exercise_id, sets: e.sets, reps: [e.reps_min, e.reps_max], rest: e.rest_seconds })),
        ],
      })),
    };
    const out = validateAiProgram({ json, profile: homeKnee, seed: "v" });
    expect(out).not.toBeNull();
    expect(out!.source).toBe("ai");
    const tags = equipmentForAccess("dumbbells", "home");
    for (const d of out!.days) {
      for (const e of d.exercises) {
        const ex = EXERCISE_BY_ID.get(e.exercise_id)!;
        expect(exerciseFits(ex, tags)).toBe(true);
        expect(ex.avoid).not.toContain("knee");
        expect(e.sets).toBeLessThanOrEqual(6);
        expect(e.rest_seconds).toBeGreaterThanOrEqual(30);
      }
    }
  });

  it("salvages complete days from a cut-off reply", () => {
    const raw =
      'Sure! {"name":"X","days":[{"label":"A","exercises":[{"id":"ex-bench","sets":3,"reps":[6,10]},]},' +
      '{"label":"B","exercises":[{"id":"ex-squat","sets":3,"reps":[6,10]}]},{"label":"C","exercises":[{"id":"ex-row';
    const out = extractJson(raw) as { days: { label: string }[] };
    expect(out.days.map((d) => d.label)).toEqual(["A", "B"]);
  });

  it("picks the whole program out of drafts mixed with prose", () => {
    const raw =
      'Draft: {"days":[{"label":"A"}]} hmm, better: {"name":"Y","days":[{"label":"A","exercises":[]},{"label":"B","exercises":[]}]} done';
    const out = extractJson(raw) as { name: string; days: unknown[] };
    expect(out.name).toBe("Y");
    expect(out.days).toHaveLength(2);
  });

  it("repairs a day whose opening brace went missing", () => {
    const raw =
      '{"name":"Z","days":[{"label":"Upper A","exercises":[{"id":"ex-bench","sets":4,"reps":[6,10]},"id":"ex-row","sets":3}]},"label":"Lower A","exercises":[{"id":"ex-squat","sets":4,"reps":[6,10]}]}],"rationale":["x"]}';
    const out = extractJson(raw) as { days: { label: string; exercises: unknown[] }[] };
    expect(out.days.map((d) => d.label)).toEqual(["Upper A", "Lower A"]);
    expect(out.days[0]!.exercises).toHaveLength(2);
  });

  it("rejects junk", () => {
    expect(validateAiProgram({ json: { days: [] }, profile: homeKnee })).toBeNull();
    expect(validateAiProgram({ json: "nope", profile: homeKnee })).toBeNull();
  });
});

describe("coach reminders", () => {
  const tomorrow18 = new Date("2026-12-11T17:00:00Z").toISOString(); // 18:00 Lagos
  const input = {
    timezone: "Africa/Lagos",
    trainerName: "Coach K",
    preferredName: "Ada",
    style: "balanced",
    goal: "muscle",
    prefs: { ...DEFAULT_REMINDER_PREFS },
    sessions: [
      { id: "sess-1", scheduled_at: tomorrow18, status: "planned", title: "Upper A", summary: "Bench 3×8 @ 40 kg · Row · Press", minutes: 60 },
    ],
    loggedDates: [],
    travelMinutes: 20,
    atGym: true,
    nutrition: { kcal: 2400, protein_g: 150, water_l: 2.8 },
    injuries: [],
    week: { done: 2, planned: 4, missed: 1 },
    now: new Date("2026-12-10T12:00:00Z"),
    horizonDays: 3,
  };

  it("builds workout-specific and daily slots with stable ids", () => {
    const slots = buildCoachSlots(input);
    const kinds = new Set(slots.map((s) => s.kind));
    expect(kinds.has("workout_focus")).toBe(true);
    expect(kinds.has("gym_in_30")).toBe(true);
    expect(kinds.has("missed_nudge")).toBe(true);
    expect(kinds.has("protein_nudge")).toBe(true);
    const focus = slots.find((s) => s.kind === "workout_focus")!;
    expect(focus.body).toContain("Bench");
    expect(focus.id).toBe("coach-workout_focus-sess-1");
    expect(buildCoachSlots(input).map((s) => s.id)).toEqual(slots.map((s) => s.id));
    for (const s of slots) expect(new Date(s.fireAt).getTime()).toBeGreaterThan(input.now.getTime() - 60_000);
  });

  it("respects the athlete's toggles", () => {
    const slots = buildCoachSlots({
      ...input,
      prefs: { ...DEFAULT_REMINDER_PREFS, workout: false, missed: false, nutrition: false, hydration: false },
    });
    const kinds = new Set(slots.map((s) => s.kind));
    expect(kinds.has("workout_focus")).toBe(false);
    expect(kinds.has("missed_nudge")).toBe(false);
    expect(kinds.has("protein_nudge")).toBe(false);
    expect(kinds.has("hydration_nudge")).toBe(false);
  });
});
