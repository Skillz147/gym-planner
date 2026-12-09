import {
  consecutiveDays,
  STREAK_KICKSTART_DAYS,
} from "@/lib/check-in";
import type {
  CheckInRewardId,
  GuestCheckIn,
  GuestCheckInState,
  GuestTrophy,
} from "@/lib/guest/types";

export type TrophyRarity = "rare" | "epic" | "legendary";

export type TrophyIconId =
  | "flame"
  | "medal"
  | "trophy"
  | "shield"
  | "crown"
  | "star"
  | "award";

export type TrophyDef = {
  id: CheckInRewardId;
  title: string;
  body: string;
  /** Prestige points — awarded once on earn. Kept intentionally tight. */
  prestige: number;
  rarity: TrophyRarity;
  icon: TrophyIconId;
  /** Human rule shown in the catalog (locked state). */
  requirement: string;
  streakAt?: number;
  workoutsAt?: number;
  perfectWeeksAt?: number;
};

/**
 * Hard-earned trophies only. No participation medals.
 * Streak trophies require an *active* streak (kickstart already met).
 */
export const TROPHY_CATALOG: TrophyDef[] = [
  {
    id: "streak_7",
    title: "Week of Fire",
    body: "Seven straight days. Most people quit by day three.",
    prestige: 40,
    rarity: "rare",
    icon: "flame",
    requirement: "7-day active streak",
    streakAt: 7,
  },
  {
    id: "streak_14",
    title: "Fortnight Forge",
    body: "Fourteen days without a break. Habit, not hype.",
    prestige: 90,
    rarity: "rare",
    icon: "medal",
    requirement: "14-day active streak",
    streakAt: 14,
  },
  {
    id: "streak_30",
    title: "Iron Month",
    body: "Thirty consecutive days. Your calendar is evidence.",
    prestige: 220,
    rarity: "epic",
    icon: "shield",
    requirement: "30-day active streak",
    streakAt: 30,
  },
  {
    id: "streak_60",
    title: "Unbroken",
    body: "Sixty days. Discipline outlasted motivation.",
    prestige: 450,
    rarity: "epic",
    icon: "award",
    requirement: "60-day active streak",
    streakAt: 60,
  },
  {
    id: "streak_100",
    title: "Century",
    body: "One hundred days. This is identity.",
    prestige: 1000,
    rarity: "legendary",
    icon: "crown",
    requirement: "100-day active streak",
    streakAt: 100,
  },
  {
    id: "perfect_weeks_4",
    title: "Month on Target",
    body: "Hit your weekly check-in goal across four different weeks.",
    prestige: 180,
    rarity: "epic",
    icon: "star",
    requirement: "4 perfect check-in weeks",
    perfectWeeksAt: 4,
  },
  {
    id: "workouts_12",
    title: "Dozen Sessions",
    body: "Twelve finished workouts in the log — volume that sticks.",
    prestige: 100,
    rarity: "rare",
    icon: "medal",
    requirement: "12 completed workouts",
    workoutsAt: 12,
  },
  {
    id: "workouts_36",
    title: "Training Block",
    body: "Thirty-six logged sessions. You built a block.",
    prestige: 280,
    rarity: "epic",
    icon: "trophy",
    requirement: "36 completed workouts",
    workoutsAt: 36,
  },
  {
    id: "iron_will",
    title: "Iron Will",
    body: "A 30-day streak and 24 logged sessions. Rare company.",
    prestige: 500,
    rarity: "legendary",
    icon: "crown",
    requirement: "30-day streak + 24 workouts",
  },
];

/** Legacy easy IDs — ignored for new earns, hidden from catalog. */
export const LEGACY_CHEAP_REWARD_IDS = new Set<string>([
  "first_checkin",
  "streak_3",
  "week_perfect",
  "comeback",
]);

export function trophyById(id: CheckInRewardId): TrophyDef | undefined {
  return TROPHY_CATALOG.find((t) => t.id === id);
}

export function rarityLabel(rarity: TrophyRarity): string {
  return rarity === "legendary" ? "Legendary" : rarity === "epic" ? "Epic" : "Rare";
}

/**
 * Ensure trophies[] exists, migrate hard IDs from legacy lists,
 * drop cheap participation medals, and recalculate prestige.
 */
export function normalizeCheckInState(
  state: GuestCheckInState,
): GuestCheckInState {
  const trophies: GuestTrophy[] = [...(state.trophies ?? [])];
  const owned = new Set(trophies.map((t) => t.id));

  for (const id of [
    ...(state.claimedRewardIds ?? []),
    ...(state.unlockedRewardIds ?? []),
  ]) {
    if (LEGACY_CHEAP_REWARD_IDS.has(id)) continue;
    const def = trophyById(id);
    if (!def || owned.has(id)) continue;
    trophies.push({
      id,
      earnedAt: new Date().toISOString(),
      prestige: def.prestige,
    });
    owned.add(id);
  }

  // Drop legacy cheap rows that may have been stored as trophies
  const hard = trophies.filter((t) => !LEGACY_CHEAP_REWARD_IDS.has(t.id) && trophyById(t.id));
  const hardIds = hard.map((t) => t.id);
  const points = hard.reduce((sum, t) => sum + t.prestige, 0);

  return {
    ...state,
    trophies: hard,
    points,
    unlockedRewardIds: hardIds,
    claimedRewardIds: hardIds,
    streakGoal: Math.max(state.streakGoal || 14, 14),
  };
}

