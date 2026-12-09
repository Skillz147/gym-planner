import {
  STREAK_KICKSTART_DAYS,
  buildCheckInSnapshot,
  streakStatusLabel,
  type CheckInSnapshot,
} from "@/lib/check-in";
import { LEGACY_CHEAP_REWARD_IDS, TROPHY_CATALOG, normalizeCheckInState } from "@/lib/trophies";
import type { GuestCheckInState } from "@/lib/guest/types";

/** Compact check-in/streak/rewards block for Buddy system CONTEXT. */
export function formatCheckInContextForBuddy(
  state: GuestCheckInState,
  timezone: string,
  at: Date = new Date(),
): string {
  const normalized = normalizeCheckInState(state);
  const snap = buildCheckInSnapshot(normalized, timezone, at);
  return JSON.stringify(checkInContextPayload(snap, normalized), null, 2);
}

export function checkInContextPayload(
  snap: CheckInSnapshot,
  state: GuestCheckInState,
) {
  return {
    rules: {
      kickstart_days: STREAK_KICKSTART_DAYS,
      miss_resets_streak: true,
      trophies_are_hard: true,
      note: "Streak activates after 3 consecutive daily check-ins. Miss one calendar day and the streak dies. Trophies are rare — no participation medals. Prestige only from hard trophies (7+ day streaks, multi-week goals, logged workouts).",
    },
    today: snap.todayKey,
    checked_today: snap.checkedToday,
    consecutive_days: snap.consecutive,
    streak_active: snap.streakActive,
    active_streak: snap.streak,
    days_to_kickstart: snap.daysToKickstart,
    streak_status: streakStatusLabel(snap),
    best_streak: snap.bestStreak,
    week: {
      done: snap.weekDone,
      goal: snap.weeklyGoal,
      missed_last_7: snap.missedLast7,
      days: snap.weekDays.map((d) => ({
        date: d.dateLocal,
        label: d.label,
        status: d.status,
      })),
    },
    goals: {
      weekly_goal: snap.weeklyGoal,
      streak_goal: snap.streakGoal,
    },
    trophies: {
      prestige: snap.points,
      earned_count: snap.trophyCount,
      earned_ids: state.trophies.map((t) => t.id),
      next_targets: TROPHY_CATALOG.filter(
        (t) => !state.trophies.some((e) => e.id === t.id),
      )
        .slice(0, 3)
        .map((t) => ({ id: t.id, title: t.title, requirement: t.requirement })),
    },
    coaching_hooks: coachingHooks(snap),
  };
}

function coachingHooks(snap: CheckInSnapshot): string[] {
  const hooks: string[] = [];
  if (!snap.checkedToday) {
    hooks.push("Urge a daily check-in today — it protects / builds their streak.");
  }
  if (!snap.streakActive && snap.consecutive > 0) {
    hooks.push(
      `${snap.daysToKickstart} more consecutive day(s) to ignite their streak.`,
    );
  }
  if (snap.streakActive) {
    hooks.push(
      `Protect the ${snap.streak}-day streak — miss today and it resets after the day closes.`,
    );
  }
  if (snap.missedLast7 >= 3) {
    hooks.push("Several misses this week — offer a soft comeback plan, not shame.");
  }
  if (snap.trophyCount === 0) {
    hooks.push(
      "No trophies yet — first hard earn is a 7-day active streak (Week of Fire).",
    );
  }
  if (snap.weekDone < snap.weeklyGoal && !snap.checkedToday) {
    hooks.push(
      `Week goal ${snap.weekDone}/${snap.weeklyGoal} — today's check-in moves the needle.`,
    );
  }
  return hooks;
}

/** Build GuestCheckInState-shaped object from DB rows for server-side Buddy. */
export function checkInStateFromDb(input: {
  entries: { id: string; date_local: string; checked_at: string; note?: string | null }[];
  weekly_goal?: number | null;
  streak_goal?: number | null;
  points?: number | null;
  unlocked_reward_ids?: string[] | null;
  claimed_reward_ids?: string[] | null;
}): GuestCheckInState {
  const hardIds = [
    ...new Set([
      ...(input.unlocked_reward_ids ?? []),
      ...(input.claimed_reward_ids ?? []),
    ]),
  ].filter((id) => !LEGACY_CHEAP_REWARD_IDS.has(id)) as GuestCheckInState["unlockedRewardIds"];

  return normalizeCheckInState({
    entries: input.entries.map((e) => ({
      id: e.id,
      dateLocal: e.date_local,
      checkedAt: e.checked_at,
      note: e.note ?? undefined,
    })),
    weeklyGoal: input.weekly_goal ?? 7,
    streakGoal: input.streak_goal ?? 14,
    points: input.points ?? 0,
    trophies: hardIds.map((id) => ({
      id,
      earnedAt: new Date().toISOString(),
      prestige: 0,
    })),
    unlockedRewardIds: hardIds,
    claimedRewardIds: hardIds,
  });
}
