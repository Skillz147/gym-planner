/** Compact training snapshot for the trainer chat (CONTEXT.training). */
import type { GuestStore } from "@/lib/guest/types";
import { resolveActiveLogTarget } from "@/lib/session-workout";
import { EXERCISE_BY_ID } from "./library";
import { formatReps } from "./progression";
import { currentDeload, extraSessionAdjustment, formatLoad, targetsForDay } from "./store";
import { normalizeReminderPrefs } from "@/lib/coach-notifications";
import { placeTags } from "./places";

const DAY = 86_400_000;

function exName(store: GuestStore, id: string): string {
  return EXERCISE_BY_ID.get(id)?.name ?? store.exercises.find((e) => e.id === id)?.name ?? id;
}

export function trainingContextForBuddy(store: GuestStore, now = new Date()) {
  const plan = store.plan;
  const units = store.profile.units;
  const active = resolveActiveLogTarget(store);
  const targets = active ? targetsForDay(store, active.planDay, now, active.session) : null;
  const eased = active ? extraSessionAdjustment(store, active.session, active.planDay) : null;
  const pendingQuick =
    store.quickSession && now.getTime() - new Date(store.quickSession.created_at).getTime() < 16 * 3_600_000
      ? store.quickSession
      : null;
  const deload = currentDeload(store, now);

  const since = now.getTime() - 14 * DAY;
  const pastSessions = store.sessions.filter(
    (s) => !s.is_rest_day && new Date(s.scheduled_at).getTime() >= since && new Date(s.scheduled_at) < now,
  );
  const completed = store.workouts.filter(
    (w) => w.completed_at && new Date(w.started_at).getTime() >= since,
  ).length;
  const missed = pastSessions.filter((s) => s.status === "planned" || s.status === "skipped").length;
  const lastWorkout = store.workouts.find((w) => w.completed_at);

  return {
    program: plan
      ? {
          name: plan.name,
          source: plan.source ?? "curated",
          split: plan.split ?? null,
          deload_every_weeks: plan.deload_every_weeks ?? 0,
          rationale: plan.rationale?.slice(0, 4) ?? [],
          days: plan.days.map((d) => ({
            label: d.label,
            focus: d.focus,
            est_minutes: d.est_minutes ?? null,
            exercises: [...d.exercises]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map(
                (e) =>
                  `${exName(store, e.exercise_id)} ${e.target_sets}×${formatReps(e.exercise_id, e.reps_min, e.reps_max)}, rest ${e.rest_seconds}s${e.rir != null ? `, RIR ${e.rir}` : ""}`,
              ),
          })),
        }
      : null,
    nextSession: active
      ? {
          title: active.title,
          when: active.session.scheduled_at,
          is_today: active.isToday,
          warmup: active.planDay.warmup ?? null,
          eased_after_extra: eased?.reason ?? null,
          targets: active.planDay.exercises.map((e) => {
            const t = targets?.get(e.exercise_id);
            return {
              exercise: exName(store, e.exercise_id),
              target: t
                ? `${t.sets}×${formatReps(e.exercise_id, t.reps, t.reps)}${t.weight != null ? ` @ ${formatLoad(t.weight, units)}` : ""}`
                : null,
              status: t?.status ?? null,
              why: t?.reason ?? null,
            };
          }),
        }
      : null,
    recentSessions: store.workouts.slice(0, 5).map((w) => {
      const byEx = new Map<string, string[]>();
      for (const s of w.sets) {
        const list = byEx.get(s.exercise_id) ?? [];
        list.push(
          `${s.weight_kg != null && s.weight_kg > 0 ? `${s.weight_kg}×` : ""}${s.reps ?? "?"}${s.rpe ? `@${s.rpe}` : ""}`,
        );
        byEx.set(s.exercise_id, list);
      }
      return {
        date: w.started_at.slice(0, 10),
        day: w.day_label ?? null,
        extra_session: w.extra ? true : undefined,
        sets: [...byEx.entries()].map(([id, sets]) => `${exName(store, id)}: ${sets.join(", ")}`),
        feedback: w.feedback?.headline ?? null,
      };
    }),
    pendingQuickSession: pendingQuick
      ? {
          label: pendingQuick.label,
          minutes: pendingQuick.est_minutes,
          partner: pendingQuick.partner,
          lifts: pendingQuick.exercises.map(
            (e) => `${exName(store, e.exercise_id)} ${e.sets}×${formatReps(e.exercise_id, e.reps_min, e.reps_max)}`,
          ),
          notes: pendingQuick.notes,
        }
      : null,
    latestFeedback: lastWorkout?.feedback
      ? {
          headline: lastWorkout.feedback.headline,
          adjustments: lastWorkout.feedback.adjustments,
        }
      : null,
    adherence: {
      last_14_days_completed: completed,
      last_14_days_missed: missed,
      days_since_last_workout: lastWorkout
        ? Math.floor((now.getTime() - new Date(lastWorkout.started_at).getTime()) / DAY)
        : null,
    },
    deload: deload.active ? deload.reason : null,
    places: (store.gyms ?? []).map((g) => ({
      name: g.name,
      default: Boolean(g.is_default),
      home: g.is_home,
      setup: g.base_access ?? null,
      gear: g.equipment.slice(0, 12).map((e) => e.name),
      tags: (placeTags(g) ?? []).filter((t) => t !== "bodyweight"),
    })),
    prefs: {
      goal: store.profile.goal,
      level: store.profile.experience_level,
      days_per_week: store.profile.days_per_week,
      training_days: store.profile.training_days,
      session_length_minutes: store.profile.session_length_minutes,
      training_time: store.profile.preferred_training_times?.[0] ?? null,
      equipment_access: store.profile.equipment_access,
      injury_areas: store.profile.injury_areas,
      injuries_note: store.profile.injuries_limitations,
      focus_areas: store.profile.focus_areas,
      preferred_split: store.profile.preferred_split,
      reminders: normalizeReminderPrefs(store.reminderPrefs, store.buddyProfile?.accountability),
    },
  };
}
