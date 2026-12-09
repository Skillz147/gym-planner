"use client";

import Image from "next/image";
import { useState } from "react";
import {
  Building2,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Home,
  Medal,
  Scale,
  Shield,
  Sparkles,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import type { ExperienceLevel, Goal, TrainingLocation } from "@/types/database";
import { goalLabel, experienceLabel } from "@/lib/plan-generator";
import { gymHeroImage } from "@/lib/imagery";
import {
  experienceBlurb,
  goalBlurb,
  onboardingHeadline,
  onboardingSubcopy,
  type OnboardingStepId,
} from "@/lib/motivation";
import { GymPlannerLogo } from "./brand/gym-planner-logo";
import { useApp } from "./providers/app-provider";
import { formatTime12h } from "@/lib/timezone";
import { cn } from "@/lib/utils";

const STEPS = [
  "experience",
  "goal",
  "schedule",
  "preferences",
  "limitations",
  "review",
] as const satisfies readonly OnboardingStepId[];

const experienceIcons: Record<ExperienceLevel, LucideIcon> = {
  beginner: Sparkles,
  intermediate: TrendingUp,
  advanced: Medal,
};

const goalIcons: Record<Goal, LucideIcon> = {
  general_fitness: Shield,
  fat_loss: Flame,
  muscle: Dumbbell,
  strength: Medal,
};

export function OnboardingWizard({ onDone }: { onDone: () => void }) {
  const { completeOnboarding } = useApp();
  const [step, setStep] = useState(0);
  const [experience_level, setLevel] = useState<ExperienceLevel>("beginner");
  const [goal, setGoal] = useState<Goal>("general_fitness");
  const [days_per_week, setDays] = useState(3);
  const [session_length_minutes, setLength] = useState(45);
  const [preferred_training_times, setTimes] = useState<string[]>(["06:30", "18:00"]);
  const [training_location, setLocation] = useState<TrainingLocation>("gym");
  const [injuries_limitations, setInjuries] = useState("");
  const [units, setUnits] = useState<"metric" | "imperial">("metric");
  const [submitting, setSubmitting] = useState(false);

  const current = STEPS[step];
  const progress = ((step + 1) / STEPS.length) * 100;
  const motivationCtx = { goal, experience_level, days_per_week };

  async function finish() {
    setSubmitting(true);
    await completeOnboarding({
      experience_level,
      goal,
      days_per_week,
      session_length_minutes,
      preferred_training_times,
      training_location,
      injuries_limitations: injuries_limitations || null,
      units,
      display_name: "Athlete",
    });
    setSubmitting(false);
    onDone();
  }

  return (
    <div className="fixed inset-0 z-50 mx-auto w-full max-w-lg">
      {/* Full-bleed backdrop — sheet sits on top of this, not stretched into it */}
      <div className="absolute inset-0 overflow-hidden">
        <Image
          src={gymHeroImage.src}
          alt=""
          fill
          priority
          className="object-cover object-[center_30%]"
          sizes="512px"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b0f14]/70 via-[#0b0f14]/45 to-[#0b0f14]/85" />
      </div>

      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <GymPlannerLogo
          size="sm"
          variant="color"
          className="drop-shadow-sm"
          wordmarkClassName="text-white"
        />
        <span className="rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
          {step + 1} / {STEPS.length}
        </span>
      </header>

      {/* Bottom sheet: height = content only, grows from the bottom */}
      <section
        className="absolute inset-x-0 bottom-0 z-20 flex max-h-[min(88dvh,100%)] w-full flex-col rounded-t-[1.75rem] bg-card shadow-[0_-18px_50px_rgba(0,0,0,0.55)]"
      >
        <div className="mx-auto mt-2.5 h-1 w-12 shrink-0 rounded-full bg-muted-foreground/30" aria-hidden />

        <div className="min-h-0 w-full overflow-y-auto overscroll-contain px-5 pb-3 pt-3">
          <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div key={current} className="animate-step-in mb-3 w-full">
            <h1 className="font-display text-xl font-bold leading-snug tracking-tight">
              {onboardingHeadline(current)}
            </h1>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {onboardingSubcopy(current, motivationCtx)}
            </p>
          </div>

          {current === "experience" && (
            <StepOptions
              label="Experience level"
              options={(["beginner", "intermediate", "advanced"] as const).map((v) => ({
                value: v,
                label: experienceLabel(v),
                hint: experienceBlurb(v),
                icon: experienceIcons[v],
              }))}
              value={experience_level}
              onChange={(v) => setLevel(v as ExperienceLevel)}
            />
          )}
          {current === "goal" && (
            <StepOptions
              label="Primary goal"
              options={(
                ["general_fitness", "fat_loss", "muscle", "strength"] as const
              ).map((v) => ({
                value: v,
                label: goalLabel(v),
                hint: goalBlurb(v),
                icon: goalIcons[v],
              }))}
              value={goal}
              onChange={(v) => setGoal(v as Goal)}
            />
          )}
          {current === "schedule" && (
            <div className="flex w-full flex-col gap-3">
              <ScheduleSlider
                icon={CalendarRange}
                label="Days per week"
                value={days_per_week}
                min={1}
                max={6}
                display={`${days_per_week}d`}
                onChange={setDays}
              />
              <ScheduleSlider
                icon={Dumbbell}
                label="Session length"
                value={session_length_minutes}
                min={30}
                max={90}
                step={5}
                display={`${session_length_minutes}m`}
                onChange={setLength}
              />
            </div>
          )}
          {current === "preferences" && (
            <div className="flex w-full flex-col gap-4">
              <StepOptions
                label="Training location"
                columns={2}
                options={[
                  { value: "gym", label: "Gym", hint: "Full equipment.", icon: Building2 },
                  { value: "home", label: "Home", hint: "Minimal gear.", icon: Home },
                ]}
                value={training_location}
                onChange={(v) => setLocation(v as TrainingLocation)}
              />
              <StepOptions
                label="Units"
                columns={2}
                options={[
                  { value: "metric", label: "Kilograms", icon: Scale },
                  { value: "imperial", label: "Pounds", icon: Scale },
                ]}
                value={units}
                onChange={(v) => setUnits(v as "metric" | "imperial")}
              />
              <TimeChips times={preferred_training_times} onChange={setTimes} />
            </div>
          )}
          {current === "limitations" && (
            <div className="w-full">
              <label className="text-sm font-medium">Limitations (optional)</label>
              <textarea
                className="mt-2 h-28 w-full rounded-2xl border border-border bg-background p-3 text-sm leading-relaxed"
                value={injuries_limitations}
                onChange={(e) => setInjuries(e.target.value)}
                placeholder="Lower back, shoulder, etc."
              />
            </div>
          )}
          {current === "review" && (
            <dl className="grid w-full gap-0 overflow-hidden rounded-2xl border border-border bg-muted/20 text-sm divide-y divide-border">
              <ReviewRow label="Level" value={experienceLabel(experience_level)} />
              <ReviewRow label="Goal" value={goalLabel(goal)} />
              <ReviewRow label="Schedule" value={`${days_per_week}×${session_length_minutes}m`} />
              <ReviewRow label="Where" value={training_location === "gym" ? "Gym" : "Home"} />
            </dl>
          )}
        </div>

        <footer className="w-full shrink-0 border-t border-border px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div
            className={cn(
              "grid w-full gap-2",
              step > 0 ? "grid-cols-[minmax(5.5rem,auto)_1fr]" : "grid-cols-1",
            )}
          >
            {step > 0 ? (
              <button
                type="button"
                className="inline-flex w-full items-center justify-center gap-1 rounded-2xl border border-border py-3.5 text-sm font-medium"
                onClick={() => setStep((s) => s - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            ) : null}
            <button
              type="button"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground"
              onClick={() => {
                if (step < STEPS.length - 1) setStep((s) => s + 1);
                else void finish();
              }}
            >
              {step < STEPS.length - 1 ? "Continue" : submitting ? "Building…" : "Create plan"}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex w-full items-center justify-between gap-4 px-4 py-3.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function TimeChips({
  times,
  onChange,
}: {
  times: string[];
  onChange: (t: string[]) => void;
}) {
  return (
    <div className="w-full">
      <p className="text-sm font-medium text-muted-foreground">Reminder times</p>
      <div className="mt-2 grid w-full grid-cols-4 gap-2">
        {["06:30", "12:00", "18:00", "20:00"].map((t) => {
          const on = times.includes(t);
          return (
            <button
              key={t}
              type="button"
              onClick={() =>
                onChange(on ? times.filter((x) => x !== t) : [...times, t])
              }
              className={cn(
                "w-full rounded-xl border py-2.5 text-center text-xs font-semibold",
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background",
              )}
            >
              {formatTime12h(t)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ScheduleSlider({
  icon: Icon,
  label,
  value,
  min,
  max,
  step = 1,
  display,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="w-full rounded-2xl border border-border bg-muted/20 p-4">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-primary" aria-hidden />
        <label className="flex-1 text-sm font-medium">{label}</label>
        <span className="font-display text-lg font-semibold text-primary">{display}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-[var(--brand-lime)]"
      />
    </div>
  );
}

function StepOptions({
  label,
  options,
  value,
  onChange,
  columns = 1,
}: {
  label: string;
  options: {
    value: string;
    label: string;
    hint?: string;
    icon?: LucideIcon;
  }[];
  value: string;
  onChange: (v: string) => void;
  columns?: 1 | 2;
}) {
  const duo = columns === 2;

  return (
    <div className="w-full space-y-2.5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <div
        className={cn(
          "grid w-full gap-2.5",
          duo ? "grid-cols-2" : "grid-cols-1",
        )}
      >
        {options.map((o) => {
          const selected = value === o.value;
          const Icon = o.icon;
          return (
            <button
              key={o.value}
              type="button"
              onClick={() => onChange(o.value)}
              className={cn(
                "box-border flex w-full min-w-0 transition active:scale-[0.99]",
                duo
                  ? "min-h-[6.25rem] flex-col items-center justify-center gap-2 rounded-2xl border px-3 py-4 text-center"
                  : "flex-row items-center gap-3 rounded-2xl border px-4 py-3.5 text-left",
                selected
                  ? "border-primary bg-primary/12 ring-2 ring-primary/40"
                  : "border-border bg-background hover:border-primary/30",
              )}
            >
              {Icon ? (
                <span
                  className={cn(
                    "flex shrink-0 items-center justify-center rounded-xl",
                    duo ? "h-10 w-10" : "h-9 w-9",
                    selected ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
                  )}
                >
                  <Icon className="h-[1.125rem] w-[1.125rem]" aria-hidden />
                </span>
              ) : null}
              <span className={cn("min-w-0 w-full", duo && "flex flex-col items-center")}>
                <span className="block text-sm font-semibold leading-tight">{o.label}</span>
                {o.hint ? (
                  <span className="mt-1 block text-xs leading-snug text-muted-foreground">
                    {o.hint}
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}