/**
 * On-demand ("Train now") sessions: one workout for the muscles the athlete
 * picks, fitted to the time they have, their equipment and injuries. The
 * rules builder is the fallback and the guard rails for the AI version.
 */
import { z } from "zod";
import { EXERCISE_BY_ID, EXERCISE_LIBRARY, findExercise } from "./library";
import {
  availableTags,
  candidatesFor,
  dayMinutes,
  exerciseAllowed,
  hashSeed,
  injuriesFor,
  levelCap,
  prescribe,
  scoreCandidate,
  warmupFor,
  type Role,
} from "./generator";
import { TRAINING_RULES, doseFor, exerciseMinutes, WARMUP_MINUTES, SECONDS_PER_REP } from "./rules";
import {
  INJURY_LABELS,
  QUICK_FOCUS,
  QUICK_FOCUS_LABELS,
  type LoggedSession,
  type MovementPattern,
  type Muscle,
  type MuscleFatigue,
  type ProgramExercise,
  type QuickFocus,
  type QuickSessionRequest,
  type TrainingProfile,
} from "./types";

const HOUR = 3_600_000;

export const QUICK_FOCUS_MUSCLES: Record<QuickFocus, Muscle[]> = {
  chest: ["chest"],
  shoulders: ["shoulders"],
  back: ["back"],
  arms: ["biceps", "triceps"],
  legs: ["quads", "hamstrings", "glutes", "calves"],
  glutes: ["glutes", "hamstrings"],
  core: ["core"],
  full_body: ["quads", "glutes", "hamstrings", "chest", "back", "shoulders"],
};

const MUSCLE_LABEL: Record<Muscle, string> = {
  quads: "quads",
  glutes: "glutes",
  hamstrings: "hamstrings",
  calves: "calves",
  chest: "chest",
  back: "back",
  shoulders: "shoulders",
  biceps: "biceps",
  triceps: "triceps",
  core: "core",
};

type FocusSlots = { main: MovementPattern[][]; secondary: MovementPattern[][]; accessory: MovementPattern[][] };

const FOCUS_SLOTS: Record<QuickFocus, FocusSlots> = {
  chest: { main: [["horizontal_push"]], secondary: [["horizontal_push"]], accessory: [["chest_iso"], ["triceps"]] },
  shoulders: { main: [["vertical_push"]], secondary: [], accessory: [["lateral_delt"], ["rear_delt"], ["lateral_delt"]] },
  back: { main: [["vertical_pull", "horizontal_pull"]], secondary: [["horizontal_pull", "vertical_pull"]], accessory: [["rear_delt"], ["biceps"]] },
  arms: { main: [], secondary: [], accessory: [["biceps"], ["triceps"], ["biceps"], ["triceps"]] },
  legs: { main: [["squat"]], secondary: [["hinge"], ["lunge"]], accessory: [["quad_iso"], ["hamstring_iso"], ["calf"]] },
  glutes: { main: [["glute"]], secondary: [["hinge"], ["lunge"]], accessory: [["glute"], ["hamstring_iso"]] },
  core: { main: [], secondary: [], accessory: [["core"], ["core"]] },
  full_body: {
    main: [["squat"], ["horizontal_push"]],
    secondary: [["horizontal_pull", "vertical_pull"], ["hinge", "glute"]],
    accessory: [["lateral_delt", "rear_delt"], ["core"]],
  },
};

export function normalizeQuickFocus(focus: string[]): QuickFocus[] {
  const set = new Set<QuickFocus>();
  for (const f of focus) {
    const k = f.toLowerCase().trim().replace(/[\s-]+/g, "_") as QuickFocus;
    if ((QUICK_FOCUS as readonly string[]).includes(k)) set.add(k);
  }
  if (set.has("full_body") && set.size > 1) set.delete("full_body");
  const out = [...set].slice(0, 3);
  return out.length ? out : ["full_body"];
}

