import {
  activeStreak,
  consecutiveDays,
  isStreakActive,
  localDateKey,
  longestActiveStreak,
} from "@/lib/check-in";
import { LEGACY_CHEAP_REWARD_IDS, normalizeCheckInState } from "@/lib/trophies";
import type {
  CheckInRewardId,
  GuestCheckIn,
  GuestCheckInState,
  GuestStore,
  GuestTrophy,
} from "@/lib/guest/types";
import { createClient } from "@/lib/supabase/client";

type ProgressRow = {
  weekly_goal: number;
  streak_goal: number;
  points: number;
  unlocked_reward_ids: string[] | null;
  claimed_reward_ids: string[] | null;
  consecutive_days: number;
  best_streak: number;
  streak_active: boolean;
  last_check_in_date: string | null;
  last_checked_at: string | null;
};

type CheckInRow = {
  id: string;
  date_local: string;
  checked_at: string;
  note: string | null;
};

function asRewardIds(ids: string[] | null | undefined): CheckInRewardId[] {
  return (ids ?? []).filter((id) => !LEGACY_CHEAP_REWARD_IDS.has(id)) as CheckInRewardId[];
}

function trophiesFromIds(
  ids: CheckInRewardId[],
  pointsHint: number,
): GuestTrophy[] {
  const at = new Date().toISOString();
  // Prestige redistributed evenly only as placeholder; normalize overwrites from catalog.
  const each = ids.length ? Math.floor(pointsHint / ids.length) : 0;
  return ids.map((id) => ({ id, earnedAt: at, prestige: each }));
}

export function progressPayload(
  state: GuestCheckInState,
  timezone: string,
): Omit<ProgressRow, never> & {
  last_check_in_date: string | null;
  last_checked_at: string | null;
} {
  const normalized = normalizeCheckInState(state);
  const todayKey = localDateKey(timezone);
  const consecutive = consecutiveDays(normalized.entries, todayKey);
  const latest = [...normalized.entries].sort((a, b) =>
    b.dateLocal.localeCompare(a.dateLocal),
  )[0];

  return {
    weekly_goal: normalized.weeklyGoal,
    streak_goal: normalized.streakGoal,
    points: normalized.points,
    unlocked_reward_ids: normalized.unlockedRewardIds,
    claimed_reward_ids: normalized.claimedRewardIds,
    consecutive_days: consecutive,
    best_streak: Math.max(
      longestActiveStreak(normalized.entries),
      activeStreak(normalized.entries, todayKey),
    ),
    streak_active: isStreakActive(normalized.entries, todayKey),
    last_check_in_date: latest?.dateLocal ?? null,
    last_checked_at: latest?.checkedAt ?? null,
  };
}

/** Push local check-in state to Supabase (signed-in users). */
export async function pushCheckInState(
  store: GuestStore,
  userId: string,
): Promise<void> {
  const supabase = createClient();
  if (!supabase) return;

  const progress = progressPayload(store.checkIn, store.profile.timezone);
  const { error: progressError } = await supabase.from("check_in_progress").upsert(
    {
      user_id: userId,
      ...progress,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (progressError) {
    console.error("[check-in] progress upsert failed", progressError.message);
  }

  if (!store.checkIn.entries.length) return;

  const rows = store.checkIn.entries.map((e) => ({
    user_id: userId,
    date_local: e.dateLocal,
    checked_at: e.checkedAt,
    note: e.note ?? null,
  }));

  const { error: entriesError } = await supabase
    .from("daily_check_ins")
    .upsert(rows, { onConflict: "user_id,date_local" });
  if (entriesError) {
    console.error("[check-in] entries upsert failed", entriesError.message);
  }
}

/** Pull remote check-in state; returns null if nothing remote yet. */
export async function pullCheckInState(
  userId: string,
): Promise<GuestCheckInState | null> {
  const supabase = createClient();
  if (!supabase) return null;

  const [{ data: progress }, { data: entries }] = await Promise.all([
    supabase.from("check_in_progress").select("*").eq("user_id", userId).maybeSingle(),
    supabase
      .from("daily_check_ins")
      .select("id, date_local, checked_at, note")
      .eq("user_id", userId)
      .order("date_local", { ascending: false })
      .limit(180),
  ]);

  if (!progress && (!entries || entries.length === 0)) return null;

  const p = progress as ProgressRow | null;
  const remoteEntries: GuestCheckIn[] = ((entries as CheckInRow[] | null) ?? []).map(
    (row) => ({
      id: row.id,
      dateLocal: row.date_local,
      checkedAt: row.checked_at,
      note: row.note ?? undefined,
    }),
  );

  const unlocked = asRewardIds(p?.unlocked_reward_ids);
  const claimed = asRewardIds(p?.claimed_reward_ids);
  const hardIds = [...new Set([...unlocked, ...claimed])];

  return normalizeCheckInState({
    entries: remoteEntries,
    weeklyGoal: p?.weekly_goal ?? 7,
    streakGoal: p?.streak_goal ?? 14,
    points: p?.points ?? 0,
    trophies: trophiesFromIds(hardIds, p?.points ?? 0),
    unlockedRewardIds: hardIds,
    claimedRewardIds: hardIds,
  });
}

/**
 * Merge remote + local by date (prefer earlier checkedAt / keep both fields).
 * Remote progress fields win when remote exists.
 */
export function mergeCheckInState(
  local: GuestCheckInState,
  remote: GuestCheckInState,
): GuestCheckInState {
  const byDate = new Map<string, GuestCheckIn>();
  for (const e of local.entries) byDate.set(e.dateLocal, e);
  for (const e of remote.entries) {
    const existing = byDate.get(e.dateLocal);
    if (!existing || e.checkedAt < existing.checkedAt) {
      byDate.set(e.dateLocal, e);
    }
  }
  const entries = [...byDate.values()].sort((a, b) =>
    b.dateLocal.localeCompare(a.dateLocal),
  );

  const localN = normalizeCheckInState(local);
  const remoteN = normalizeCheckInState(remote);
  const byTrophy = new Map<string, GuestTrophy>();
  for (const t of localN.trophies) byTrophy.set(t.id, t);
  for (const t of remoteN.trophies) {
    const existing = byTrophy.get(t.id);
    if (!existing || t.earnedAt < existing.earnedAt) byTrophy.set(t.id, t);
  }
  const trophies = [...byTrophy.values()];
  const hardIds = trophies.map((t) => t.id);

  return normalizeCheckInState({
    entries,
    weeklyGoal: remoteN.weeklyGoal || localN.weeklyGoal,
    streakGoal: Math.max(remoteN.streakGoal, localN.streakGoal, 14),
    points: trophies.reduce((s, t) => s + t.prestige, 0),
    trophies,
    unlockedRewardIds: hardIds,
    claimedRewardIds: hardIds,
  });
}

/** Upsert a single day's check-in immediately. */
export async function pushSingleCheckIn(
  userId: string,
  entry: GuestCheckIn,
): Promise<void> {
  const supabase = createClient();
  if (!supabase) return;
  const { error } = await supabase.from("daily_check_ins").upsert(
    {
      user_id: userId,
      date_local: entry.dateLocal,
      checked_at: entry.checkedAt,
      note: entry.note ?? null,
    },
    { onConflict: "user_id,date_local" },
  );
  if (error) console.error("[check-in] single upsert failed", error.message);
}
