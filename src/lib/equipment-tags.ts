/** Canonical tags used for inventory + exercise matching. */
export const EQUIPMENT_TAG_OPTIONS = [
  "barbell",
  "dumbbell",
  "kettlebell",
  "cable_machine",
  "machine",
  "smith_machine",
  "bench",
  "rack",
  "pull_up_bar",
  "band",
  "bodyweight",
  "cardio",
  "other",
] as const;

export type EquipmentTag = (typeof EQUIPMENT_TAG_OPTIONS)[number];

const ALIASES: Record<string, EquipmentTag> = {
  db: "dumbbell",
  dumbbells: "dumbbell",
  "dumb bell": "dumbbell",
  kb: "kettlebell",
  kettlebells: "kettlebell",
  bb: "barbell",
  bar: "barbell",
  olympic: "barbell",
  cable: "cable_machine",
  cables: "cable_machine",
  "cable machine": "cable_machine",
  pulley: "cable_machine",
  squat_rack: "rack",
  "squat rack": "rack",
  power_rack: "rack",
  "power rack": "rack",
  cage: "rack",
  pullup: "pull_up_bar",
  "pull-up": "pull_up_bar",
  "pull up bar": "pull_up_bar",
  "chin up": "pull_up_bar",
  resistance_band: "band",
  bands: "band",
  resistance: "band",
  treadmill: "cardio",
  bike: "cardio",
  rower: "cardio",
  elliptical: "cardio",
  bw: "bodyweight",
  none: "bodyweight",
  free_weights: "dumbbell",
};

function slugifyTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function normalizeEquipmentTag(raw: string): EquipmentTag | null {
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return null;
  if ((EQUIPMENT_TAG_OPTIONS as readonly string[]).includes(cleaned)) {
    return cleaned as EquipmentTag;
  }
  if (ALIASES[cleaned]) return ALIASES[cleaned];
  const slug = slugifyTag(cleaned);
  if ((EQUIPMENT_TAG_OPTIONS as readonly string[]).includes(slug)) {
    return slug as EquipmentTag;
  }
  if (ALIASES[slug]) return ALIASES[slug];
  const spaced = cleaned.replace(/_/g, " ");
  if (ALIASES[spaced]) return ALIASES[spaced];
  return null;
}

export function normalizeEquipmentTags(tags: unknown): EquipmentTag[] {
  if (!Array.isArray(tags)) return [];
  const out: EquipmentTag[] = [];
  for (const t of tags) {
    if (typeof t !== "string") continue;
    const n = normalizeEquipmentTag(t);
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

export function formatEquipmentTag(tag: string): string {
  return tag
    .split("_")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function normalizeEquipmentCategory(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "general";
  return raw.trim().toLowerCase().slice(0, 48);
}
