/**
 * AI program planning + post-session feedback helpers. The model only picks
 * exercises (by library id) and prescriptions; everything is validated and
 * repaired here against the research rules, equipment and injuries, and the
 * curated generator fills any gap.
 */
import { z } from "zod";
import { EXERCISE_BY_ID, EXERCISE_LIBRARY, findExercise } from "./library";
import {
  availableTags,
  balanceVolume,
  buildCuratedProgram,
  candidatesFor,
  dayMinutes,
  exerciseAllowed,
  injuriesFor,
  levelCap,
  programRationale,
  trainingDaysCount,
  trainingTips,
  warmupFor,
  weeklySets,
} from "./generator";
import { MAJOR_MUSCLES, SPLIT_NAMES, TRAINING_RULES, doseFor, weeklySetRange } from "./rules";
import { COACHING_TONES } from "./guidance";
import {
  FOCUS_LABELS,
  INJURY_LABELS,
  type ProgramDay,
  type ProgramExercise,
  type ResolvedProgram,
  type SessionFeedback,
  type TrainingProfile,
} from "./types";

const num = z.union([z.number(), z.string().transform((v) => Number(v))]);

export const aiProgramSchema = z.object({
  name: z.string().optional(),
  days: z
    .array(
      z.object({
        label: z.string().optional(),
        focus: z.string().optional(),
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
          .default([]),
      }),
    )
    .min(1),
  rationale: z.array(z.string()).optional(),
  tips: z.array(z.string()).optional(),
});

/**
 * Parse the model's JSON. Tolerates markdown fences, trailing commas and a
 * reply cut off mid-way (keeps every complete day).
 */
export function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  if (start < 0) throw new Error("no json");
  const body = text.slice(start);
  const end = body.lastIndexOf("}");
  const tries: string[] = [];
  if (end > 0) {
    const whole = body.slice(0, end + 1);
    tries.push(whole);
    tries.push(repairJson(whole));
  }
  for (const t of tries) {
    try {
      return JSON.parse(t);
    } catch {
      /* try next */
    }
  }
  // Several JSON drafts / prose mixed together: take the best whole object.
  const objects = topLevelObjects(text)
    .map((o) => {
      try {
        return JSON.parse(repairJson(o)) as { days?: unknown[] };
      } catch {
        return null;
      }
    })
    .filter((o): o is { days?: unknown[] } => Boolean(o && Array.isArray(o.days) && o.days.length));
  if (objects.length) {
    return objects.sort((a, b) => (b.days?.length ?? 0) - (a.days?.length ?? 0))[0];
  }
  const salvaged = salvageDays(body);
  if (salvaged) return salvaged;
  throw new Error("no json");
}

/**
 * Fix the slips models make in long arrays: trailing commas, and a day or
 * exercise object whose opening brace went missing (`]},"label":…` →
 * `]},{"label":…`). "label" / "id" are always the first key of a day /
 * exercise in our shape, so a key right after `}`/`]` + comma means a new object.
 */
function repairJson(text: string): string {
  return text
    .replace(/([}\]])\s*,\s*"(label|id)"\s*:/g, '$1,{"$2":')
    .replace(/,\s*([}\]])/g, "$1");
}

function topLevelObjects(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = -1;
  let inStr = false;
  let esc = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"' && depth > 0) inStr = true;
    else if (c === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (c === "}" && depth > 0) {
      depth--;
      if (depth === 0 && start >= 0) out.push(text.slice(start, i + 1));
    }
  }
  return out;
}