/** Count calendar weeks (Mon-start ISO-ish via local dates) that met weeklyGoal. */
export function countPerfectWeeks(
  entries: GuestCheckIn[],
  weeklyGoal: number,
): number {
  if (!entries.length) return 0;
  const byWeek = new Map<string, Set<string>>();
  for (const e of entries) {
    const weekKey = weekKeyForDate(e.dateLocal);
    const set = byWeek.get(weekKey) ?? new Set();
    set.add(e.dateLocal);
    byWeek.set(weekKey, set);
  }
  let n = 0;
  for (const days of byWeek.values()) {
    if (days.size >= weeklyGoal) n += 1;
  }
  return n;
}

function weekKeyForDate(dateLocal: string): string {
  const d = parseISOLocal(dateLocal);
  // Monday-based week key
  const day = d.getUTCDay();
  const diff = (day + 6) % 7;
  d.setUTCDate(d.getUTCDate() - diff);
  return d.toISOString().slice(0, 10);
}

function parseISOLocal(dateLocal: string): Date {
  const [y, m, d] = dateLocal.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!));
}

export function detectNewTrophies(input: {
  state: GuestCheckInState;
  todayKey: string;
  workoutsCompleted: number;
}): CheckInRewardId[] {
  const owned = new Set(input.state.trophies.map((t) => t.id));
  // Also respect legacy unlocked lists during migration
  for (const id of input.state.unlockedRewardIds) owned.add(id);
  for (const id of input.state.claimedRewardIds) owned.add(id);

  const next: CheckInRewardId[] = [];
  const consecutive = consecutiveDays(input.state.entries, input.todayKey);
  const streak =
    consecutive >= STREAK_KICKSTART_DAYS ? consecutive : 0;
  const perfectWeeks = countPerfectWeeks(
    input.state.entries,
    input.state.weeklyGoal,
  );
  const workouts = input.workoutsCompleted;

  function earn(id: CheckInRewardId) {
    if (LEGACY_CHEAP_REWARD_IDS.has(id)) return;
    if (owned.has(id)) return;
    owned.add(id);
    next.push(id);
  }

  for (const t of TROPHY_CATALOG) {
    if (t.streakAt && streak >= t.streakAt) earn(t.id);
    if (t.workoutsAt && workouts >= t.workoutsAt) earn(t.id);
    if (t.perfectWeeksAt && perfectWeeks >= t.perfectWeeksAt) earn(t.id);
  }

  if (streak >= 30 && workouts >= 24) earn("iron_will");

  return next;
}

export function applyTrophyEarns(
  state: GuestCheckInState,
  newIds: CheckInRewardId[],
  at = new Date().toISOString(),
): GuestTrophy[] {
  const earned: GuestTrophy[] = [];
  for (const id of newIds) {
    const def = trophyById(id);
    if (!def) continue;
    if (state.trophies.some((t) => t.id === id)) continue;
    const row: GuestTrophy = { id, earnedAt: at, prestige: def.prestige };
    state.trophies.push(row);
    state.unlockedRewardIds = [...new Set([...state.unlockedRewardIds, id])];
    state.claimedRewardIds = [...new Set([...state.claimedRewardIds, id])];
    state.points += def.prestige;
    earned.push(row);
  }
  return earned;
}

export function shareTrophyText(input: {
  id?: CheckInRewardId;
  title: string;
  body: string;
  rarity: TrophyRarity;
  athleteName?: string;
  pageUrl?: string;
}): string {
  const who = input.athleteName?.trim() || "I";
  const link = input.pageUrl ? `\n\n${input.pageUrl}` : "";
  return `${who} earned the ${rarityLabel(input.rarity)} trophy “${input.title}” on Gym Planner.\n${input.body}\n\nEarn yours by showing up — streaks die if you miss a day.${link}`;
}

export async function shareTrophy(input: {
  id?: CheckInRewardId;
  title: string;
  body: string;
  rarity: TrophyRarity;
  athleteName?: string;
  pageUrl?: string;
}): Promise<"shared" | "copied" | "failed"> {
  const text = shareTrophyText(input);
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({
        title: `${input.title} · Gym Planner`,
        text,
        url: input.pageUrl,
      });
      return "shared";
    }
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return "copied";
    }
  } catch {
    /* user cancelled share */
  }
  return "failed";
}

/** Draw a simple shareable trophy card to a PNG blob (no extra deps). */
export async function renderTrophyPng(input: {
  title: string;
  body: string;
  rarity: TrophyRarity;
  prestige: number;
  athleteName?: string;
}): Promise<Blob | null> {
  if (typeof document === "undefined") return null;
  const w = 1080;
  const h = 1080;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const rarityColor =
    input.rarity === "legendary"
      ? "#eab308"
      : input.rarity === "epic"
        ? "#a855f7"
        : "#84cc16";

  ctx.fillStyle = "#0b0f14";
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#141a22");
  grad.addColorStop(1, "#0b0f14");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Hex badge
  const cx = w / 2;
  const cy = 380;
  const r = 160;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = "#1e293b";
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = rarityColor;
  ctx.stroke();

  ctx.fillStyle = rarityColor;
  ctx.font = "bold 36px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(rarityLabel(input.rarity).toUpperCase(), cx, cy + 12);

  ctx.fillStyle = "#f1f5f9";
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.fillText(input.title, cx, 620);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "36px system-ui, sans-serif";
  wrapText(ctx, input.body, cx, 700, 820, 48);

  ctx.fillStyle = rarityColor;
  ctx.font = "bold 32px system-ui, sans-serif";
  ctx.fillText(`+${input.prestige} prestige`, cx, 900);

  ctx.fillStyle = "#64748b";
  ctx.font = "28px system-ui, sans-serif";
  ctx.fillText(
    `${input.athleteName?.trim() || "Athlete"} · Gym Planner`,
    cx,
    980,
  );

  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/png");
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
) {
  const words = text.split(" ");
  let line = "";
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

