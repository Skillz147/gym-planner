import { TROPHY_CATALOG, trophyById, type TrophyDef } from "@/lib/trophies";
import type { CheckInRewardId } from "@/lib/guest/types";
import { absoluteUrl } from "@/lib/site";

const VALID = new Set(TROPHY_CATALOG.map((t) => t.id));

export function isTrophyId(raw: string): raw is CheckInRewardId {
  return VALID.has(raw as CheckInRewardId);
}

export function earnPagePath(trophyId: CheckInRewardId, athleteName?: string): string {
  const base = `/earn/${trophyId}`;
  const name = athleteName?.trim();
  if (!name) return base;
  return `${base}?name=${encodeURIComponent(name.slice(0, 40))}`;
}

export function earnPageUrl(trophyId: CheckInRewardId, athleteName?: string): string {
  return absoluteUrl(earnPagePath(trophyId, athleteName));
}

export function resolveEarnTrophy(id: string): TrophyDef | null {
  if (!isTrophyId(id)) return null;
  return trophyById(id) ?? null;
}

export function allEarnTrophies(): TrophyDef[] {
  return TROPHY_CATALOG;
}
