/**
 * Weekly diet helpers. Meal planning itself lives in src/lib/nutrition
 * (curated food guide + target-aware generator + AI planner).
 */

/** ISO week key in the athlete's timezone (Mon-based), e.g. 2026-W11. */
export function dietWeekKey(timezone: string, at = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone || "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const d = Number(parts.find((p) => p.type === "day")?.value);
  const local = new Date(Date.UTC(y, m - 1, d));
  // ISO week: Thursday-based year
  const dayNum = local.getUTCDay() || 7;
  local.setUTCDate(local.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(local.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((local.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${local.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}