/** Close a truncated {"name":..,"days":[{..},{..},{.. reply after the last whole day. */
function salvageDays(body: string): unknown | null {
  const stack: string[] = [];
  let inStr = false;
  let esc = false;
  let lastDayEnd = -1;
  for (let i = 0; i < body.length; i++) {
    const c = body[i]!;
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{" || c === "[") stack.push(c);
    else if (c === "}" || c === "]") {
      stack.pop();
      // closed an object sitting directly inside the root's "days" array
      if (c === "}" && stack.length === 2 && stack[0] === "{" && stack[1] === "[") lastDayEnd = i;
    }
  }
  if (lastDayEnd < 0) return null;
  const candidate = repairJson(`${body.slice(0, lastDayEnd + 1)}]}`);
  try {
    const parsed = JSON.parse(candidate) as { days?: unknown[] };
    return Array.isArray(parsed.days) && parsed.days.length ? parsed : null;
  } catch {
    return null;
  }
}

function librarySlice(profile: TrainingProfile): string {
  const tags = availableTags(profile);
  const injuries = injuriesFor(profile);
  const cap = levelCap(profile.experience_level);
  const allowed = EXERCISE_LIBRARY.filter(
    (e) =>
      e.equipment_tags.every((t) => t === "bodyweight" || tags.has(t)) &&
      e.level <= cap &&
      !e.avoid.some((a) => injuries.includes(a)),
  );
  const byPattern = new Map<string, string[]>();
  for (const e of allowed) {
    const list = byPattern.get(e.pattern) ?? [];
    const flags = [
      e.compound ? "compound" : "",
      e.timed ? "timed(seconds)" : "",
      e.friendly.some((f) => injuries.includes(f)) ? "injury-friendly" : "",
    ]
      .filter(Boolean)
      .join(",");
    list.push(`${e.id} | ${e.name} | ${e.muscle_groups.join("/")}${flags ? ` | ${flags}` : ""}`);
    byPattern.set(e.pattern, list);
  }
  return [...byPattern.entries()]
    .map(([p, list]) => `${p.toUpperCase()}:\n${list.join("\n")}`)
    .join("\n");
}

export function buildTrainingMessages(input: {
  profile: TrainingProfile;
  request?: string;
}): { role: string; content: string }[] {
  const { profile } = input;
  const curated = buildCuratedProgram({ profile, seed: "hint" });
  const days = trainingDaysCount(profile);
  const goal = profile.goal ?? "general_fitness";
  const level = profile.experience_level ?? "beginner";
  const dose = doseFor(goal, level);
  const [lo, hi] = weeklySetRange(level, goal);
  const injuries = injuriesFor(profile);
  const budget = profile.session_length_minutes ?? 45;

  const system = [
    "You are an evidence-based strength & conditioning coach writing a one-week training program that repeats weekly.",
    "Rules:",
    ...TRAINING_RULES.map((r) => `- ${r}`),
    `- Exactly ${days} training days. Each session must fit about ${budget} minutes: time ≈ 8 min warm-up + per exercise sets × (reps×4 s + rest) + 1 min.`,
    "- Use ONLY exercise ids from the LIBRARY list. Never invent ids. No exercise twice on the same day.",
    "- Order each day: main compound lifts first, then secondary compounds, then isolation/core, conditioning last.",
    "- 4–8 exercises per day. Main lifts 2–5 sets; accessories 2–4 sets.",
    "- reps is [min,max]. For timed exercises reps are seconds (e.g. [30,45]; brisk walk [600,900]).",
    "- rest is seconds between sets. rir is target reps in reserve (0–4).",
    "- Respect injuries: prefer injury-friendly moves; never load painful patterns.",
    "- Keep it compact: warmup ≤ 20 words, note ≤ 6 words (or omit), 2–4 rationale lines ≤ 20 words each.",
    "- Reply with JSON only, no markdown:",
    '{"name":"...","days":[{"label":"Upper A","focus":"Chest · Back · Shoulders","warmup":"one or two sentences","exercises":[{"id":"ex-...","sets":3,"reps":[8,12],"rest":90,"rir":2,"note":"optional short cue"}]}],"rationale":["2–4 short lines on why this plan fits them"],"tips":["2–3 short coaching tips"]}',
  ].join("\n");

  const user = [
    "ATHLETE:",
    JSON.stringify({
      goal,
      level,
      days_per_week: days,
      session_minutes: budget,
      training_location: profile.training_location,
      equipment_access: profile.equipment_access ?? null,
      equipment_available: profile.equipment_tags?.length
        ? profile.equipment_tags.filter((t) => t !== "bodyweight")
        : undefined,
      injuries: injuries.map((i) => INJURY_LABELS[i]),
      injury_notes: profile.injuries_text || null,
      focus_areas: (profile.focus_areas ?? []).map((f) => FOCUS_LABELS[f]),
      preferred_split: profile.preferred_split ?? "auto",
      sex: profile.sex ?? null,
      age: profile.age_years ?? null,
      units: profile.units,
    }),
    "",
    "TARGETS:",
    `- Suggested split: ${SPLIT_NAMES[curated.split]} (${curated.days.map((d) => d.label).join(", ")}).`,
    `- Main lifts ${dose.compound[0]}–${dose.compound[1]} reps, rest ~${dose.rest_compound}s, RIR ${dose.rir[0]}; accessories ${dose.accessory[0]}–${dose.accessory[1]} reps, rest ~${dose.rest_accessory}s, RIR ${dose.rir[1]}.`,
    `- Weekly hard sets per major muscle (quads, glutes, hamstrings, chest, back, shoulders): ${lo}–${hi}.`,
    input.request ? `\nATHLETE REQUEST: ${input.request}` : "",
    "",
    "LIBRARY (id | name | muscles | flags), already filtered for the equipment at their training place, level and injuries — use what's there:",
    librarySlice(profile),
  ]
    .filter((l) => l !== "")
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

/**
 * Validate + repair an AI program. Returns null if it is unusable overall
 * (wrong shape, or more than half of the days had to be replaced).
 */
export function validateAiProgram(input: {
  json: unknown;
  profile: TrainingProfile;
  seed?: string;
}): (ResolvedProgram & { replacedDays: number; swaps: number }) | null {
  const parsed = aiProgramSchema.safeParse(input.json);
  if (!parsed.success) return null;
  const { profile } = input;
  const curated = buildCuratedProgram({ profile, seed: input.seed ?? "base" });
  const expected = curated.days.length;
  const goal = profile.goal ?? "general_fitness";
  const level = profile.experience_level ?? "beginner";
  const dose = doseFor(goal, level);
  const injuries = injuriesFor(profile);
  const tags = availableTags(profile);
  const cap = levelCap(level);
  const budget = profile.session_length_minutes ?? 45;
  let replacedDays = 0;
  let swaps = 0;

  const aiDays = parsed.data.days.slice(0, expected);
  const days: ProgramDay[] = [];
  for (let i = 0; i < expected; i++) {
    const raw = aiDays[i];
    const fallback = curated.days[i]!;
    if (!raw) {
      days.push(fallback);
      replacedDays += 1;
      continue;
    }
    const used = new Set<string>();
    const exercises: ProgramExercise[] = [];
    for (const item of raw.exercises) {
      let ex = findExercise(item.id) ?? findExercise(item.name);
      if (!ex) continue;
      if (!exerciseAllowed(ex, profile) || used.has(ex.id)) {
        const alt = candidatesFor({ patterns: [ex.pattern], tags, cap, injuries })
          .filter((c) => !used.has(c.id))
          .sort(
            (a, b) =>
              b.friendly.filter((f) => injuries.includes(f)).length -
              a.friendly.filter((f) => injuries.includes(f)).length,
          )[0];
        if (!alt) continue;
        ex = alt;
        swaps += 1;
      }
      used.add(ex.id);
      const reps = parseReps(item.reps) ?? (ex.compound ? dose.compound : dose.accessory);
      let [rmin, rmax] = reps[0] <= reps[1] ? reps : [reps[1], reps[0]];
      if (ex.timed) {
        rmin = clamp(rmin, 10, 1200);
        rmax = clamp(rmax, rmin, 1500);
      } else {
        const lo = ex.compound && ex.loadable ? 3 : 6;
        const hi = ex.loadable ? (ex.compound ? 15 : 25) : 30;
        rmin = clamp(Math.round(rmin), lo, hi);
        rmax = clamp(Math.round(rmax), rmin, Math.min(hi, rmin + 10));
      }
      const conditioning = ex.pattern === "conditioning";
      exercises.push({
        exercise_id: ex.id,
        sets: clamp(Math.round(Number(item.sets ?? 3)) || 3, 1, conditioning ? 10 : 6),
        reps_min: rmin,
        reps_max: rmax,
        rest_seconds: clamp(
          Math.round(Number(item.rest ?? (ex.compound ? dose.rest_compound : dose.rest_accessory))) || 90,
          conditioning ? 0 : 30,
          300,
        ),
        rir: clamp(Math.round(Number(item.rir ?? dose.rir[ex.compound ? 0 : 1])) || 0, 0, 4),
        notes: item.note?.trim().slice(0, 120) || undefined,
      });
    }
    if (exercises.filter((e) => !EXERCISE_BY_ID.get(e.exercise_id)?.timed).length < 3) {
      days.push(fallback);
      replacedDays += 1;
      continue;
    }
    const day: ProgramDay = {
      label: raw.label?.trim().slice(0, 32) || fallback.label,
      focus: raw.focus?.trim().slice(0, 60) || fallback.focus,
      warmup:
        raw.warmup && raw.warmup.trim().length >= 20
          ? raw.warmup.trim().slice(0, 320)
          : warmupFor({ exercises, injuries }),
      exercises,
      est_minutes: 0,
    };
    // fit time budget
    let guard = 0;
    while (dayMinutes(day) > budget * 1.2 + 3 && guard++ < 30) {
      const t = [...day.exercises].reverse().find((e) => e.sets > 2);
      if (t) t.sets -= 1;
      else if (day.exercises.length > 4) day.exercises.pop();
      else break;
    }
    if (dayMinutes(day) < budget * 0.45) {
      days.push(fallback);
      replacedDays += 1;
      continue;
    }
    // Isolation work rarely needs more than 4 straight sets.
    for (const e of day.exercises) {
      const meta = EXERCISE_BY_ID.get(e.exercise_id);
      if (meta && !meta.compound && !meta.timed && e.sets > 4) e.sets = 4;
    }
    // A short day: top it up from the curated day so the athlete's time is used well.
    if (dayMinutes(day) < budget - 12) {
      for (const extra of fallback.exercises) {
        if (dayMinutes(day) >= budget - 8 || day.exercises.length >= 8) break;
        if (day.exercises.some((e) => e.exercise_id === extra.exercise_id)) continue;
        day.exercises.push({ ...extra });
        if (dayMinutes(day) > budget + 3) day.exercises.pop();
      }
    }
    day.est_minutes = dayMinutes(day);
    days.push(day);
  }

  if (replacedDays > Math.floor(expected / 2)) return null;

  balanceVolume(days, level, goal, budget);
  for (const d of days) d.est_minutes = dayMinutes(d);
  const weekly = weeklySets(days);
  const [lo] = weeklySetRange(level, goal);
  const starved = MAJOR_MUSCLES.filter((m) => (weekly[m] ?? 0) < lo * 0.4).length;
  if (starved >= 3) return null;

  const clean = (lines: string[] | undefined, max: number) =>
    (lines ?? [])
      .map((l) => l.trim())
      .filter((l) => l.length >= 8 && l.length <= 180)
      .slice(0, max);
  // Numbers in "why" come from the rules (the model's counts can drift);
  // keep one short qualitative line from the coach if it adds something.
  const coachLine = clean(parsed.data.rationale, 4).find((l) => !/\d/.test(l) && l.length <= 140);
  const rationale = [
    ...programRationale({
      profile,
      split: curated.split,
      days: expected,
      weekly,
      injuries,
      tags,
    }),
    ...(coachLine ? [coachLine] : []),
  ].slice(0, 7);
  const tips = [...clean(parsed.data.tips, 3), ...trainingTips({ goal, level, injuries })];
  const seen = new Set<string>();
  const dedupTips = tips.filter((t) => {
    const key = t.toLowerCase().replace(/[^a-z]/g, "").slice(0, 18);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return {
    name: parsed.data.name?.trim().slice(0, 60) || curated.name,
    split: curated.split,
    source: "ai",
    days,
    weekly_sets: weekly,
    rationale,
    tips: dedupTips.slice(0, 6),
    deload_every_weeks: curated.deload_every_weeks,
    replacedDays,
    swaps,
  };
}

// ── Post-session feedback ─────────────────────────────────────────────

export const feedbackSchema = z.object({
  headline: z.string().min(3).max(140),
  message: z.string().min(3).max(420),
  tips: z.array(z.string().max(160)).max(3).optional(),
});

export function buildFeedbackMessages(input: {
  name?: string | null;
  style?: string | null;
  goal?: string | null;
  level?: string | null;
  dayLabel?: string | null;
  summary: string;
  rules: Pick<SessionFeedback, "headline" | "highlights" | "adjustments">;
}): { role: string; content: string }[] {
  const tone = COACHING_TONES[input.style ?? "balanced"] ?? COACHING_TONES.balanced;
  const system = [
    "You are a personal trainer writing a short post-workout review in a phone app.",
    `Tone: ${tone}`,
    "Use ONLY the facts given. Do not invent weights, reps or exercises. Name exercises exactly as written (never abbreviate or rename them). Do not change the adjustments — explain them.",
    "Write like a human coach texting: plain words, no lists of numbers, no jargon like e1RM.",
    "headline: one line, max ~60 characters, about the session as a whole. message: 2–3 short sentences: what went well, the key change for next time, and one recovery cue (sleep, protein, or a walk).",
    "Use the athlete's name at most once.",
    'Reply with JSON only: {"headline":"...","message":"...","tips":["optional short tip"]}',
  ].join("\n");
  const user = [
    `Athlete: ${input.name || "athlete"} · goal ${input.goal ?? "general fitness"} · level ${input.level ?? "beginner"}`,
    `Session: ${input.dayLabel ?? "workout"}`,
    "Logged sets:",
    input.summary,
    "Rule engine highlights:",
    ...(input.rules.highlights.length ? input.rules.highlights.map((h) => `- ${h}`) : ["- (none)"]),
    "Next-session adjustments (keep these exactly):",
    ...(input.rules.adjustments.length ? input.rules.adjustments.map((h) => `- ${h}`) : ["- Keep loads, add a rep where possible."]),
  ].join("\n");
  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}
