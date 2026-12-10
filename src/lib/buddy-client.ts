"use client";

import {
  resolveNudgeWhen,
  type BuddyAction,
} from "@/lib/buddy-actions";
import type { CheckInSnapshot } from "@/lib/check-in";
import { streakStatusLabel } from "@/lib/check-in";
import { dailyMotivation, type MotivationContext } from "@/lib/motivation";

const MOTIVATION_KEY = "gym-planner-buddy-motivation";
const NUDGES_KEY = "gym-planner-buddy-nudges";

export type StoredMotivation = { title: string; body: string; setAt: string };
export type StoredNudge = {
  id: string;
  fireAt: string;
  title: string;
  body: string;
};

export function readBuddyMotivation(): StoredMotivation | null {
  try {
    const raw = localStorage.getItem(MOTIVATION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredMotivation;
  } catch {
    return null;
  }
}

export function writeBuddyMotivation(title: string, body: string) {
  const payload: StoredMotivation = {
    title,
    body,
    setAt: new Date().toISOString(),
  };
  localStorage.setItem(MOTIVATION_KEY, JSON.stringify(payload));
  return payload;
}

export function readBuddyNudges(): StoredNudge[] {
  try {
    const raw = localStorage.getItem(NUDGES_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as StoredNudge[];
  } catch {
    return [];
  }
}

function writeBuddyNudges(nudges: StoredNudge[]) {
  localStorage.setItem(NUDGES_KEY, JSON.stringify(nudges));
}

export function trainerOpener(input: {
  motivation: MotivationContext;
  displayName?: string;
  nextSessionLabel?: string | null;
  planName?: string | null;
  coachingStyle?: string;
  accountability?: string;
  checkInStatus?: CheckInSnapshot;
}): string {
  const tip = dailyMotivation(input.motivation);
  const name = input.displayName?.trim() || "athlete";
  const styleNote =
    input.coachingStyle === "tough"
      ? "I'll keep it direct."
      : input.coachingStyle === "supportive"
        ? "I've got your back."
        : "Clear plan, fair push.";

  const bits = [`Hey ${name}. ${styleNote}`, tip.body];

  if (input.checkInStatus && !input.checkInStatus.checkedToday) {
    bits.push(
      input.checkInStatus.streakActive
        ? `Check-in still open — ${streakStatusLabel(input.checkInStatus)}.`
        : `Check-in: ${streakStatusLabel(input.checkInStatus)}.`,
    );
  }

  if (input.nextSessionLabel) {
    bits.push(`Next up: ${input.nextSessionLabel}.`);
  } else if (input.planName) {
    bits.push(`Program: ${input.planName}.`);
  }

  bits.push("What do you need?");
  return bits.join("\n\n");
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "denied") return false;
  if (Notification.permission !== "granted") {
    const result = await Notification.requestPermission();
    if (result !== "granted") return false;
  }
  await enableOnDeviceReminders();
  // Best-effort Web Push registration when signed in + VAPID configured.
  try {
    const { getPublicEnv } = await import("@/lib/env.public");
    if (getPublicEnv().NEXT_PUBLIC_VAPID_PUBLIC_KEY) {
      const { subscribeWebPush } = await import("@/lib/web-push-client");
      await subscribeWebPush();
    }
  } catch {
    /* local reminders still work without server push */
  }
  return true;
}

/** Schedule session + meal + growth reminders in the service worker. */
export async function enableOnDeviceReminders(): Promise<void> {
  try {
    const { ensureWeeklyDiet, loadGuestStore } = await import(
      "@/lib/guest/repository"
    );
    await ensureWeeklyDiet(false);
    const store = await loadGuestStore();
    const { buildMealReminderSlots } = await import("@/lib/diet-reminders");
    const { buildGrowthReminderSlots } = await import("@/lib/growth-reminders");
    const { buildCheckInSnapshot } = await import("@/lib/check-in");
    const { resolveTrainerName } = await import("@/lib/buddy-intro");

    const reg = await getSw();
    if (!reg) {
      await navigator.serviceWorker.register("/sw.js");
    }
    const ready = await navigator.serviceWorker.ready;
    const trainerName = resolveTrainerName(store.buddyProfile);
    const preferredName =
      store.buddyProfile?.preferred_name?.trim() || store.profile.display_name;
    const snap = buildCheckInSnapshot(store.checkIn, store.profile.timezone);

    const { buildCoachSlots } = await import("@/lib/coach-notifications");
    const { coachNotifyInputFromStore, reminderPrefsFromStore } = await import(
      "@/lib/coach-state"
    );
    const prefs = reminderPrefsFromStore(store);

    // Legacy generic session timers are replaced by personal coach slots.
    ready.active?.postMessage({ type: "SCHEDULE_LOCAL", sessions: [] });

    ready.active?.postMessage({
      type: "SCHEDULE_COACH",
      slots: buildCoachSlots({ ...coachNotifyInputFromStore(store), horizonDays: 3 }),
    });

    ready.active?.postMessage({
      type: "SCHEDULE_MEALS",
      meals: prefs.nutrition
        ? buildMealReminderSlots({
            dietPlan: store.dietPlan,
            timezone: store.profile.timezone,
            trainerName,
            horizonDays: 3,
          })
        : [],
    });

    const growth = prefs.check_in
      ? buildGrowthReminderSlots({
          timezone: store.profile.timezone,
          trainerName,
          preferredName,
          checkedToday: snap.checkedToday,
          streakActive: snap.streakActive,
          streak: snap.streak,
          consecutive: snap.consecutive,
          horizonDays: 2,
        }).filter(
          // The morning briefing + nutrition nudges already cover these.
          (n) =>
            !(n.kind === "morning_focus" && prefs.workout) &&
            !(n.kind === "midday_log" && prefs.nutrition),
        )
      : [];
    ready.active?.postMessage({ type: "SCHEDULE_GROWTH", nudges: growth });

    await syncBuddyNudgesToServiceWorker();
  } catch {
    /* SW optional in some browsers */
  }
}

async function getSw(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export async function applyBuddyActions(
  actions: BuddyAction[],
  opts?: {
    nextSessionAt?: string | null;
    travelMinutes?: number | null;
    trainerName?: string | null;
  },
): Promise<{ notes: string[]; needsRefresh: boolean; quickReady?: boolean }> {
  if (actions.length === 0) return { notes: [], needsRefresh: false };
  const notes: string[] = [];
  let needsRefresh = false;
  let quickReady = false;
  const allowed = await ensureNotificationPermission();
  const reg = await getSw();
  const nudges = readBuddyNudges().filter((n) => new Date(n.fireAt) > new Date());

  for (const action of actions) {
    if (action.type === "set_diet_plan") {
      const { saveGuestDietPlan } = await import("@/lib/guest/repository");
      await saveGuestDietPlan({
        title: action.title,
        goalNote: action.goal_note,
        days: action.days ?? [],
        shoppingNotes: action.shopping_notes,
      });
      // weekKey assigned inside saveGuestDietPlan
      notes.push("Saved your diet plan.");
      needsRefresh = true;
      continue;
    }

    if (action.type === "regenerate_diet") {
      if (action.preferences) {
        const { setDietPreferences } = await import("@/lib/guest/repository");
        const allowed = ["vegetarian", "no_pork", "no_dairy", "budget"] as const;
        await setDietPreferences(
          action.preferences.filter((p): p is (typeof allowed)[number] =>
            (allowed as readonly string[]).includes(p),
          ),
        );
      }
      const { requestDietPlan } = await import("@/lib/nutrition/client");
      const next = await requestDietPlan({ request: action.request, fresh: true });
      notes.push(next ? "Planned a fresh week of meals." : "Couldn't plan new meals right now — try again shortly.");
      needsRefresh = Boolean(next);
      continue;
    }

    if (action.type === "update_training") {
      const { updateTrainingPurpose } = await import("@/lib/guest/repository");
      const { INJURY_AREAS, FOCUS_AREAS } = await import("@/lib/training/types");
      await updateTrainingPurpose({
        goal: action.goal,
        days_per_week: action.days_per_week,
        experience_level: action.experience_level,
        training_location:
          action.training_location ??
          (action.equipment_access
            ? action.equipment_access === "full_gym" || action.equipment_access === "basic_gym"
              ? "gym"
              : "home"
            : undefined),
        session_length_minutes: action.session_length_minutes
          ? Math.min(120, Math.max(20, Math.round(action.session_length_minutes)))
          : undefined,
        training_days: action.training_days
          ?.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
          .slice(0, 6),
        equipment_access: action.equipment_access,
        injury_areas: action.injury_areas?.filter((a): a is (typeof INJURY_AREAS)[number] =>
          (INJURY_AREAS as readonly string[]).includes(a),
        ),
        focus_areas: action.focus_areas
          ?.filter((a): a is (typeof FOCUS_AREAS)[number] =>
            (FOCUS_AREAS as readonly string[]).includes(a),
          )
          .slice(0, 2),
        preferred_split: action.preferred_split,
      });
      const { requestTrainingPlan } = await import("@/lib/training/client");
      await requestTrainingPlan();
      notes.push("Updated your training setup — program & schedule re-planned.");
      needsRefresh = true;
      continue;
    }

    if (action.type === "regenerate_program") {
      const { requestTrainingPlan } = await import("@/lib/training/client");
      const next = await requestTrainingPlan({ request: action.request, fresh: true });
      notes.push(
        next ? "Built you a fresh program — check Schedule." : "Couldn't re-plan right now — try again shortly.",
      );
      needsRefresh = Boolean(next);
      continue;
    }

    if (action.type === "swap_exercise") {
      const { swapPlanExercise } = await import("@/lib/guest/repository");
      const res = await swapPlanExercise(action.from, action.to);
      notes.push(
        res.to
          ? `Swapped ${res.from} → ${res.to}.`
          : `Couldn't find a safe swap for ${action.from}.`,
      );
      needsRefresh = Boolean(res.to);
      continue;
    }

    if (action.type === "quick_session") {
      const [{ requestQuickSession, quickDefaults }, { loadGuestStore }, { normalizeQuickFocus }] = await Promise.all([
        import("@/lib/training/client"),
        import("@/lib/guest/repository"),
        import("@/lib/training/quick-session"),
      ]);
      const store = await loadGuestStore();
      const { findPlace } = await import("@/lib/training/places");
      const { withPlace, withPreset } = await import("@/lib/training/client");
      const { normalizeEquipmentTags } = await import("@/lib/equipment-tags");
      let base = quickDefaults(store);
      const place = findPlace(store, action.place ?? null);
      const tags = normalizeEquipmentTags(action.equipment_tags ?? []);
      if (place) base = withPlace(base, place);
      else if (tags.length) {
        base = {
          ...withPreset(base, action.equipment_access ?? "dumbbells"),
          equipment_access: action.equipment_access ?? null,
          equipment_tags: tags,
          place_name: action.place ?? null,
        };
      } else if (action.equipment_access) {
        base = { ...withPreset(base, action.equipment_access), place_name: action.place ?? null };
      }
      const { plan } = await requestQuickSession({
        ...base,
        focus: normalizeQuickFocus(action.focus ?? []),
        minutes: action.minutes ? Math.min(120, Math.max(15, Math.round(action.minutes))) : base.minutes,
        partner: Boolean(action.partner),
        note: action.note?.slice(0, 200),
      });
      notes.push(
        `${plan.label} session ready${plan.place_name ? ` for ${plan.place_name}` : ""} — ${plan.exercises.length} lifts, about ${plan.est_minutes} min. Opening Gym Mode.`,
      );
      needsRefresh = true;
      quickReady = true;
      continue;
    }

    if (action.type === "set_default_place") {
      const [{ loadGuestStore, setDefaultGym }, { findPlace }] = await Promise.all([
        import("@/lib/guest/repository"),
        import("@/lib/training/places"),
      ]);
      const place = findPlace(await loadGuestStore(), action.place);
      if (place) {
        await setDefaultGym(place.id);
        notes.push(`Your weekly program now plans for ${place.name}.`);
        needsRefresh = true;
      } else {
        notes.push(`Couldn't find a saved place called ${action.place} — add it in Gears.`);
      }
      continue;
    }

    if (action.type === "deload_week") {
      const { startDeloadWeek } = await import("@/lib/guest/repository");
      await startDeloadWeek(Math.min(10, Math.max(3, action.days ?? 7)));
      notes.push("Lighter week on — targets eased for recovery.");
      needsRefresh = true;
      continue;
    }

    if (action.type === "set_motivation") {
      writeBuddyMotivation(action.title, action.body);
      notes.push("Updated your home motivation.");
      continue;
    }

    if (action.type === "notify_now") {
      if (!allowed) {
        notes.push("Enable notifications to get live nudges.");
        continue;
      }
      if (reg?.showNotification) {
        await reg.showNotification(action.title, {
          body: action.body,
          tag: `buddy-now-${Date.now()}`,
          data: { url: "/?tab=buddy" },
        });
      } else {
        new Notification(action.title, { body: action.body });
      }
      notes.push("Sent a notification.");
      continue;
    }

    if (action.type === "schedule_nudge") {
      const when = resolveNudgeWhen(action.when);
      if (!when || when.getTime() <= Date.now()) {
        notes.push("Couldn't schedule that nudge time.");
        continue;
      }
      if (!allowed) {
        notes.push("Enable notifications so I can remind you later.");
        continue;
      }
      const id = `buddy-${when.getTime()}-${Math.random().toString(36).slice(2, 7)}`;
      nudges.push({
        id,
        fireAt: when.toISOString(),
        title: action.title,
        body: action.body,
      });
      notes.push(`Reminder set for ${when.toLocaleString()}.`);
      continue;
    }

    if (action.type === "session_reminder") {
      if (!opts?.nextSessionAt) {
        notes.push("No upcoming session to attach a reminder to — schedule one first.");
        continue;
      }
      if (!allowed) {
        notes.push("Enable notifications for session reminders.");
        continue;
      }
      const start = new Date(opts.nextSessionAt).getTime();
      const fire = new Date(start - action.minutes_before * 60 * 1000);
      if (fire.getTime() <= Date.now()) {
        notes.push("That reminder time already passed.");
        continue;
      }
      const id = `buddy-session-${start}-${action.minutes_before}`;
      nudges.push({
        id,
        fireAt: fire.toISOString(),
        title:
          action.title ??
          `${opts?.trainerName?.trim() || "Buddy"}: session in ${action.minutes_before} min`,
        body:
          action.body ??
          `Time to get ready — ${opts?.trainerName?.trim() || "your trainer"} set this check-in.`,
      });
      notes.push(`Session reminder set (${action.minutes_before} min before).`);
    }
  }

  writeBuddyNudges(nudges);
  await syncBuddyNudgesToServiceWorker(nudges);
  return { notes, needsRefresh, quickReady };
}

export async function syncBuddyNudgesToServiceWorker(nudges?: StoredNudge[]) {
  const list = nudges ?? readBuddyNudges();
  const reg = await getSw();
  reg?.active?.postMessage({
    type: "SCHEDULE_BUDDY_NUDGES",
    nudges: list,
  });
}

export const TRAINER_QUICK_PROMPTS = [
  {
    id: "now",
    label: "Train now",
    prompt:
      "I want to train right now, outside my schedule. Ask which muscles and how long if I haven't said, then plan it with quick_session.",
  },
  {
    id: "today",
    label: "Train me today",
    prompt:
      "Coach today's session from my program — the warm-up, then each lift with my target weight × reps and why. Keep it tight.",
  },
  {
    id: "review",
    label: "How am I doing?",
    prompt:
      "Review my last sessions and adherence. What's going well, what's stalling, and what should I change next? Short.",
  },
  {
    id: "swap",
    label: "Swap an exercise",
    prompt:
      "I want to swap an exercise in my program. Ask which one and why if I haven't said, then swap_exercise and confirm.",
  },
  {
    id: "diet",
    label: "Diet plan",
    prompt:
      "Plan my meals for this week with foods common in my country. Tell me my daily calories and protein, then rebuild the plan.",
  },
  {
    id: "purpose",
    label: "Change goal",
    prompt:
      "I want to change my training purpose. Ask what I want (fat loss / muscle / strength / general), then update_training and briefly confirm the new plan focus.",
  },
  {
    id: "schedule",
    label: "Tweak schedule",
    prompt:
      "Suggest one realistic schedule tweak from my energy window. Keep it short.",
  },
  {
    id: "push",
    label: "Push me",
    prompt:
      "Short motivation for my goal and streak. Set a home line and nudge later if I still need to check in or train.",
  },
  {
    id: "remind",
    label: "Remind me",
    prompt:
      "Set a check-in nudge if needed and a session reminder 45 min before my next workout. Confirm times briefly.",
  },
] as const;