export function quickLabel(focus: QuickFocus[]): string {
  const names = focus.map((f) => QUICK_FOCUS_LABELS[f]);
  return names.length <= 1 ? names[0] ?? "Full body" : `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

/** Profile adjusted for where they are training today. */
export function profileForQuick(profile: TrainingProfile, req: QuickSessionRequest): TrainingProfile {
  if (req.equipment_tags?.length) {
    return {
      ...profile,
      equipment_access: req.equipment_access ?? profile.equipment_access,
      training_location: req.training_location ?? profile.training_location,
      equipment_tags: [...new Set([...req.equipment_tags, "bodyweight"])],
      session_length_minutes: req.minutes,
    };
  }
  const changed =
    (req.equipment_access ?? null) !== (profile.equipment_access ?? null) ||
    (req.training_location ?? null) !== (profile.training_location ?? null);
  return {
    ...profile,
    equipment_access: req.equipment_access ?? profile.equipment_access,
    training_location: req.training_location ?? profile.training_location,
    // Saved gym inventory only applies when they're at that usual place.
    equipment_tags: changed ? [] : profile.equipment_tags,
    session_length_minutes: req.minutes,
  };
}

/** Muscles worked in the last `hours` (primary = 1 set, secondary = ½). */
export function recentMuscleLoad(
  history: LoggedSession[],
  now = new Date(),
  hours = 48,
): Map<Muscle, { sets: number; last: number }> {
  const out = new Map<Muscle, { sets: number; last: number }>();
  for (const w of history) {
    const at = new Date(w.completed_at ?? w.started_at).getTime();
    const age = now.getTime() - at;
    if (age < 0 || age > hours * HOUR) continue;
    for (const s of w.sets) {
      const ex = EXERCISE_BY_ID.get(s.exercise_id);
      if (!ex || ex.pattern === "conditioning") continue;
      ex.muscle_groups.forEach((m, i) => {
        const cur = out.get(m) ?? { sets: 0, last: 0 };
        cur.sets += i === 0 ? 1 : 0.5;
        cur.last = Math.max(cur.last, at);
        out.set(m, cur);
      });
    }
  }
  return out;
}

/** Focus muscles that already took real work (≥3 sets) in the last 48 h. */
export function fatigueCheck(
  history: LoggedSession[],
  focus: QuickFocus[],
  now = new Date(),
): MuscleFatigue[] {
  const load = recentMuscleLoad(history, now, 48);
  const muscles = new Set(focus.flatMap((f) => QUICK_FOCUS_MUSCLES[f]));
  const out: MuscleFatigue[] = [];
  for (const m of muscles) {
    const l = load.get(m);
    if (!l || l.sets < 3) continue;
    out.push({ muscle: m, sets: Math.round(l.sets * 2) / 2, hours_ago: Math.max(1, Math.round((now.getTime() - l.last) / HOUR)) });
  }
  return out.sort((a, b) => b.sets - a.sets);
}

export function fatigueNote(f: MuscleFatigue[]): string | null {
  if (!f.length) return null;
  const names = f.map((x) => MUSCLE_LABEL[x.muscle]);
  const when = f[0]!.hours_ago <= 24 ? "in the last day" : "in the last two days";
  return `You trained ${names.join(" & ")} ${when} — targets are a touch easier; stop sets 2 reps short if they feel flat.`;
}

/** Minutes for a session; with a partner each rest is their working set. */
export function quickMinutes(exercises: ProgramExercise[], partner: boolean): number {
  if (!partner) return dayMinutes({ exercises });
  return Math.round(
    WARMUP_MINUTES +
      exercises.reduce((sum, e) => {
        const timed = EXERCISE_BY_ID.get(e.exercise_id)?.timed;
        const reps = timed ? e.reps_max / 4 : (e.reps_min + e.reps_max) / 2;
        const partnerSet = Math.max(25, reps * SECONDS_PER_REP) + 20;
        return sum + exerciseMinutes(e.sets, reps, Math.max(e.rest_seconds, partnerSet));
      }, 0),
  );
}

function primaryHits(exerciseId: string, muscles: Set<Muscle>): boolean {
  const m = EXERCISE_BY_ID.get(exerciseId)?.muscle_groups[0];
  return Boolean(m && muscles.has(m));
}

/** Trim/extend to the time budget, keeping focus lifts first. */
function fitToTime(exercises: ProgramExercise[], minutes: number, partner: boolean, focusMuscles: Set<Muscle>) {
  let guard = 0;
  while (quickMinutes(exercises, partner) > minutes + 3 && guard++ < 40) {
    if (exercises.length > 4) {
      // drop the last non-focus accessory, else the last accessory
      const rev = [...exercises].map((e, i) => ({ e, i })).reverse();
      const pick =
        rev.find(({ e, i }) => i >= 2 && !EXERCISE_BY_ID.get(e.exercise_id)?.compound && !primaryHits(e.exercise_id, focusMuscles)) ??
        rev.find(({ e, i }) => i >= 2 && !EXERCISE_BY_ID.get(e.exercise_id)?.compound);
      if (pick) {
        exercises.splice(pick.i, 1);
        continue;
      }
    }
    const trimmable = [...exercises].reverse().find((e) => e.sets > 2);
    if (trimmable) {
      trimmable.sets -= 1;
      continue;
    }
    if (exercises.length > 2) {
      exercises.pop();
      continue;
    }
    break;
  }
  guard = 0;
  while (quickMinutes(exercises, partner) < minutes - 8 && guard++ < 8) {
    const t = exercises.find((e) => e.sets < 5 && primaryHits(e.exercise_id, focusMuscles) && EXERCISE_BY_ID.get(e.exercise_id)?.compound) ??
      exercises.find((e) => e.sets < 4 && primaryHits(e.exercise_id, focusMuscles));
    if (!t) break;
    t.sets += 1;
  }
}

function sessionNotes(input: {
  partner: boolean;
  fatigue: MuscleFatigue[];
  injuries: string[];
}): string[] {
  const notes: string[] = [];
  const f = fatigueNote(input.fatigue);
  if (f) notes.push(f);
  if (input.partner) {
    notes.push("Training together: alternate sets — you lift while your partner rests and spots, then swap.");
  }
  if (input.injuries.length) {
    notes.push(`Kept it friendly for your ${input.injuries.join(" and ").toLowerCase()} — skip anything that pinches.`);
  }
  return notes;
}

/** Ease work on muscles that are still recovering (more reps in reserve, one fewer set). */
function applyFatigue(exercises: ProgramExercise[], fatigue: MuscleFatigue[]) {
  if (!fatigue.length) return;
  const tired = new Set(fatigue.map((f) => f.muscle));
  for (const e of exercises) {
    if (!primaryHits(e.exercise_id, tired)) continue;
    e.rir = Math.min(4, e.rir + 1);
    if (e.sets > 2) e.sets -= 1;
  }
}

export type QuickSessionResult = {
  label: string;
  warmup: string;
  exercises: ProgramExercise[];
  est_minutes: number;
  notes: string[];
  fatigue: MuscleFatigue[];
  source: "ai" | "rules";
};

/** Deterministic session for the chosen muscles — fallback and guard rails. */
export function buildQuickSession(input: {
  profile: TrainingProfile;
  request: QuickSessionRequest;
  fatigue?: MuscleFatigue[];
  /** Exercise ids the athlete has history on (known loads). */
  known?: string[];
  seed?: string;
}): QuickSessionResult {
  const focus = normalizeQuickFocus(input.request.focus);
  const minutes = Math.max(15, Math.min(120, Math.round(input.request.minutes || 45)));
  const profile = profileForQuick(input.profile, { ...input.request, minutes });
  const goal = profile.goal ?? "general_fitness";
  const level = profile.experience_level ?? "beginner";
  const tags = availableTags(profile);
  const injuries = injuriesFor(profile);
  const cap = levelCap(level);
  const seedN = hashSeed(input.seed ?? `${focus.join("+")}:${minutes}`);
  const known = new Set(input.known ?? []);
  const partner = Boolean(input.request.partner);
  const focusMuscles = new Set(focus.flatMap((f) => QUICK_FOCUS_MUSCLES[f]));

  const slots: { role: Role; patterns: MovementPattern[] }[] = [];
  const take = (key: keyof FocusSlots, role: Role) => {
    const lists = focus.map((f) => [...FOCUS_SLOTS[f][key]]);
    while (lists.some((l) => l.length)) {
      for (const l of lists) {
        const p = l.shift();
        if (p) slots.push({ role, patterns: p });
      }
    }
  };
  take("main", "main");
  take("secondary", "secondary");
  take("accessory", "accessory");

  const usedDay = new Set<string>();
  const exercises: ProgramExercise[] = [];
  slots.slice(0, 10).forEach((slot, idx) => {
    const cands = candidatesFor({ patterns: slot.patterns, tags, cap, injuries });
    const best = cands
      .map((ex) => {
        let s = scoreCandidate({
          ex,
          role: slot.role,
          goal,
          level,
          injuries,
          usedProgram: new Map(),
          usedDay,
          seed: seedN,
          index: idx,
          gymAccess: tags.has("cable_machine") || tags.has("machine"),
        });
        if (known.has(ex.id)) s += 1.5;
        if (partner && ex.equipment_tags.some((t) => t === "dumbbell" || t === "machine" || t === "cable_machine")) s += 0.5;
        return { ex, s };
      })
      .sort((a, b) => b.s - a.s)[0];
    if (!best || best.s < -500) return;
    usedDay.add(best.ex.id);
    exercises.push(prescribe(best.ex, slot.role, goal, level));
  });

  // Nothing fit (e.g. no equipment for those muscles) — bodyweight basics for the area.
  if (exercises.length < 2) {
    for (const ex of EXERCISE_LIBRARY) {
      if (exercises.length >= 4) break;
      if (usedDay.has(ex.id) || !exerciseAllowed(ex, profile)) continue;
      if (!ex.muscle_groups.some((m) => focusMuscles.has(m))) continue;
      usedDay.add(ex.id);
      exercises.push(prescribe(ex, ex.compound ? "secondary" : "accessory", goal, level));
    }
  }

  const fatigue = input.fatigue ?? [];
  fitToTime(exercises, minutes, partner, focusMuscles);
  // Recovering muscles get less, even if that leaves a few minutes spare.
  applyFatigue(exercises, fatigue);
  return finalize({
    label: quickLabel(focus),
    warmup: warmupFor({ exercises, injuries }),
    exercises,
    partner,
    fatigue,
    injuries: injuries.map((i) => INJURY_LABELS[i]),
    source: "rules",
  });
}

function finalize(input: {
  label: string;
  warmup: string;
  exercises: ProgramExercise[];
  partner: boolean;
  fatigue: MuscleFatigue[];
  injuries: string[];
  source: "ai" | "rules";
  extraNotes?: string[];
}): QuickSessionResult {
  const notes = [
    ...sessionNotes({ partner: input.partner, fatigue: input.fatigue, injuries: input.injuries }),
    ...(input.extraNotes ?? []),
  ].slice(0, 4);
  return {
    label: input.label,
    warmup: input.warmup,
    exercises: input.exercises,
    est_minutes: quickMinutes(input.exercises, input.partner),
    notes,
    fatigue: input.fatigue,
    source: input.source,
  };
}

// ── AI version ──────────────────────────────────────────────────────────

const num = z.union([z.number(), z.string().transform((v) => Number(v))]);

export const aiQuickSchema = z.object({
  label: z.string().optional(),
  warmup: z.string().optional(),
  exercises: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().optional(),
        sets: num.optional(),
        reps: z.union([z.array(num), num, z.string()]).optional(),
        rest: num.optional(),
        rir: num.optional(),
        note: z.string().optional(),
      }),
    )
    .min(1),
  tip: z.string().optional(),
});

export function buildQuickSessionMessages(input: {
  profile: TrainingProfile;
  request: QuickSessionRequest;
  fatigue: MuscleFatigue[];
  known: string[];
}): { role: string; content: string }[] {
  const focus = normalizeQuickFocus(input.request.focus);
  const minutes = Math.max(15, Math.min(120, Math.round(input.request.minutes || 45)));
  const profile = profileForQuick(input.profile, { ...input.request, minutes });
  const goal = profile.goal ?? "general_fitness";
  const level = profile.experience_level ?? "beginner";
  const dose = doseFor(goal, level);
  const tags = availableTags(profile);
  const injuries = injuriesFor(profile);
  const cap = levelCap(level);
  const focusMuscles = new Set(focus.flatMap((f) => QUICK_FOCUS_MUSCLES[f]));
  const allowed = EXERCISE_LIBRARY.filter(
    (e) =>
      e.pattern !== "conditioning" &&
      e.equipment_tags.every((t) => t === "bodyweight" || tags.has(t)) &&
      e.level <= cap &&
      !e.avoid.some((a) => injuries.includes(a)) &&
      (focus.includes("full_body") || e.muscle_groups.some((m) => focusMuscles.has(m))),
  );
  const known = new Set(input.known);
  const library = allowed
    .map(
      (e) =>
        `${e.id} | ${e.name} | ${e.muscle_groups.join("/")}${e.compound ? " | compound" : ""}${e.timed ? " | timed(seconds)" : ""}${known.has(e.id) ? " | has-history" : ""}`,
    )
    .join("\n");

  const system = [
    "You are an evidence-based strength coach writing ONE workout the athlete will do right now.",
    "Rules:",
    ...TRAINING_RULES.slice(0, 8).map((r) => `- ${r}`),
    `- Fit about ${minutes} minutes: time ≈ 8 min warm-up + per exercise sets × (reps×4 s + rest) + 1 min.`,
    "- Use ONLY ids from the LIBRARY. No exercise twice. 3–7 exercises.",
    "- Hit every requested muscle group. Compounds first, isolation after.",
    "- Prefer lifts marked has-history so the athlete has known weights, when they fit.",
    input.request.partner
      ? "- They train with a partner and alternate sets: favour equipment two people can share quickly (dumbbells, machines, cables)."
      : "",
    input.fatigue.length
      ? `- These muscles were trained in the last 48h: ${input.fatigue.map((f) => f.muscle).join(", ")} — keep their volume moderate (RIR 2–3).`
      : "",
    "- reps is [min,max]; rest is seconds; rir 0–4. note ≤ 6 words or omit.",
    "- Reply with JSON only:",
    '{"label":"Chest & Shoulders","warmup":"one sentence","exercises":[{"id":"ex-...","sets":3,"reps":[8,12],"rest":90,"rir":2}],"tip":"one short coaching line"}',
  ]
    .filter(Boolean)
    .join("\n");

  const user = [
    `ATHLETE: ${JSON.stringify({
      goal,
      level,
      focus: focus.map((f) => QUICK_FOCUS_LABELS[f]),
      minutes,
      where: input.request.place_name || profile.training_location,
      equipment: profile.equipment_tags?.length
        ? profile.equipment_tags.filter((t) => t !== "bodyweight")
        : profile.equipment_access ?? null,
      injuries: injuries.map((i) => INJURY_LABELS[i]),
      partner: input.request.partner,
    })}`,
    `DOSE: main lifts ${dose.compound[0]}–${dose.compound[1]} reps, rest ~${dose.rest_compound}s; accessories ${dose.accessory[0]}–${dose.accessory[1]} reps, rest ~${dose.rest_accessory}s.`,
    input.request.note ? `REQUEST: ${input.request.note.slice(0, 200)}` : "",
    "LIBRARY (id | name | muscles | flags) — only what's possible at this place:",
    library,
  ]
    .filter(Boolean)
    .join("\n");
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

function parseReps(raw: unknown): [number, number] | null {
  if (Array.isArray(raw)) {
    const nums = raw.map(Number).filter((n) => Number.isFinite(n));
    if (nums.length >= 2) return [nums[0]!, nums[1]!];
    if (nums.length === 1) return [nums[0]!, nums[0]!];
    return null;
  }
  if (typeof raw === "number" && Number.isFinite(raw)) return [raw, raw];
  if (typeof raw === "string") {
    const m = raw.match(/(\d+)\s*[-–to]+\s*(\d+)/);
    if (m) return [Number(m[1]), Number(m[2])];
    const n = Number(raw.replace(/[^\d.]/g, ""));
    if (Number.isFinite(n) && n > 0) return [n, n];
  }
  return null;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Validate + repair the AI session; null when it's unusable. */
export function validateAiQuickSession(input: {
  json: unknown;
  profile: TrainingProfile;
  request: QuickSessionRequest;
  fatigue: MuscleFatigue[];
  known?: string[];
}): QuickSessionResult | null {
  const parsed = aiQuickSchema.safeParse(input.json);
  if (!parsed.success) return null;
  const focus = normalizeQuickFocus(input.request.focus);
  const minutes = Math.max(15, Math.min(120, Math.round(input.request.minutes || 45)));
  const request = { ...input.request, focus, minutes };
  const profile = profileForQuick(input.profile, request);
  const goal = profile.goal ?? "general_fitness";
  const level = profile.experience_level ?? "beginner";
  const dose = doseFor(goal, level);
  const tags = availableTags(profile);
  const injuries = injuriesFor(profile);
  const cap = levelCap(level);
  const partner = Boolean(request.partner);
  const focusMuscles = new Set(focus.flatMap((f) => QUICK_FOCUS_MUSCLES[f]));

  const used = new Set<string>();
  const exercises: ProgramExercise[] = [];
  for (const item of parsed.data.exercises.slice(0, 9)) {
    let ex = findExercise(item.id) ?? findExercise(item.name);
    if (!ex || ex.pattern === "conditioning") continue;
    if (!exerciseAllowed(ex, profile) || used.has(ex.id)) {
      const alt = candidatesFor({ patterns: [ex.pattern], tags, cap, injuries }).find((c) => !used.has(c.id));
      if (!alt) continue;
      ex = alt;
    }
    used.add(ex.id);
    const reps = parseReps(item.reps) ?? (ex.compound ? dose.compound : dose.accessory);
    let [rmin, rmax] = reps[0] <= reps[1] ? reps : [reps[1], reps[0]];
    if (ex.timed) {
      rmin = clamp(rmin, 10, 300);
      rmax = clamp(rmax, rmin, 360);
    } else {
      const lo = ex.compound && ex.loadable ? 3 : 6;
      const hi = ex.loadable ? (ex.compound ? 15 : 25) : 30;
      rmin = clamp(Math.round(rmin), lo, hi);
      rmax = clamp(Math.round(rmax), rmin, Math.min(hi, rmin + 10));
    }
    const sets = clamp(Math.round(Number(item.sets ?? 3)) || 3, 1, ex.compound ? 5 : 4);
    exercises.push({
      exercise_id: ex.id,
      sets,
      reps_min: rmin,
      reps_max: rmax,
      rest_seconds: clamp(
        Math.round(Number(item.rest ?? (ex.compound ? dose.rest_compound : dose.rest_accessory))) || 90,
        30,
        300,
      ),
      rir: clamp(Math.round(Number(item.rir ?? dose.rir[ex.compound ? 0 : 1])) || 0, 0, 4),
      notes: item.note?.trim().slice(0, 80) || undefined,
    });
  }
  if (exercises.filter((e) => !EXERCISE_BY_ID.get(e.exercise_id)?.timed).length < 3) return null;

  const rules = buildQuickSession({ profile: input.profile, request, fatigue: [], known: input.known, seed: "ai-topup" });
  // Every requested area must be trained — top up from the rules session.
  for (const f of focus) {
    if (f === "full_body") continue;
    const muscles = new Set(QUICK_FOCUS_MUSCLES[f]);
    if (exercises.some((e) => primaryHits(e.exercise_id, muscles))) continue;
    const add = rules.exercises.find((e) => primaryHits(e.exercise_id, muscles) && !used.has(e.exercise_id));
    if (add) {
      exercises.push({ ...add });
      used.add(add.exercise_id);
    }
  }
  // Mostly off-target → not what they asked for.
  if (!focus.includes("full_body")) {
    const onTarget = exercises.filter((e) =>
      EXERCISE_BY_ID.get(e.exercise_id)?.muscle_groups.some((m) => focusMuscles.has(m)),
    ).length;
    if (onTarget < Math.ceil(exercises.length / 2)) return null;
  }

  // Short session: top up with lifts from the rules version first (variety
  // over piling sets onto one lift), then fit to the time.
  for (const extra of rules.exercises) {
    const short = quickMinutes(exercises, partner) < minutes - 8 || (minutes >= 40 && exercises.length < 4);
    if (!short || exercises.length >= 8) break;
    if (used.has(extra.exercise_id)) continue;
    exercises.push({ ...extra });
    used.add(extra.exercise_id);
    if (quickMinutes(exercises, partner) > minutes + 3 && exercises.length > 4) {
      exercises.pop();
      used.delete(extra.exercise_id);
    }
  }
  // Compounds first, isolation after (top-ups land at the end).
  const isCompound = (id: string) => (EXERCISE_BY_ID.get(id)?.compound ? 0 : 1);
  exercises.sort((a, b) => isCompound(a.exercise_id) - isCompound(b.exercise_id));
  fitToTime(exercises, minutes, partner, focusMuscles);
  if (quickMinutes(exercises, partner) < minutes * 0.45) return null;
  applyFatigue(exercises, input.fatigue);

  const tip = parsed.data.tip?.trim();
  const label = parsed.data.label?.trim().slice(0, 40);
  return finalize({
    label: label && label.length >= 3 ? label : quickLabel(focus),
    warmup:
      parsed.data.warmup && parsed.data.warmup.trim().length >= 20
        ? parsed.data.warmup.trim().slice(0, 280)
        : warmupFor({ exercises, injuries }),
    exercises,
    partner,
    fatigue: input.fatigue,
    injuries: injuries.map((i) => INJURY_LABELS[i]),
    source: "ai",
    extraNotes: tip && tip.length >= 8 && tip.length <= 160 ? [tip] : [],
  });
}

// ── Chat intent ("plan me a chest and shoulders session now, 45 min") ────

const FOCUS_WORDS: [RegExp, QuickFocus][] = [
  [/\b(chest|pecs?|bench)\b/i, "chest"],
  [/\b(shoulders?|delts?)\b/i, "shoulders"],
  [/\b(back|lats?|pull(?:ing)?)\b/i, "back"],
  [/\b(arms?|biceps?|triceps?|bis|tris)\b/i, "arms"],
  [/\b(legs?|quads?|hamstrings?|hams|calves)\b/i, "legs"],
  [/\b(glutes?|booty|butt)\b/i, "glutes"],
  [/\b(core|abs?|abdominals?)\b/i, "core"],
  [/\b(full[\s-]?body|whole body|everything)\b/i, "full_body"],
];

/** Detect an on-the-spot session request in a chat message. */
export function parseQuickIntent(text: string): {
  focus: QuickFocus[];
  minutes: number | null;
  partner: boolean;
} | null {
  const t = text.toLowerCase();
  const wantsSession =
    /\b(session|workout|routine|plan me|train(?:ing)?|lift|gym)\b/.test(t) &&
    /\b(now|right now|today|tonight|quick|one[\s-]?off|this (?:morning|afternoon|evening)|going to the gym|heading to the gym|at the gym|unplanned|extra)\b/.test(t);
  if (!wantsSession) return null;
  const asks = /\b(plan|give|make|build|create|need|want|write|set ?up|going|heading|about to|let'?s|hit)\b/.test(t);
  if (!asks) return null;
  const focus = FOCUS_WORDS.filter(([re]) => re.test(t)).map(([, f]) => f);
  if (!focus.length) return null;
  const m = t.match(/(\d{2,3})\s*(?:min|mins|minutes|m)\b/) ?? t.match(/(\d)\s*(?:h|hr|hour)/);
  let minutes: number | null = null;
  if (m) {
    const n = Number(m[1]);
    minutes = /h/.test(m[0]) && n < 4 ? n * 60 : n;
    minutes = Math.max(15, Math.min(120, minutes));
  } else if (/half an hour/.test(t)) minutes = 30;
  else if (/an hour/.test(t)) minutes = 60;
  const partner = /\b(friends?|partner|mate|together|gym buddy|training buddy)\b/.test(t);
  return { focus: normalizeQuickFocus(focus), minutes, partner };
}
