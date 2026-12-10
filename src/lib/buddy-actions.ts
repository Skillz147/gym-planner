/** Structured actions Buddy (personal trainer) can request. */

export type BuddyAction =
  | {
      type: "notify_now";
      title: string;
      body: string;
    }
  | {
      type: "schedule_nudge";
      /** ISO datetime or relative like "+2h", "+1d", "tomorrow_18:00" */
      when: string;
      title: string;
      body: string;
    }
  | {
      type: "set_motivation";
      title: string;
      body: string;
    }
  | {
      type: "session_reminder";
      /** minutes before next planned session */
      minutes_before: number;
      title?: string;
      body?: string;
    }
  | {
      type: "set_diet_plan";
      title: string;
      goal_note?: string;
      days: {
        label: string;
        meals: { name: string; items: string[]; notes?: string }[];
      }[];
      shopping_notes?: string[];
    }
  | {
      type: "regenerate_diet";
      /** Short note for the planner, e.g. "no fish on weekdays, more rice". */
      request?: string;
      preferences?: ("vegetarian" | "no_pork" | "no_dairy" | "budget")[];
    }
  | {
      type: "update_training";
      goal?: "general_fitness" | "fat_loss" | "muscle" | "strength";
      days_per_week?: number;
      experience_level?: "beginner" | "intermediate" | "advanced";
      training_location?: "gym" | "home";
      session_length_minutes?: number;
      training_days?: number[];
      equipment_access?: "full_gym" | "basic_gym" | "dumbbells" | "bodyweight";
      injury_areas?: string[];
      focus_areas?: string[];
      preferred_split?: "auto" | "full_body" | "upper_lower" | "push_pull_legs" | "body_part";
    }
  | {
      type: "regenerate_program";
      /** What they want, e.g. "more glutes, 40 min max, no barbell squats". */
      request?: string;
    }
  | {
      type: "swap_exercise";
      /** Exercise name (or id) currently in the program. */
      from: string;
      /** Optional preferred replacement. */
      to?: string;
    }
  | {
      type: "deload_week";
      days?: number;
    }
  | {
      /** One-off session right now (outside the weekly program). */
      type: "quick_session";
      focus: string[];
      minutes?: number;
      partner?: boolean;
      equipment_access?: "full_gym" | "basic_gym" | "dumbbells" | "bodyweight";
      /** Saved place name ("My gym", "Home"). */
      place?: string;
      /** Gear when somewhere unsaved, e.g. ["dumbbell","bench"]. */
      equipment_tags?: string[];
      note?: string;
    }
  | {
      /** Weekly program follows this saved place. */
      type: "set_default_place";
      place: string;
    };

export const BUDDY_ACTIONS_START = "<<<BUDDY_ACTIONS";
export const BUDDY_ACTIONS_END = ">>>";

export function stripBuddyActions(text: string): {
  message: string;
  actions: BuddyAction[];
} {
  const start = text.lastIndexOf(BUDDY_ACTIONS_START);
  if (start === -1) return { message: text.trim(), actions: [] };
  const jsonStart = start + BUDDY_ACTIONS_START.length;
  const end = text.indexOf(BUDDY_ACTIONS_END, jsonStart);
  const jsonSlice =
    end === -1 ? text.slice(jsonStart) : text.slice(jsonStart, end);
  const message = `${text.slice(0, start)}${end === -1 ? "" : text.slice(end + BUDDY_ACTIONS_END.length)}`.trim();
  let actions: BuddyAction[] = [];
  try {
    const parsed = JSON.parse(jsonSlice.trim()) as unknown;
    if (Array.isArray(parsed)) {
      actions = parsed.filter(isBuddyAction);
    }
  } catch {
    actions = [];
  }
  return { message, actions };
}

function isBuddyAction(v: unknown): v is BuddyAction {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  if (o.type === "notify_now") {
    return typeof o.title === "string" && typeof o.body === "string";
  }
  if (o.type === "schedule_nudge") {
    return (
      typeof o.when === "string" &&
      typeof o.title === "string" &&
      typeof o.body === "string"
    );
  }
  if (o.type === "set_motivation") {
    return typeof o.title === "string" && typeof o.body === "string";
  }
  if (o.type === "session_reminder") {
    return typeof o.minutes_before === "number";
  }
  if (o.type === "set_diet_plan") {
    return typeof o.title === "string" && Array.isArray(o.days);
  }
  if (o.type === "regenerate_diet") {
    return (
      (o.request === undefined || typeof o.request === "string") &&
      (o.preferences === undefined || Array.isArray(o.preferences))
    );
  }
  if (o.type === "update_training") {
    return (
      o.goal !== undefined ||
      o.days_per_week !== undefined ||
      o.experience_level !== undefined ||
      o.training_location !== undefined ||
      o.session_length_minutes !== undefined ||
      Array.isArray(o.training_days) ||
      o.equipment_access !== undefined ||
      Array.isArray(o.injury_areas) ||
      Array.isArray(o.focus_areas) ||
      o.preferred_split !== undefined
    );
  }
  if (o.type === "regenerate_program") {
    return o.request === undefined || typeof o.request === "string";
  }
  if (o.type === "swap_exercise") {
    return typeof o.from === "string" && (o.to === undefined || typeof o.to === "string");
  }
  if (o.type === "deload_week") {
    return o.days === undefined || typeof o.days === "number";
  }
  if (o.type === "set_default_place") {
    return typeof o.place === "string";
  }
  if (o.type === "quick_session") {
    return Array.isArray(o.focus) && (o.minutes === undefined || typeof o.minutes === "number");
  }
  return false;
}

