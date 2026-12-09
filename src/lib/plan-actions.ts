import type { SupabaseClient } from "@supabase/supabase-js";
import { selectTemplateSlug, type OnboardingAnswers } from "./plan-generator";

/** Copy template into user_plans for the authenticated user. */
export async function instantiatePlanFromTemplate(
  supabase: SupabaseClient,
  userId: string,
  answers: OnboardingAnswers,
): Promise<{ planId: string; planName: string }> {
  const { data: templates } = await supabase.from("plan_templates").select("id, slug, name");
  const slugs = (templates ?? []).map((t) => t.slug);
  const slug = selectTemplateSlug(answers, slugs);
  const template = templates?.find((t) => t.slug === slug);
  if (!template) throw new Error("No matching plan template in database");

  await supabase.from("user_plans").update({ is_active: false }).eq("user_id", userId);

  const { data: plan, error: planErr } = await supabase
    .from("user_plans")
    .insert({
      user_id: userId,
      template_id: template.id,
      name: template.name,
      is_active: true,
    })
    .select("id, name")
    .single();
  if (planErr || !plan) throw planErr ?? new Error("Failed to create plan");

  const { data: days } = await supabase
    .from("plan_template_days")
    .select("id, sort_order, label, focus")
    .eq("template_id", template.id)
    .order("sort_order");

  for (const day of days ?? []) {
    const { data: userDay } = await supabase
      .from("user_plan_days")
      .insert({
        plan_id: plan.id,
        sort_order: day.sort_order,
        label: day.label,
        focus: day.focus,
      })
      .select("id")
      .single();
    if (!userDay) continue;

    const { data: exs } = await supabase
      .from("plan_template_day_exercises")
      .select("*")
      .eq("day_id", day.id)
      .order("sort_order");

    if (exs?.length) {
      await supabase.from("user_plan_day_exercises").insert(
        exs.map((e) => ({
          day_id: userDay.id,
          exercise_id: e.exercise_id,
          sort_order: e.sort_order,
          target_sets: e.target_sets,
          reps_min: e.reps_min,
          reps_max: e.reps_max,
          rest_seconds: e.rest_seconds,
          notes: e.notes,
        })),
      );
    }
  }

  return { planId: plan.id, planName: plan.name };
}