import { describe, expect, it } from "vitest";
import { accessFromText, ensureDefaultPlace, findPlace, placeInText, placeTags } from "./places";
import { buildQuickSession } from "./quick-session";
import { buildCuratedProgram } from "./generator";
import { EXERCISE_BY_ID, exerciseFits } from "./library";
import { trainingProfileFromStore } from "./store";
import { defaultStore } from "@/lib/guest/repository";
import type { GuestGym, GuestStore } from "@/lib/guest/types";
import { normalizeEquipmentTags } from "@/lib/equipment-tags";

let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;

function onboarded(): GuestStore {
  const s = defaultStore();
  s.profile = {
    ...s.profile,
    onboarding_completed_at: "2026-12-01T00:00:00Z",
    training_location: "gym",
    equipment_access: "full_gym",
    experience_level: "intermediate",
    goal: "muscle",
    days_per_week: 4,
  };
  return s;
}

const eq = (name: string, tags: string[]) => ({
  id: id(),
  name,
  category: "free_weights",
  equipment_tags: tags,
  photo_blob_id: null,
  identified_by_ai: true,
  confirmed: true,
});

describe("training places", () => {
  it("creates a default place from the profile when none exist", () => {
    const s = onboarded();
    expect(ensureDefaultPlace(s, id)).toBe(true);
    expect(s.gyms).toHaveLength(1);
    expect(s.gyms[0]!.is_default).toBe(true);
    expect(s.gyms[0]!.base_access).toBe("full_gym");
  });

  it("migrates existing gear into a default place without shrinking the setup", () => {
    const s = onboarded();
    s.gyms = [{ id: id(), name: "Iron Temple", is_home: false, equipment: [eq("Bench", ["bench"])] }];
    ensureDefaultPlace(s, id);
    expect(s.gyms[0]!.is_default).toBe(true);
    expect(placeTags(s.gyms[0]!)).toContain("barbell");
  });

  it("a dumbbell-only place yields only dumbbell / bodyweight moves", () => {
    const place: GuestGym = { id: id(), name: "Causs's garage", is_home: false, equipment: [eq("Dumbbell rack", ["dumbbell"])] };
    const tags = placeTags(place)!;
    expect(tags).toEqual(["bodyweight", "dumbbell"]);
    const s = onboarded();
    const q = buildQuickSession({
      profile: trainingProfileFromStore(s),
      request: {
        focus: ["chest", "shoulders"],
        minutes: 45,
        equipment_access: null,
        training_location: "gym",
        partner: false,
        equipment_tags: tags,
      },
      seed: "t",
    });
    expect(q.exercises.length).toBeGreaterThanOrEqual(3);
    for (const e of q.exercises) {
      const ex = EXERCISE_BY_ID.get(e.exercise_id)!;
      expect(ex.equipment_tags.every((t) => t === "dumbbell" || t === "bodyweight")).toBe(true);
    }
  });

  it("the weekly program uses the default place's gear", () => {
    const s = onboarded();
    s.gyms = [
      { id: id(), name: "Home", is_home: true, equipment: [eq("Adjustable dumbbells", ["dumbbell"]), eq("Bench", ["bench"])], is_default: true, base_access: null },
    ];
    const profile = trainingProfileFromStore(s);
    expect(profile.training_location).toBe("home");
    const program = buildCuratedProgram({ profile, seed: "x" });
    const tags = new Set(placeTags(s.gyms[0]!)!);
    for (const d of program.days) for (const e of d.exercises) expect(exerciseFits(EXERCISE_BY_ID.get(e.exercise_id)!, tags)).toBe(true);
  });

  it("finds places by name and in free text", () => {
    const s = onboarded();
    s.gyms = [
      { id: id(), name: "My gym", is_home: false, equipment: [] },
      { id: id(), name: "Home", is_home: true, equipment: [] },
      { id: id(), name: "Iron Temple", is_home: false, equipment: [] },
    ];
    expect(findPlace(s, "iron temple")?.name).toBe("Iron Temple");
    expect(findPlace(s, "at home")?.name).toBe("Home");
    expect(placeInText(s, "I'm at Iron Temple, give me legs now")?.name).toBe("Iron Temple");
    expect(accessFromText("at my friend's gym with only dumbbells")).toBe("dumbbells");
    expect(accessFromText("hotel room, no equipment")).toBe("bodyweight");
  });
});

describe("equipment tag mapping from photos", () => {
  it("maps common names to library tags", () => {
    expect(normalizeEquipmentTags(["Dumbbell rack", "Cable crossover", "Power rack", "Adjustable bench", "Leg press", "Hex bar", "Dip station", "Smith machine", "Kettlebells", "pull-up bar"])).toEqual([
      "dumbbell",
      "cable_machine",
      "rack",
      "bench",
      "machine",
      "trap_bar",
      "dip_bars",
      "smith_machine",
      "kettlebell",
      "pull_up_bar",
    ]);
  });
});