export function resolveNudgeWhen(when: string, now = new Date()): Date | null {
  const trimmed = when.trim();
  if (/^\+\d+[hm]$/i.test(trimmed)) {
    const n = Number(trimmed.slice(1, -1));
    const unit = trimmed.slice(-1).toLowerCase();
    const ms = unit === "h" ? n * 60 * 60 * 1000 : n * 60 * 1000;
    return new Date(now.getTime() + ms);
  }
  if (/^\+\d+d$/i.test(trimmed)) {
    const n = Number(trimmed.slice(1, -1));
    return new Date(now.getTime() + n * 24 * 60 * 60 * 1000);
  }
  const tomorrowMatch = trimmed.match(/^tomorrow_(\d{1,2}):(\d{2})$/i);
  if (tomorrowMatch) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    d.setHours(Number(tomorrowMatch[1]), Number(tomorrowMatch[2]), 0, 0);
    return d;
  }
  const iso = new Date(trimmed);
  if (!Number.isNaN(iso.getTime())) return iso;
  return null;
}

export const BUDDY_ACTION_PROTOCOL = `
ACTION PROTOCOL (personal trainer tools):
When helpful, end your reply with a machine block the app will execute (never invent fake deliveries — the app sends them):

${BUDDY_ACTIONS_START}
[
  {"type":"notify_now","title":"...","body":"..."},
  {"type":"schedule_nudge","when":"+2h","title":"...","body":"..."},
  {"type":"set_motivation","title":"...","body":"..."},
  {"type":"session_reminder","minutes_before":45,"title":"optional","body":"optional"},
  {"type":"regenerate_diet","request":"more beans, no fish on weekdays","preferences":["no_pork"]},
  {"type":"set_diet_plan","title":"Lean week","goal_note":"Fat loss · local foods","days":[{"label":"Day 1","meals":[{"name":"Breakfast","items":["Eggs","Oats"]}]}],"shopping_notes":["Eggs","Beans"]},
  {"type":"update_training","goal":"muscle","days_per_week":4,"training_days":[1,2,4,5],"equipment_access":"dumbbells","injury_areas":["knee"],"focus_areas":["glutes"],"preferred_split":"upper_lower"},
  {"type":"regenerate_program","request":"40 min max, more glutes, no barbell squats"},
  {"type":"swap_exercise","from":"Barbell Back Squat","to":"Leg Press"},
  {"type":"deload_week","days":7},
  {"type":"quick_session","focus":["chest","shoulders"],"minutes":45,"partner":false,"place":"My gym"},
  {"type":"set_default_place","place":"Home"}
]
${BUDDY_ACTIONS_END}

Rules for actions:
- when: ISO datetime, +30m, +2h, +1d, or tomorrow_18:00
- Use notify_now for immediate accountability (only if they asked for a push / "remind me now" / "nudge me")
- Use schedule_nudge for deferred daily check-in / streak protection / pep talks ("remind me to check in tonight", "+3h", "tomorrow_08:00")
- Use set_motivation for a short home-screen line tied to their goal AND check-in/streak status when relevant
- Use session_reminder relative to their next planned session
- Use regenerate_diet when they ask for a diet / meal plan, a new week, meal swaps, or a food preference change — the app plans a full macro-checked week from local foods (CONTEXT.country) and their targets. Put their wishes in "request"; set "preferences" only when they state a lasting rule (vegetarian, no_pork, no_dairy, budget) — it replaces the saved list.
- Use set_diet_plan only when they dictate exact meals themselves — foods MUST match CONTEXT.country. 7 days labelled Monday–Sunday, Breakfast/Lunch/Dinner/Snack, items with portions (e.g. "Rice — 1½ cups").
- Use update_training when they change a lasting setting (goal, level, days/which weekdays, session length, equipment, injuries, focus areas, split) — the app re-plans and re-books. training_days uses 0=Sun…6=Sat. injury_areas: knee, lower_back, shoulder, hip, wrist, elbow, neck, ankle. focus_areas: glutes, legs, chest, back, shoulders, arms, core, conditioning. Confirm briefly in the human message.
- Use regenerate_program for a fresh program or one-off wishes ("make it shorter", "I'm bored") — put their wishes in "request".
- Use quick_session when they want a workout RIGHT NOW that isn't their scheduled one ("plan me a chest and shoulders session now, 45 min", "going to the gym with a friend"). focus: chest, shoulders, back, arms, legs, glutes, core, full_body. minutes from what they said (else omit). partner=true if they train with someone. The app plans it from their history and opens Gym Mode — do NOT write the workout out yourself; reply with one short line (e.g. "On it — opening your session."). If they also trained those muscles in the last 2 days (see CONTEXT.training.recentSessions), mention it in one line but still do it.
- Places: CONTEXT.training.places lists where they train (default = weekly program). For quick_session set "place" to the saved place they name ("I'm at Iron Temple"); if they're somewhere unsaved, set equipment_access (e.g. "friend's gym, only dumbbells" → "dumbbells") or equipment_tags. Never program moves that need gear the place lacks.
- Use set_default_place when they say they now train somewhere else regularly ("I moved to Home for my program") — the program re-plans for that place's gear.
- Use swap_exercise to replace one exercise in their program (equipment busy, pain, dislike). Use deload_week for a lighter week (beaten up, sick, stalling).
- When CONTEXT.checkIn shows checked_today=false, prefer schedule_nudge / set_motivation that mention check-in or streak risk (respect accountability)
- Prefer 0–2 actions; skip the block if none are needed
- Keep the human message coach-like; put JSON only inside the block
`.trim();