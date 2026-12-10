/**
 * Training places ("Home", "My gym", a friend's garage…). Each has its own
 * gear inventory (scanned or typed) plus an optional preset as a base. The
 * default place drives the weekly program; Train now can pick any place.
 */
import type { GuestGym, GuestStore } from "@/lib/guest/types";
import { equipmentForAccess } from "./library";
import { EQUIPMENT_ACCESS_LABELS, type EquipmentAccess } from "./types";

type StoreLike = Pick<GuestStore, "gyms" | "profile">;

/** Every equipment tag available at a place (always includes bodyweight). Null = nothing known. */
export function placeTags(gym: Pick<GuestGym, "equipment" | "base_access" | "is_home">): string[] | null {
  const tags = new Set<string>();
  if (gym.base_access) {
    for (const t of equipmentForAccess(gym.base_access, gym.is_home ? "home" : "gym")) tags.add(t);
  }
  for (const eq of gym.equipment ?? []) {
    if (eq.confirmed === false) continue;
    for (const t of eq.equipment_tags ?? []) if (t && t !== "other") tags.add(t);
  }
  if (!tags.size) return null;
  tags.add("bodyweight");
  return [...tags].sort();
}

export function defaultPlace(store: StoreLike): GuestGym | null {
  const gyms = store.gyms ?? [];
  return gyms.find((g) => g.is_default) ?? null;
}

/** Find a place by id or (fuzzy) name — "my gym", "at home", "Causs's place". */
export function findPlace(store: StoreLike, ref: string | null | undefined): GuestGym | null {
  if (!ref) return null;
  const gyms = store.gyms ?? [];
  const byId = gyms.find((g) => g.id === ref);
  if (byId) return byId;
  const norm = (v: string) => v.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const q = norm(ref).replace(/^(at|the|my)\s+/, "");
  if (!q) return null;
  return (
    gyms.find((g) => norm(g.name) === q || norm(g.name).replace(/^(my|the)\s+/, "") === q) ??
    gyms.find((g) => norm(g.name).includes(q) || q.includes(norm(g.name))) ??
    (/^home$/.test(q) ? gyms.find((g) => g.is_home) ?? null : null)
  );
}

/** Saved places mentioned in free text ("I'm at Iron Temple today"). */
export function placeInText(store: StoreLike, text: string): GuestGym | null {
  const t = text.toLowerCase().replace(/[’']/g, "");
  const gyms = [...(store.gyms ?? [])].sort((a, b) => b.name.length - a.name.length);
  for (const g of gyms) {
    const name = g.name.toLowerCase().replace(/[’']/g, "").trim();
    if (name.length >= 3 && t.includes(name)) return g;
  }
  if (/\b(at|from) home\b/.test(t)) return gyms.find((g) => g.is_home) ?? null;
  return null;
}

/** Equipment preset implied by a free-text description ("only dumbbells", "no equipment"). */
export function accessFromText(text: string): EquipmentAccess | null {
  const t = text.toLowerCase();
  if (/\b(no equipment|bodyweight only|just bodyweight|nothing but (?:my )?body|hotel room)\b/.test(t)) return "bodyweight";
  if (/\b(only|just) (?:a (?:pair of )?)?dumb ?bells?\b|\bdumb ?bells? only\b/.test(t)) return "dumbbells";
  if (/\b(basic|small|hotel) gym\b/.test(t)) return "basic_gym";
  if (/\b(full|big|commercial) gym\b/.test(t)) return "full_gym";
  return null;
}

export function placeSummary(gym: GuestGym): string {
  const parts: string[] = [];
  if (gym.base_access) parts.push(EQUIPMENT_ACCESS_LABELS[gym.base_access].label);
  const n = gym.equipment?.length ?? 0;
  if (n) parts.push(`${n} piece${n === 1 ? "" : "s"} of gear`);
  return parts.join(" · ") || "No gear yet";
}

/**
 * Make sure there's exactly one default place. Existing gear migrates into
 * it; the profile's equipment choice becomes its base so nothing shrinks.
 */
export function ensureDefaultPlace(store: GuestStore, newId: () => string): boolean {
  if (!store.profile?.onboarding_completed_at) return false;
  store.gyms ??= [];
  const home = store.profile.training_location === "home";
  const access: EquipmentAccess = store.profile.equipment_access ?? (home ? "dumbbells" : "full_gym");
  let changed = false;
  const defaults = store.gyms.filter((g) => g.is_default);
  if (defaults.length > 1) {
    defaults.slice(1).forEach((g) => (g.is_default = false));
    changed = true;
  }
  if (!store.gyms.length) {
    store.gyms.push({
      id: newId(),
      name: home ? "Home" : "My gym",
      is_home: home,
      equipment: [],
      base_access: access,
      is_default: true,
    });
    return true;
  }
  if (!defaults.length) {
    const pick = store.gyms.find((g) => g.is_home === home) ?? store.gyms[0]!;
    pick.is_default = true;
    if (pick.base_access === undefined) pick.base_access = access;
    changed = true;
  }
  return changed;
}
