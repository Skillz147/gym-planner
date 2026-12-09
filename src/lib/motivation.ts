import type { ExperienceLevel, Goal } from "@/types/database";

export type OnboardingStepId =
  | "experience"
  | "goal"
  | "schedule"
  | "preferences"
  | "limitations"
  | "review";

export type MotivationContext = {
  goal?: Goal | null;
  experience_level?: ExperienceLevel | null;
  days_per_week?: number | null;
  workoutsLogged?: number;
  sessionsCompleted?: number;
  checkedToday?: boolean;
  streakActive?: boolean;
  streak?: number;
  consecutive?: number;
  daysToKickstart?: number;
};

const onboardingHeadlines: Record<OnboardingStepId, string> = {
  experience: "Everyone starts somewhere strong.",
  goal: "Know your why — the plan follows.",
  schedule: "Consistency beats intensity.",
  preferences: "Train where you actually show up.",
  limitations: "Smart lifters work around limits, not through them.",
  review: "Your plan is one tap away.",
};

const onboardingSubcopyByStep: Record<OnboardingStepId, (ctx: MotivationContext) => string> = {
  experience: () =>
    "Honest experience level helps us pick volume, exercise complexity, and progression speed.",
  goal: (ctx) =>
    ctx.goal
      ? goalMotivationLine(ctx.goal)
      : "Pick the outcome that matters most right now — you can adjust later.",
  schedule: (ctx) => {
    const days = ctx.days_per_week ?? 3;
    if (days <= 2) return `${days} focused days can still move the needle when you execute.`;
    if (days >= 5) return `${days} days is ambitious — we'll keep sessions focused so you recover.`;
    return `${days} days per week is a sweet spot for habit building and real progress.`;
  },
  preferences: () =>
    "Morning or evening, gym or home — reminders and exercise swaps respect your setup.",
  limitations: () =>
    "Optional. We'll avoid patterns that clash with what you share — no judgment, just smarter defaults.",
  review: (ctx) =>
    ctx.goal
      ? `Building a ${goalShortLabel(ctx.goal)} plan tuned to your schedule.`
      : "Double-check the basics — then we generate your first program.",
};

export function onboardingHeadline(step: OnboardingStepId): string {
  return onboardingHeadlines[step];
}

export function onboardingSubcopy(step: OnboardingStepId, ctx: MotivationContext): string {
  return onboardingSubcopyByStep[step](ctx);
}

export function experienceBlurb(level: ExperienceLevel): string {
  const map: Record<ExperienceLevel, string> = {
    beginner: "New to lifting or back after time off — we'll prioritize form and fundamentals.",
    intermediate: "You've trained consistently — expect structured progression and variety.",
    advanced: "You know the basics — we'll emphasize specificity and smart overload.",
  };
  return map[level];
}

export function goalBlurb(goal: Goal): string {
  const map: Record<Goal, string> = {
    general_fitness: "Move better, feel stronger, stay healthy long term.",
    fat_loss: "Strength work + manageable volume to hold muscle while you lean out.",
    muscle: "Progressive overload and enough weekly sets to actually grow.",
    strength: "Heavier compounds, longer rest, clear progression on the main lifts.",
  };
  return map[goal];
}

function goalMotivationLine(goal: Goal): string {
  const map: Record<Goal, string> = {
    general_fitness: "Health is the goal — strength is how we get there.",
    fat_loss: "Muscle is your metabolic engine. We'll train it, not starve it.",
    muscle: "Hypertrophy rewards patience and a plan — not random workouts.",
    strength: "The bar doesn't care about motivation. The plan makes you consistent.",
  };
  return map[goal];
}

function goalShortLabel(goal: Goal): string {
  const map: Record<Goal, string> = {
    general_fitness: "general fitness",
    fat_loss: "fat loss",
    muscle: "muscle building",
    strength: "strength",
  };
  return map[goal];
}

/** Deterministic-ish daily line from profile + activity (no extra storage). */
export function dailyMotivation(ctx: MotivationContext): { title: string; body: string } {
  const workouts = ctx.workoutsLogged ?? 0;
  const completed = ctx.sessionsCompleted ?? 0;
  const goal = ctx.goal ?? "general_fitness";

  if (ctx.streakActive && !ctx.checkedToday) {
    return {
      title: "Protect the streak",
      body: `Your ${ctx.streak ?? 0}-day streak dies if you miss today. Check in before the day closes.`,
    };
  }
  if (ctx.streakActive && ctx.checkedToday) {
    return {
      title: `${ctx.streak}-day streak live`,
      body: "Checked in. Keep stacking — tomorrow needs you too.",
    };
  }
  if (!ctx.checkedToday && (ctx.consecutive ?? 0) > 0) {
    return {
      title: `${ctx.consecutive}/3 toward streak`,
      body: `${ctx.daysToKickstart ?? 1} more consecutive day(s) ignites your streak. Check in today.`,
    };
  }
  if (!ctx.checkedToday) {
    return {
      title: "Daily check-in",
      body: "Three days in a row starts a streak. One miss resets it — tap check-in on Home.",
    };
  }

  if (workouts === 0 && completed === 0) {
    return {
      title: "First rep counts double",
      body: "Log one workout this week. Momentum is easier to keep than to restart.",
    };
  }

  if (workouts >= 4) {
    return {
      title: "You're stacking wins",
      body: `${workouts} workouts logged. Keep showing up — progression lives in the logs.`,
    };
  }

  const goalLines: Record<Goal, { title: string; body: string }> = {
    general_fitness: {
      title: "Train for the life you want",
      body: "Energy, posture, confidence — today's session is a deposit, not a withdrawal.",
    },
    fat_loss: {
      title: "Strength while you lean out",
      body: "Lifting protects muscle. Show up, hit your sets, trust the process.",
    },
    muscle: {
      title: "Progressive overload wins",
      body: "Same weight, more reps — or same reps, more weight. Small jumps add up.",
    },
    strength: {
      title: "Respect the bar",
      body: "Warm up with intent. Heavy work rewards patience and crisp reps.",
    },
  };

  const dayIndex = new Date().getDate() % 3;
  const variants = [
    goalLines[goal],
    {
      title: "Show up, then improve",
      body: "Perfect sessions are rare. Consistent sessions change your body.",
    },
    {
      title: "Rest is part of the program",
      body: completed > 0 ? "You completed sessions recently — recovery is when you grow." : "Hard days and easy days both belong in the plan.",
    },
  ];
  return variants[dayIndex] ?? goalLines[goal];
}