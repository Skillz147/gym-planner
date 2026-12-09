/** Guided Buddy intake — personal trainer gets to know the athlete. */

export type CoachingStyle = "tough" | "balanced" | "supportive";
export type AccountabilityLevel = "daily" | "sessions" | "light";
export type EnergyWindow = "morning" | "afternoon" | "evening" | "flexible";

export type BuddyAthleteProfile = {
  preferred_name: string;
  /** Display name for the trainer (nav, chat, push). Defaults to Buddy. */
  trainer_name: string;
  why_training: string;
  coaching_style: CoachingStyle;
  energy_window: EnergyWindow;
  accountability: AccountabilityLevel;
  trainer_notes: string;
  intro_completed_at: string | null;
};

export const DEFAULT_TRAINER_NAME = "Buddy";

export function resolveTrainerName(
  profile?: { trainer_name?: string | null } | null,
): string {
  const raw = profile?.trainer_name?.trim() || "";
  if (!raw) return DEFAULT_TRAINER_NAME;
  // Keep nav/push labels short
  return raw.slice(0, 24);
}

export const defaultBuddyProfile = (): BuddyAthleteProfile => ({
  preferred_name: "",
  trainer_name: DEFAULT_TRAINER_NAME,
  why_training: "",
  coaching_style: "balanced",
  energy_window: "flexible",
  accountability: "sessions",
  trainer_notes: "",
  intro_completed_at: null,
});

export function normalizeBuddyProfile(
  profile: BuddyAthleteProfile,
): BuddyAthleteProfile {
  return {
    ...defaultBuddyProfile(),
    ...profile,
    trainer_name: resolveTrainerName(profile),
  };
}

export type BuddyIntroStepId =
  | "welcome"
  | "name"
  | "coach_name"
  | "why"
  | "style"
  | "energy"
  | "accountability"
  | "notes"
  | "done";

export const BUDDY_INTRO_STEPS: BuddyIntroStepId[] = [
  "welcome",
  "name",
  "coach_name",
  "why",
  "style",
  "energy",
  "accountability",
  "notes",
  "done",
];

export function buddyIntroCopy(
  step: BuddyIntroStepId,
  draft: BuddyAthleteProfile,
): { title: string; body: string } {
  const name = draft.preferred_name.trim() || "there";
  switch (step) {
    case "welcome":
      return {
        title: "I'm Buddy — your trainer.",
        body: "Before we train, I want to know you. A few quick questions so I can coach, remind, and push you the right way.",
      };
    case "name":
      return {
        title: "What should I call you?",
        body: "First name or nickname is fine — I'll use it in check-ins and reminders.",
      };
    case "coach_name":
      return {
        title: "What should you call me?",
        body: "Buddy is the default. Rename me — it shows in the nav and on your reminders.",
      };
    case "why":
      return {
        title: `Alright ${name} — why are you training right now?`,
        body: "Your why shapes how hard I push and what I celebrate.",
      };
    case "style":
      return {
        title: "How do you want me to coach?",
        body: "I'll match your energy — not a generic chatbot voice.",
      };
    case "energy":
      return {
        title: "When do you usually feel strongest?",
        body: "I'll time motivation and reminders around your real energy.",
      };
    case "accountability":
      return {
        title: "How hard should I chase you?",
        body: "Notifications only help if they match how you like to be held accountable.",
      };
    case "notes":
      return {
        title: "Anything else I should know?",
        body: "Sleep, stress, travel, preferences — optional, but it makes me a better trainer.",
      };
    case "done":
      return {
        title: `You're on my roster, ${name}.`,
        body: "I'll use this profile for coaching, nudges, and motivation. Let's train.",
      };
  }
}

export const WHY_OPTIONS = [
  { value: "feel_stronger", label: "Feel stronger day to day" },
  { value: "look_better", label: "Look and move better" },
  { value: "sport", label: "Perform for a sport / event" },
  { value: "habit", label: "Build a non-negotiable habit" },
  { value: "health", label: "Health / longevity" },
] as const;

export const STYLE_OPTIONS: {
  value: CoachingStyle;
  label: string;
  hint: string;
}[] = [
  {
    value: "tough",
    label: "Tough love",
    hint: "Direct, high accountability, less sugarcoating.",
  },
  {
    value: "balanced",
    label: "Balanced",
    hint: "Clear plans with a firm but fair push.",
  },
  {
    value: "supportive",
    label: "Supportive",
    hint: "Encouraging, patient, still progressive.",
  },
];

export const ENERGY_OPTIONS: { value: EnergyWindow; label: string }[] = [
  { value: "morning", label: "Morning" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
  { value: "flexible", label: "It varies" },
];

export const ACCOUNTABILITY_OPTIONS: {
  value: AccountabilityLevel;
  label: string;
  hint: string;
}[] = [
  {
    value: "daily",
    label: "Daily check-ins",
    hint: "Nudge me even on off days if I'm slipping.",
  },
  {
    value: "sessions",
    label: "Session reminders",
    hint: "Remind me around workouts — don't spam.",
  },
  {
    value: "light",
    label: "Light touch",
    hint: "Only when I ask or I'm clearly behind.",
  },
];

/** How Buddy should use this profile in chat context. */
export function formatBuddyProfileForContext(profile: BuddyAthleteProfile): string {
  if (!profile.intro_completed_at) return "(buddy intro not completed yet)";
  return JSON.stringify(
    {
      preferred_name: profile.preferred_name,
      trainer_name: resolveTrainerName(profile),
      why_training: profile.why_training,
      coaching_style: profile.coaching_style,
      energy_window: profile.energy_window,
      accountability: profile.accountability,
      trainer_notes: profile.trainer_notes || null,
    },
    null,
    2,
  );
}