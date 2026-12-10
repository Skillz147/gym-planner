/**
 * Curated exercise library — tagged by muscle, movement pattern, equipment,
 * difficulty and common injury contraindications. Ids for the original seed
 * exercises are kept so older logs still line up.
 */
import type { InjuryArea, LibraryExercise, MovementPattern, Muscle } from "./types";

type Def = {
  id: string;
  name: string;
  m: Muscle[];
  p: MovementPattern;
  eq?: string[];
  lvl?: 1 | 2 | 3;
  c?: boolean;
  load?: boolean;
  avoid?: InjuryArea[];
  ok?: InjuryArea[];
  timed?: boolean;
  how?: string;
};

const DEFS: Def[] = [
  // ── Squat pattern
  { id: "ex-bodyweight-squat", name: "Bodyweight Squat", m: ["quads", "glutes"], p: "squat", c: true, load: false, avoid: ["knee"], how: "Feet shoulder-width, sit between your hips, knees track over toes." },
  { id: "ex-box-squat-bw", name: "Box Squat (to a chair)", m: ["quads", "glutes"], p: "squat", c: true, load: false, ok: ["knee", "lower_back"], how: "Sit back to a chair or box, tap it lightly, stand tall. Pick a height that's pain-free." },
  { id: "ex-goblet-squat", name: "Goblet Squat", m: ["quads", "glutes", "core"], p: "squat", eq: ["dumbbell"], c: true, ok: ["lower_back"], how: "Hold a dumbbell at your chest, sit between your hips, chest tall." },
  { id: "ex-db-box-squat", name: "Dumbbell Box Squat", m: ["quads", "glutes"], p: "squat", eq: ["dumbbell"], c: true, ok: ["knee", "lower_back"], how: "Goblet-hold a dumbbell and squat to a box — controls depth for cranky knees." },
  { id: "ex-squat", name: "Barbell Back Squat", m: ["quads", "glutes", "core"], p: "squat", eq: ["barbell", "rack"], lvl: 2, c: true, avoid: ["knee", "lower_back"], how: "Bar on upper back, brace, sit down and stand up with the bar over mid-foot." },
  { id: "ex-front-squat", name: "Front Squat", m: ["quads", "glutes", "core"], p: "squat", eq: ["barbell", "rack"], lvl: 3, c: true, avoid: ["knee", "wrist"] },
  { id: "ex-leg-press", name: "Leg Press", m: ["quads", "glutes"], p: "squat", eq: ["machine"], c: true, ok: ["lower_back"], how: "Feet mid-platform, lower until hips start to tuck, press through the whole foot." },
  { id: "ex-hack-squat", name: "Hack Squat", m: ["quads", "glutes"], p: "squat", eq: ["machine"], lvl: 2, c: true, avoid: ["knee"], ok: ["lower_back"] },
  { id: "ex-smith-squat", name: "Smith Machine Squat", m: ["quads", "glutes"], p: "squat", eq: ["smith_machine"], c: true },
  // ── Lunge / single leg
  { id: "ex-step-back-lunge", name: "Reverse Lunge", m: ["quads", "glutes"], p: "lunge", c: true, load: false, ok: ["knee"], how: "Step back, lower the back knee softly, drive up through the front heel." },
  { id: "ex-lunge", name: "Dumbbell Walking Lunge", m: ["quads", "glutes"], p: "lunge", eq: ["dumbbell"], c: true, avoid: ["knee"] },
  { id: "ex-db-reverse-lunge", name: "Dumbbell Reverse Lunge", m: ["quads", "glutes"], p: "lunge", eq: ["dumbbell"], c: true, ok: ["knee"] },
  { id: "ex-split-squat", name: "Split Squat", m: ["quads", "glutes"], p: "lunge", c: true, load: false, avoid: ["knee"] },
  { id: "ex-bulgarian-split-squat", name: "Dumbbell Bulgarian Split Squat", m: ["quads", "glutes"], p: "lunge", eq: ["dumbbell", "bench"], lvl: 2, c: true, avoid: ["knee"], ok: ["lower_back"] },
  { id: "ex-step-up", name: "Dumbbell Step-up", m: ["quads", "glutes"], p: "lunge", eq: ["dumbbell", "bench"], c: true, ok: ["lower_back"], how: "Low box first. Push through the top foot, don't bounce off the back leg." },
  // ── Hinge
  { id: "ex-db-rdl", name: "Dumbbell Romanian Deadlift", m: ["hamstrings", "glutes", "back"], p: "hinge", eq: ["dumbbell"], c: true, ok: ["knee"], how: "Soft knees, push hips back, dumbbells close to your legs, flat back." },
  { id: "ex-rdl", name: "Romanian Deadlift", m: ["hamstrings", "glutes", "back"], p: "hinge", eq: ["barbell"], lvl: 2, c: true, avoid: ["lower_back"], ok: ["knee"] },
  { id: "ex-deadlift", name: "Conventional Deadlift", m: ["hamstrings", "glutes", "back"], p: "hinge", eq: ["barbell"], lvl: 3, c: true, avoid: ["lower_back"] },
  { id: "ex-trap-bar-deadlift", name: "Trap Bar Deadlift", m: ["quads", "glutes", "hamstrings"], p: "hinge", eq: ["trap_bar"], lvl: 2, c: true },
  { id: "ex-kb-swing", name: "Kettlebell Swing", m: ["glutes", "hamstrings"], p: "hinge", eq: ["kettlebell"], lvl: 2, c: true, avoid: ["lower_back"] },
  { id: "ex-single-leg-rdl", name: "Single-Leg Dumbbell RDL", m: ["hamstrings", "glutes"], p: "hinge", eq: ["dumbbell"], lvl: 2, c: true, ok: ["knee", "lower_back"] },
  { id: "ex-good-morning-band", name: "Band Good Morning", m: ["hamstrings", "glutes"], p: "hinge", eq: ["band"], c: true, avoid: ["lower_back"], ok: ["knee"] },
  // ── Glute / hamstring / quad isolation
  { id: "ex-glute-bridge", name: "Glute Bridge", m: ["glutes", "hamstrings"], p: "glute", load: false, ok: ["knee", "lower_back"], how: "Lie on your back, drive through heels, squeeze glutes at the top." },
  { id: "ex-single-leg-bridge", name: "Single-Leg Glute Bridge", m: ["glutes", "hamstrings"], p: "glute", load: false, ok: ["knee", "lower_back"] },
  { id: "ex-db-hip-thrust", name: "Dumbbell Hip Thrust", m: ["glutes", "hamstrings"], p: "glute", eq: ["dumbbell", "bench"], ok: ["knee", "lower_back"] },
  { id: "ex-hip-thrust", name: "Barbell Hip Thrust", m: ["glutes", "hamstrings"], p: "glute", eq: ["barbell", "bench"], lvl: 2, c: true, ok: ["knee"] },
  { id: "ex-cable-kickback", name: "Cable Glute Kickback", m: ["glutes"], p: "glute", eq: ["cable_machine"], ok: ["knee", "lower_back"] },
  { id: "ex-leg-curl", name: "Lying / Seated Leg Curl", m: ["hamstrings"], p: "hamstring_iso", eq: ["machine"], ok: ["knee", "lower_back"] },
  { id: "ex-slider-curl", name: "Slider Hamstring Curl", m: ["hamstrings", "glutes"], p: "hamstring_iso", load: false, lvl: 2, ok: ["lower_back"] },
  { id: "ex-leg-extension", name: "Leg Extension", m: ["quads"], p: "quad_iso", eq: ["machine"], ok: ["lower_back"] },
  { id: "ex-wall-sit", name: "Wall Sit", m: ["quads"], p: "quad_iso", load: false, timed: true, ok: ["lower_back"] },
  { id: "ex-calf-raise", name: "Standing Calf Raise", m: ["calves"], p: "calf", load: false, ok: ["knee", "lower_back"] },
  { id: "ex-db-calf-raise", name: "Dumbbell Calf Raise", m: ["calves"], p: "calf", eq: ["dumbbell"], ok: ["knee", "lower_back"] },
  // ── Horizontal push
  { id: "ex-incline-push-up", name: "Incline Push-up", m: ["chest", "triceps", "core"], p: "horizontal_push", load: false, ok: ["wrist", "shoulder"], how: "Hands on a bench, table or wall — the higher the hands, the easier." },
  { id: "ex-push-up", name: "Push-up", m: ["chest", "triceps", "core"], p: "horizontal_push", load: false, avoid: ["wrist"], how: "Body in one line, elbows ~45°, chest to just above the floor." },
  { id: "ex-db-bench", name: "Dumbbell Bench Press", m: ["chest", "triceps", "shoulders"], p: "horizontal_push", eq: ["dumbbell", "bench"], c: true, ok: ["shoulder"] },
  { id: "ex-db-floor-press", name: "Dumbbell Floor Press", m: ["chest", "triceps"], p: "horizontal_push", eq: ["dumbbell"], c: true, ok: ["shoulder"], how: "Lie on the floor, press up, let the elbows touch down softly each rep." },
  { id: "ex-bench", name: "Barbell Bench Press", m: ["chest", "triceps", "shoulders"], p: "horizontal_push", eq: ["barbell", "bench"], lvl: 2, c: true, avoid: ["shoulder"] },
  { id: "ex-incline-db-press", name: "Incline Dumbbell Press", m: ["chest", "shoulders", "triceps"], p: "horizontal_push", eq: ["dumbbell", "bench"], c: true },
  { id: "ex-machine-chest-press", name: "Machine Chest Press", m: ["chest", "triceps"], p: "horizontal_push", eq: ["machine"], c: true, ok: ["shoulder", "wrist"] },
  { id: "ex-dips", name: "Dips", m: ["chest", "triceps"], p: "horizontal_push", eq: ["dip_bars"], lvl: 2, c: true, load: false, avoid: ["shoulder", "elbow"] },
  // ── Chest iso
  { id: "ex-cable-fly", name: "Cable Fly", m: ["chest"], p: "chest_iso", eq: ["cable_machine"], ok: ["wrist"] },
  { id: "ex-db-fly", name: "Dumbbell Fly", m: ["chest"], p: "chest_iso", eq: ["dumbbell", "bench"], avoid: ["shoulder"] },
  // ── Vertical push
  { id: "ex-db-shoulder-press", name: "Seated Dumbbell Shoulder Press", m: ["shoulders", "triceps"], p: "vertical_push", eq: ["dumbbell"], c: true, avoid: ["shoulder"], how: "Ribs down, press overhead, lower to ear height." },
  { id: "ex-ohp", name: "Overhead Press", m: ["shoulders", "triceps", "core"], p: "vertical_push", eq: ["barbell"], lvl: 2, c: true, avoid: ["shoulder", "lower_back"] },
  { id: "ex-landmine-press", name: "Landmine Press", m: ["shoulders", "chest", "triceps"], p: "vertical_push", eq: ["barbell"], c: true, ok: ["shoulder", "lower_back"] },
  { id: "ex-pike-push-up", name: "Pike Push-up", m: ["shoulders", "triceps"], p: "vertical_push", load: false, lvl: 2, avoid: ["shoulder", "wrist"] },
  { id: "ex-machine-shoulder-press", name: "Machine Shoulder Press", m: ["shoulders", "triceps"], p: "vertical_push", eq: ["machine"], c: true },
  { id: "ex-band-press", name: "Band Overhead Press", m: ["shoulders", "triceps"], p: "vertical_push", eq: ["band"], c: true },
  // ── Horizontal pull
  { id: "ex-dumbbell-row", name: "Single-Arm Dumbbell Row", m: ["back", "biceps"], p: "horizontal_pull", eq: ["dumbbell"], c: true, ok: ["lower_back", "shoulder"], how: "Support on a bench or knee, pull the dumbbell to your hip." },
  { id: "ex-band-row", name: "Band / Towel Row", m: ["back", "biceps"], p: "horizontal_pull", eq: ["band"], c: true, load: false, ok: ["lower_back", "shoulder"] },
  { id: "ex-inverted-row", name: "Inverted Row (table or bar)", m: ["back", "biceps"], p: "horizontal_pull", c: true, load: false, how: "Under a sturdy table or low bar, body straight, pull chest up." },
  { id: "ex-barbell-row", name: "Barbell Row", m: ["back", "biceps"], p: "horizontal_pull", eq: ["barbell"], lvl: 2, c: true, avoid: ["lower_back"] },
  { id: "ex-chest-supported-row", name: "Chest-Supported Dumbbell Row", m: ["back", "biceps"], p: "horizontal_pull", eq: ["dumbbell", "bench"], c: true, ok: ["lower_back"] },
  { id: "ex-seated-cable-row", name: "Seated Cable Row", m: ["back", "biceps"], p: "horizontal_pull", eq: ["cable_machine"], c: true, ok: ["lower_back"] },
  { id: "ex-machine-row", name: "Machine Row", m: ["back", "biceps"], p: "horizontal_pull", eq: ["machine"], c: true, ok: ["lower_back", "shoulder"] },
  // ── Vertical pull
  { id: "ex-lat-pulldown", name: "Lat Pulldown", m: ["back", "biceps"], p: "vertical_pull", eq: ["cable_machine"], c: true, ok: ["lower_back"] },
  { id: "ex-pull-up", name: "Pull-up / Chin-up", m: ["back", "biceps"], p: "vertical_pull", eq: ["pull_up_bar"], lvl: 2, c: true, load: false, avoid: ["shoulder", "elbow"] },
  { id: "ex-assisted-pull-up", name: "Band-Assisted Pull-up", m: ["back", "biceps"], p: "vertical_pull", eq: ["pull_up_bar", "band"], c: true, load: false },
  { id: "ex-band-pulldown", name: "Band Lat Pulldown", m: ["back", "biceps"], p: "vertical_pull", eq: ["band"], c: true, load: false, ok: ["shoulder"] },
  { id: "ex-db-pullover", name: "Dumbbell Pullover", m: ["back", "chest"], p: "vertical_pull", eq: ["dumbbell", "bench"], avoid: ["shoulder"] },
  // ── Delts
  { id: "ex-lateral-raise", name: "Dumbbell Lateral Raise", m: ["shoulders"], p: "lateral_delt", eq: ["dumbbell"], how: "Light weight, raise to shoulder height, slow on the way down." },
  { id: "ex-cable-lateral-raise", name: "Cable Lateral Raise", m: ["shoulders"], p: "lateral_delt", eq: ["cable_machine"] },
  { id: "ex-band-lateral-raise", name: "Band Lateral Raise", m: ["shoulders"], p: "lateral_delt", eq: ["band"] },
  { id: "ex-face-pull", name: "Face Pull", m: ["shoulders", "back"], p: "rear_delt", eq: ["cable_machine"], ok: ["shoulder", "neck"] },
  { id: "ex-band-pull-apart", name: "Band Pull-Apart", m: ["shoulders", "back"], p: "rear_delt", eq: ["band"], load: false, ok: ["shoulder", "neck"] },
  { id: "ex-reverse-fly", name: "Dumbbell Reverse Fly", m: ["shoulders", "back"], p: "rear_delt", eq: ["dumbbell"], ok: ["shoulder"] },
  // ── Arms
  { id: "ex-db-curl", name: "Dumbbell Curl", m: ["biceps"], p: "biceps", eq: ["dumbbell"] },
  { id: "ex-hammer-curl", name: "Hammer Curl", m: ["biceps"], p: "biceps", eq: ["dumbbell"], ok: ["wrist", "elbow"] },
  { id: "ex-cable-curl", name: "Cable Curl", m: ["biceps"], p: "biceps", eq: ["cable_machine"] },
  { id: "ex-band-curl", name: "Band Curl", m: ["biceps"], p: "biceps", eq: ["band"], load: false },
  { id: "ex-triceps-pushdown", name: "Triceps Pushdown", m: ["triceps"], p: "triceps", eq: ["cable_machine"], ok: ["shoulder"] },
  { id: "ex-db-overhead-extension", name: "Dumbbell Overhead Triceps Extension", m: ["triceps"], p: "triceps", eq: ["dumbbell"], avoid: ["shoulder", "elbow"] },
  { id: "ex-bench-dip", name: "Bench Dip", m: ["triceps"], p: "triceps", load: false, avoid: ["shoulder", "wrist"] },
  { id: "ex-close-grip-push-up", name: "Close-Grip Push-up", m: ["triceps", "chest"], p: "triceps", load: false, avoid: ["wrist"] },
  { id: "ex-band-pushdown", name: "Band Triceps Pushdown", m: ["triceps"], p: "triceps", eq: ["band"], load: false, ok: ["shoulder"] },
  // ── Core
  { id: "ex-plank", name: "Plank", m: ["core"], p: "core", load: false, timed: true, ok: ["lower_back"], how: "Forearms down, squeeze glutes, breathe — stop before your hips sag." },
  { id: "ex-bird-dog", name: "Bird Dog", m: ["core", "back"], p: "core", load: false, ok: ["lower_back"] },
  { id: "ex-dead-bug", name: "Dead Bug", m: ["core"], p: "core", load: false, ok: ["lower_back", "neck"] },
  { id: "ex-side-plank", name: "Side Plank", m: ["core"], p: "core", load: false, timed: true, avoid: ["shoulder"], ok: ["lower_back"] },
  { id: "ex-pallof-press", name: "Pallof Press", m: ["core"], p: "core", eq: ["cable_machine"], ok: ["lower_back"] },
  { id: "ex-band-pallof", name: "Band Pallof Press", m: ["core"], p: "core", eq: ["band"], load: false, ok: ["lower_back"] },
  { id: "ex-hanging-knee-raise", name: "Hanging Knee Raise", m: ["core"], p: "core", eq: ["pull_up_bar"], load: false, lvl: 2, avoid: ["shoulder"] },
  { id: "ex-cable-crunch", name: "Cable Crunch", m: ["core"], p: "core", eq: ["cable_machine"], avoid: ["neck"] },
  // ── Carry / conditioning
  { id: "ex-farmer-carry", name: "Farmer Carry", m: ["core", "back"], p: "carry", eq: ["dumbbell"], c: true, timed: true, ok: ["knee"] },
  { id: "ex-brisk-walk", name: "Brisk Walk / Incline Walk", m: ["quads", "calves"], p: "conditioning", load: false, timed: true, ok: ["knee", "lower_back", "shoulder", "wrist", "hip", "elbow", "neck"] },
  { id: "ex-bike-intervals", name: "Bike Intervals", m: ["quads", "glutes"], p: "conditioning", eq: ["cardio"], load: false, timed: true, ok: ["knee", "lower_back", "shoulder", "wrist", "elbow", "neck"] },
  { id: "ex-mountain-climber", name: "Mountain Climbers", m: ["core", "quads"], p: "conditioning", load: false, timed: true, avoid: ["wrist", "shoulder"] },
  { id: "ex-jumping-jacks", name: "Jumping Jacks", m: ["calves", "shoulders"], p: "conditioning", load: false, timed: true, avoid: ["knee", "ankle"] },
];

