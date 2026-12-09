import { addDays } from "date-fns";
import { localDateKey } from "@/lib/check-in";
import { localDateTimeToUtc } from "@/lib/timezone";

export type GrowthReminderSlot = {
  id: string;
  fireAt: string;
  title: string;
  body: string;
  url: string;
  kind:
    | "morning_focus"
    | "midday_log"
    | "evening_grow"
    | "daily_checkin"
    | "streak_risk"
    | "streak_kickstart";
};

/** Habit / growth nudges for the next few local days (on-device). */
export function buildGrowthReminderSlots(input: {
  timezone: string;
  trainerName?: string | null;
  preferredName?: string | null;
  checkedToday?: boolean;
  streakActive?: boolean;
  streak?: number;
  consecutive?: number;
  horizonDays?: number;
  now?: Date;
}): GrowthReminderSlot[] {
  const now = input.now ?? new Date();
  const horizon = Math.min(3, Math.max(1, input.horizonDays ?? 2));
  const coach = input.trainerName?.trim() || "Buddy";
  const name = input.preferredName?.trim() || "athlete";
  const slots: GrowthReminderSlot[] = [];

  for (let offset = 0; offset < horizon; offset++) {
    const at = addDays(now, offset);
    const dateKey = localDateKey(input.timezone, at);
    const isToday = offset === 0;

    const push = (
      kind: GrowthReminderSlot["kind"],
      hour: number,
      minute: number,
      title: string,
      body: string,
      url = "/",
    ) => {
      const fireAt = localDateTimeToUtc(
        dateKey,
        `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
        input.timezone,
      );
      if (fireAt.getTime() <= now.getTime() - 60_000) return;
      slots.push({
        id: `growth-${kind}-${dateKey}`,
        fireAt: fireAt.toISOString(),
        title,
        body,
        url,
        kind,
      });
    };

    // Morning focus — train + eat intent
    push(
      "morning_focus",
      7,
      0,
      `${coach}: start strong`,
      `${name}, check today’s schedule and meals. Small wins stack.`,
      "/?tab=schedule",
    );

    // Midday — log / stay on plan
    push(
      "midday_log",
      12,
      15,
      `${coach}: midday check`,
      `Hit lunch from your plan, then log any morning work. Consistency beats intensity.`,
      "/?tab=log",
    );

    // Evening grow — only if not checked in (today) or always for future days
    if (!isToday || !input.checkedToday) {
      push(
        "evening_grow",
        18,
        0,
        `${coach}: daily check-in`,
        input.streakActive
          ? `${name}, protect the ${input.streak ?? 0}-day streak — check in before the day ends.`
          : `${name}, open Gym Planner and check in. Stack days to grow.`,
      );
    }

    if ((!isToday || !input.checkedToday) && (input.streakActive || offset > 0)) {
      push(
        "streak_risk",
        20,
        30,
        `${coach}: streak at risk`,
        `${name}, miss today and the streak dies. One tap keeps it alive.`,
      );
    }
  }

  return slots;
}
