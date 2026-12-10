import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { BUDDY_ACTION_PROTOCOL } from "@/lib/buddy-actions";
import { NUTRITION_COACHING } from "@/lib/nutrition/guidance";
import { TRAINING_COACHING } from "@/lib/training/guidance";
import {
  checkInStateFromDb,
  formatCheckInContextForBuddy,
} from "@/lib/buddy-check-in-context";
import { resolveTrainerName } from "@/lib/buddy-intro";
import { isSupabaseConfigured } from "@/lib/env.public";
import { isOllamaConfigured } from "@/lib/env.server";
import { loadBuddySystemPrompt, ollamaChatStream } from "@/lib/ollama";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import {
  buildTrainingJourney,
  formatJourneyForBuddy,
} from "@/lib/training-journey";
import type { GuestPlan, GuestWorkoutSession } from "@/lib/guest/types";

const MAX_MESSAGES = 24;
const MAX_MESSAGE_CHARS = 4000;
const MAX_CONTEXT_CHARS = 24_000;

const chatBodySchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(MAX_MESSAGE_CHARS),
      }),
    )
    .min(1)
    .max(MAX_MESSAGES),
  guestContext: z.string().max(MAX_CONTEXT_CHARS).optional(),
  checkInContext: z.string().max(8_000).optional(),
});

function extractTrainerName(context: string): string {
  try {
    const parsed = JSON.parse(context) as {
      buddyProfile?: { trainer_name?: string };
      profile?: unknown;
    };
    if (parsed?.buddyProfile) return resolveTrainerName(parsed.buddyProfile);
  } catch {
    /* guestContext may be multi-block text for signed-in path */
  }
  const match = context.match(/"trainer_name"\s*:\s*"([^"]+)"/);
  if (match?.[1]) return resolveTrainerName({ trainer_name: match[1] });
  return resolveTrainerName(null);
}