function toExercise(d: Def): LibraryExercise {
  const lvl = d.lvl ?? 1;
  return {
    id: d.id,
    slug: d.id.replace(/^ex-/, ""),
    name: d.name,
    muscle_groups: d.m,
    pattern: d.p,
    equipment_tags: d.eq?.length ? d.eq : ["bodyweight"],
    level: lvl,
    difficulty: lvl === 1 ? "beginner" : lvl === 2 ? "intermediate" : "advanced",
    compound: d.c ?? false,
    loadable: d.load ?? !(d.eq ?? []).every((t) => t === "band"),
    avoid: d.avoid ?? [],
    friendly: d.ok ?? [],
    timed: d.timed,
    instructions: d.how,
  };
}

export const EXERCISE_LIBRARY: LibraryExercise[] = DEFS.map(toExercise);

export const EXERCISE_BY_ID: Map<string, LibraryExercise> = new Map(
  EXERCISE_LIBRARY.map((e) => [e.id, e]),
);

/** Loose lookup by id, slug or name (AI + chat swaps). */
export function findExercise(ref: string | null | undefined): LibraryExercise | null {
  if (!ref) return null;
  const raw = ref.trim().toLowerCase();
  if (!raw) return null;
  const byId = EXERCISE_BY_ID.get(raw) ?? EXERCISE_BY_ID.get(`ex-${raw}`);
  if (byId) return byId;
  const slugish = raw.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const exact = EXERCISE_LIBRARY.find(
    (e) => e.slug === slugish || e.name.toLowerCase() === raw,
  );
  if (exact) return exact;
  return (
    EXERCISE_LIBRARY.find((e) => e.name.toLowerCase().includes(raw)) ??
    EXERCISE_LIBRARY.find((e) => raw.includes(e.name.toLowerCase())) ??
    null
  );
}

/** Equipment tags implied by the athlete's access choice. */
export function equipmentForAccess(
  access: string | null | undefined,
  location: string | null | undefined,
): Set<string> {
  const base = new Set<string>(["bodyweight"]);
  const resolved =
    access ?? (location === "home" ? "dumbbells" : "full_gym");
  if (resolved === "bodyweight") {
    base.add("band");
    return base;
  }
  if (resolved === "dumbbells") {
    ["dumbbell", "band"].forEach((t) => base.add(t));
    return base;
  }
  if (resolved === "basic_gym") {
    ["dumbbell", "bench", "machine", "cable_machine", "band", "cardio", "pull_up_bar"].forEach((t) =>
      base.add(t),
    );
    return base;
  }
  [
    "dumbbell",
    "barbell",
    "bench",
    "rack",
    "machine",
    "cable_machine",
    "smith_machine",
    "pull_up_bar",
    "band",
    "kettlebell",
    "cardio",
    "dip_bars",
    "trap_bar",
  ].forEach((t) => base.add(t));
  return base;
}

export function exerciseFits(ex: LibraryExercise, tags: Set<string>): boolean {
  return ex.equipment_tags.every((t) => t === "bodyweight" || tags.has(t));
}
