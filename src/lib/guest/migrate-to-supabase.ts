import type { SupabaseClient } from "@supabase/supabase-js";
import { instantiatePlanFromTemplate } from "@/lib/plan-actions";
import type { GuestStore } from "./types";

/** Copy guest IndexedDB state into the signed-in Supabase user. */
export async function migrateGuestToSupabase(
  supabase: SupabaseClient,
  userId: string,
  store: GuestStore,
): Promise<void> {
  const p = store.profile;
  await supabase
    .from("profiles")
    .update({
      display_name: p.display_name,
      timezone: p.timezone,
      experience_level: p.experience_level,
      goal: p.goal,
      days_per_week: p.days_per_week,
      session_length_minutes: p.session_length_minutes,
      preferred_training_times: p.preferred_training_times,
      injuries_limitations: p.injuries_limitations,
      training_location: p.training_location,
      units: p.units,
      travel_minutes: p.travel_minutes,
      onboarding_completed_at: p.onboarding_completed_at,
    })
    .eq("id", userId);

  if (p.onboarding_completed_at) {
    await instantiatePlanFromTemplate(supabase, userId, p);
  }

  const { data: gym } = await supabase
    .from("gyms")
    .insert({
      user_id: userId,
      name: p.training_location === "home" ? "Home" : "My gym",
      is_home: p.training_location === "home",
    })
    .select("id")
    .single();

  if (gym) {
    for (const eq of store.equipment) {
      let photo_path: string | null = null;
      if (eq.photo_blob_id && store.photoBlobs[eq.photo_blob_id]) {
        const dataUrl = store.photoBlobs[eq.photo_blob_id];
        const [, base64] = dataUrl.split(",");
        const buf = Uint8Array.from(atob(base64 ?? ""), (c) => c.charCodeAt(0));
        const path = `${userId}/${eq.id}.jpg`;
        await supabase.storage.from("equipment-photos").upload(path, buf, {
          contentType: "image/jpeg",
          upsert: true,
        });
        photo_path = path;
      }
      await supabase.from("gym_equipment").insert({
        gym_id: gym.id,
        name: eq.name,
        category: eq.category,
        equipment_tags: eq.equipment_tags,
        photo_path,
        identified_by_ai: false,
        confirmed: eq.confirmed,
      });
    }
  }

  for (const session of store.sessions) {
    await supabase.from("scheduled_sessions").insert({
      user_id: userId,
      user_plan_day_id: null,
      scheduled_at: session.scheduled_at,
      duration_minutes: session.duration_minutes,
      status: session.status,
      is_rest_day: session.is_rest_day,
      is_one_off: session.is_one_off,
      recurrence: session.recurrence,
      notes: session.notes,
    });
  }

  const { data: remoteExercises } = await supabase.from("exercises").select("id, slug");
  const slugToRemote = new Map((remoteExercises ?? []).map((e) => [e.slug, e.id]));
  const guestSlugById = new Map(store.exercises.map((e) => [e.id, e.slug]));

  for (const w of store.workouts) {
    const { data: ws } = await supabase
      .from("workout_sessions")
      .insert({
        user_id: userId,
        user_plan_day_id: null,
        scheduled_session_id: null,
        started_at: w.started_at,
        completed_at: w.completed_at,
      })
      .select("id")
      .single();
    if (ws && w.sets.length) {
      const rows = w.sets.flatMap((s) => {
        const slug = guestSlugById.get(s.exercise_id);
        const exercise_id = slug ? slugToRemote.get(slug) : undefined;
        if (!exercise_id) return [];
        return [
          {
            workout_session_id: ws.id,
            exercise_id,
            set_number: s.set_number,
            reps: s.reps,
            weight_kg: s.weight_kg,
            notes: s.notes,
          },
        ];
      });
      if (rows.length) await supabase.from("workout_sets").insert(rows);
    }
  }
}