export async function POST(request: Request) {
  if (!isOllamaConfigured()) {
    return new Response("AI gym buddy is unavailable right now.", {
      status: 503,
    });
  }

  const ip = clientIp(request);
  const limited = rateLimit(`chat:${ip}`, 30, 60_000);
  if (!limited.ok) {
    return new Response("Too many requests. Try again shortly.", {
      status: 429,
      headers: { "Retry-After": String(limited.retryAfterSec) },
    });
  }

  let body: z.infer<typeof chatBodySchema>;
  try {
    const json: unknown = await request.json();
    body = chatBodySchema.parse(json);
  } catch {
    return new Response("Invalid chat request.", { status: 400 });
  }

  const { messages, guestContext, checkInContext } = body;

  let context = guestContext ?? "";
  let resolvedCheckIn = checkInContext?.trim() || "";
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    if (!supabase) {
      return new Response("AI gym buddy is unavailable right now.", {
        status: 503,
      });
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // Guest mode: keep client guestContext. Signed-in: build from DB + overlay local diet/country.
    if (!user) {
      if (!guestContext) {
        return new Response("Please sign in to chat with your buddy.", {
          status: 401,
        });
      }
      const guestLimited = rateLimit(`chat-guest:${ip}`, 12, 60_000);
      if (!guestLimited.ok) {
        return new Response("Too many requests. Try again shortly.", {
          status: 429,
          headers: { "Retry-After": String(guestLimited.retryAfterSec) },
        });
      }
    } else {
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      const { data: plan } = await supabase
        .from("user_plans")
        .select(
          "id, name, template_slug, is_active, user_plan_days(id, label, focus, sort_order, user_plan_day_exercises(exercise_id, target_sets, reps_min, reps_max, rest_seconds, sort_order))",
        )
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();

      const { data: gymRows } = await supabase
        .from("gyms")
        .select("name, is_home, gym_equipment(name, category, equipment_tags, confirmed)")
        .eq("user_id", user.id);

      const { data: upcomingSessions } = await supabase
        .from("scheduled_sessions")
        .select("scheduled_at, duration_minutes, status, is_rest_day")
        .eq("user_id", user.id)
        .eq("status", "planned")
        .order("scheduled_at", { ascending: true })
        .limit(8);

      const { data: recentWorkouts } = await supabase
        .from("workout_sessions")
        .select(
          "started_at, completed_at, workout_sets(exercise_id, set_number, reps, weight_kg)",
        )
        .eq("user_id", user.id)
        .order("started_at", { ascending: false })
        .limit(5);

      const [{ data: checkInProgress }, { data: checkInEntries }] =
        await Promise.all([
          supabase
            .from("check_in_progress")
            .select("*")
            .eq("user_id", user.id)
            .maybeSingle(),
          supabase
            .from("daily_check_ins")
            .select("id, date_local, checked_at, note")
            .eq("user_id", user.id)
            .order("date_local", { ascending: false })
            .limit(30),
        ]);

      const checkInState = checkInStateFromDb({
        entries: checkInEntries ?? [],
        weekly_goal: checkInProgress?.weekly_goal,
        streak_goal: checkInProgress?.streak_goal,
        points: checkInProgress?.points,
        unlocked_reward_ids: checkInProgress?.unlocked_reward_ids,
        claimed_reward_ids: checkInProgress?.claimed_reward_ids,
      });
      const timezone = profile?.timezone ?? "Africa/Lagos";
      resolvedCheckIn = formatCheckInContextForBuddy(checkInState, timezone);

      const guestWorkouts: GuestWorkoutSession[] = (recentWorkouts ?? []).map(
        (w, i) => ({
          id: `remote-${i}`,
          user_plan_day_id: null,
          scheduled_session_id: null,
          started_at: w.started_at as string,
          completed_at: (w.completed_at as string | null) ?? null,
          sets: ((w.workout_sets as
            | {
                exercise_id: string;
                set_number: number;
                reps: number | null;
                weight_kg: number | null;
              }[]
            | null) ?? []).map((s, j) => ({
            id: `set-${i}-${j}`,
            exercise_id: s.exercise_id,
            set_number: s.set_number,
            reps: s.reps,
            weight_kg: s.weight_kg,
          })),
        }),
      );

      const guestPlan: GuestPlan | null = plan
        ? {
            id: plan.id as string,
            name: (plan.name as string) ?? "Plan",
            template_slug: (plan.template_slug as string) ?? "",
            is_active: true,
            days: ((plan.user_plan_days as
              | {
                  id: string;
                  label: string;
                  focus: string;
                  sort_order: number;
                  user_plan_day_exercises: {
                    exercise_id: string;
                    target_sets: number;
                    reps_min: number;
                    reps_max: number;
                    rest_seconds: number;
                    sort_order: number;
                  }[];
                }[]
              | null) ?? []).map((d) => ({
              id: d.id,
              sort_order: d.sort_order,
              label: d.label,
              focus: d.focus,
              exercises: (d.user_plan_day_exercises ?? []).map((ex) => ({
                id: `${d.id}-${ex.exercise_id}`,
                exercise_id: ex.exercise_id,
                sort_order: ex.sort_order,
                target_sets: ex.target_sets,
                reps_min: ex.reps_min,
                reps_max: ex.reps_max,
                rest_seconds: ex.rest_seconds,
              })),
            })),
          }
        : null;

      const journey = buildTrainingJourney({
        profile: {
          display_name: profile?.display_name ?? "Athlete",
          timezone,
          experience_level: profile?.experience_level ?? null,
          goal: profile?.goal ?? null,
          days_per_week: profile?.days_per_week ?? null,
          session_length_minutes: profile?.session_length_minutes ?? null,
          preferred_training_times: profile?.preferred_training_times ?? [],
          injuries_limitations: profile?.injuries_limitations ?? null,
          training_location: profile?.training_location ?? null,
          units: profile?.units ?? "metric",
          travel_minutes: profile?.travel_minutes ?? 20,
          country_code:
            (profile as { country_code?: string | null } | null)?.country_code ??
            null,
          height_cm: profile?.height_cm ?? null,
          weight_kg: profile?.weight_kg ?? null,
          age_years: profile?.age_years ?? null,
          sex: profile?.sex ?? null,
          equipment_access: profile?.equipment_access ?? null,
          injury_areas: profile?.injury_areas ?? [],
          focus_areas: profile?.focus_areas ?? [],
          preferred_split: profile?.preferred_split ?? "auto",
          training_days: profile?.training_days ?? [],
          onboarding_completed_at: profile?.onboarding_completed_at ?? null,
        },
        buddyProfile: (profile?.buddy_profile as {
          preferred_name: string;
          trainer_name: string;
          why_training: string;
          coaching_style: "tough" | "balanced" | "supportive";
          energy_window: "morning" | "afternoon" | "evening" | "flexible";
          accountability: "daily" | "sessions" | "light";
          trainer_notes: string;
          intro_completed_at: string | null;
        } | null) ?? null,
        checkIn: checkInState,
        workouts: guestWorkouts,
        plan: guestPlan,
        timezone,
      });

      const { countryFoodHint, countryLabel } = await import("@/lib/countries");
      const countryCode =
        (profile as { country_code?: string | null } | null)?.country_code ??
        null;

      // The device holds the live program + logs (progression engine); prefer it.
      const overlayHasTraining = Boolean(guestContext?.includes('"training"'));
      context = [
        "User profile (experience, goal, schedule prefs, limitations, units, location, country, body metrics):",
        JSON.stringify(profile, null, 2),
        "Country for local diet coaching:",
        JSON.stringify(
          {
            code: countryCode,
            name: countryLabel(countryCode),
            food_hint: countryFoodHint(countryCode),
          },
          null,
          2,
        ),
        "Body metrics for programming (soft signals only — never shame):",
        JSON.stringify(
          {
            height_cm: profile?.height_cm ?? null,
            weight_kg: profile?.weight_kg ?? null,
            age_years: profile?.age_years ?? null,
            sex: profile?.sex ?? null,
            injuries_limitations: profile?.injuries_limitations ?? null,
            units: profile?.units ?? "metric",
          },
          null,
          2,
        ),
        "Training journey (progress from logs + check-ins):",
        formatJourneyForBuddy(journey),
        overlayHasTraining ? "" : "Active plan with days/exercises:",
        overlayHasTraining ? "" : JSON.stringify(plan, null, 2),
        "Gyms and confirmed equipment:",
        JSON.stringify(
          (gymRows ?? []).map((g) => ({
            name: g.name,
            is_home: g.is_home,
            equipment: ((g.gym_equipment as
              | {
                  name: string;
                  category: string | null;
                  equipment_tags: string[];
                  confirmed: boolean;
                }[]
              | null) ?? [])
              .filter((e) => e.confirmed)
              .map((e) => ({
                name: e.name,
                category: e.category,
                equipment_tags: e.equipment_tags,
              })),
          })),
          null,
          2,
        ),
        "Upcoming sessions:",
        JSON.stringify(upcomingSessions, null, 2),
        overlayHasTraining ? "" : "Recent workouts:",
        overlayHasTraining ? "" : JSON.stringify(recentWorkouts, null, 2),
        guestContext
          ? "Device overlay (country, diet, gyms, CONTEXT.training = live program, targets, recent sessions):"
          : "",
        guestContext ?? "",
      ]
        .filter(Boolean)
        .join("\n");
    }
  }

  if (
    resolvedCheckIn &&
    !context.includes("Daily check-in / streak / rewards")
  ) {
    context = [
      context,
      "Daily check-in / streak / rewards (use for nudges, motivation, push, accountability):",
      resolvedCheckIn,
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (context.length > MAX_CONTEXT_CHARS) {
    context = context.slice(0, MAX_CONTEXT_CHARS);
  }

  const trainerName = extractTrainerName(context);
  const system = [
    loadBuddySystemPrompt(),
    "",
    `You go by the trainer name "${trainerName}". Use that name when signing nudges/reminders (notification titles like "${trainerName}: …").`,
    "",
    BUDDY_ACTION_PROTOCOL,
    "",
    NUTRITION_COACHING,
    "",
    TRAINING_COACHING,
    "",
    "---",
    "CONTEXT (read-only; confirm before changing schedule):",
    context || "(no profile yet — ask briefly, then coach)",
  ].join("\n");

  try {
    const upstream = await ollamaChatStream([
      { role: "system", content: system },
      ...messages,
    ]);

    if (!upstream.ok || !upstream.body) {
      const err = await upstream.text();
      console.error("[chat] upstream AI error", upstream.status, err);
      return new Response(
        "Your trainer can't reach the AI service right now. Try again shortly.",
        { status: 502 },
      );
    }

    return new Response(upstream.body, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    console.error("[chat] unexpected failure", err);
    return new Response(
      "Your trainer hit an unexpected error. Please try again.",
      { status: 500 },
    );
  }
}
