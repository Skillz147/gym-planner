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
import { AUTH_ERROR_MESSAGE, GoogleButton } from "./ui/google-button";
import { ChipGroup, WEEKDAY_OPTIONS } from "./ui/chip-group";
import { pickTrainingWeekdays } from "@/lib/auto-schedule";
import {
  EQUIPMENT_ACCESS_LABELS,
  FOCUS_AREAS,
  FOCUS_LABELS,
  INJURY_AREAS,
  INJURY_LABELS,
  type EquipmentAccess,
  type FocusArea,
  type InjuryArea,
} from "@/lib/training/types";

const equipmentIcons: Record<EquipmentAccess, LucideIcon> = {
  full_gym: Building2,
  basic_gym: Dumbbell,
  dumbbells: Home,
  bodyweight: Sparkles,
};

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
  const { completeOnboarding, flags } = useApp();
  const [started, setStarted] = useState(false);
  const [authError, setAuthError] = useState("");
  const [step, setStep] = useState(0);
  const [experience_level, setLevel] = useState<ExperienceLevel>("beginner");
  const [goal, setGoal] = useState<Goal>("general_fitness");
  const [days_per_week, setDays] = useState(3);
  const [session_length_minutes, setLength] = useState(45);
  const [preferred_training_times, setTimes] = useState<string[]>(["18:00"]);
  const [training_days, setTrainingDays] = useState<number[]>(() => pickTrainingWeekdays(3));
  const [equipment_access, setEquipment] = useState<EquipmentAccess>("full_gym");
  const training_location: TrainingLocation =
    equipment_access === "full_gym" || equipment_access === "basic_gym" ? "gym" : "home";
  const [injuries_limitations, setInjuries] = useState("");
  const [injury_areas, setInjuryAreas] = useState<InjuryArea[]>([]);
  const [focus_areas, setFocusAreas] = useState<FocusArea[]>([]);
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
      equipment_access,
      injury_areas,
      focus_areas,
      training_days,
    });
    setSubmitting(false);
    onDone();
  }

  return (
    <div className="gp-sheet-root">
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

      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-[calc(var(--sat)+0.75rem)]">
        <GymPlannerLogo
          size="sm"
          variant="color"
          className="drop-shadow-sm"
          wordmarkClassName="text-white"
        />
        {started ? (
          <span className="rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
            {step + 1} / {STEPS.length}
          </span>
        ) : null}
      </header>

      {/* Bottom sheet: height = content only, grows from the bottom */}
      <section
        className="gp-sheet-panel"
      >
        <div className="mx-auto mt-2.5 h-1 w-12 shrink-0 rounded-full bg-muted-foreground/30" aria-hidden />

        {!started ? (
          <div className="min-h-0 w-full overflow-y-auto overscroll-contain px-5 pb-5 pt-3">
            <div className="animate-step-in mb-5 w-full">
              <h1 className="font-display text-2xl font-bold leading-snug tracking-tight">
                Your program starts here
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Already have an account? Continue with Google and pick up where
                you left off — no need to set everything up again.
              </p>
            </div>

            <div className="flex w-full flex-col gap-3">
              {flags.supabase ? (
                <>
                  <GoogleButton
                    onError={(message) =>
                      setAuthError(message || AUTH_ERROR_MESSAGE)
                    }
                  />
                  {authError ? (
                    <p className="text-center text-xs text-red-400">{authError}</p>
                  ) : null}
                  <div className="flex items-center gap-3 py-0.5">
                    <span className="h-px flex-1 bg-border" aria-hidden />
                    <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                      or
                    </span>
                    <span className="h-px flex-1 bg-border" aria-hidden />
                  </div>
                </>
              ) : null}

              <button
                type="button"
                onClick={() => setStarted(true)}
                className="w-full rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground"
              >
                Start new program
              </button>
            </div>
          </div>
        ) : (
        <>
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
                onChange={(n) => {
                  setDays(n);
                  setTrainingDays(pickTrainingWeekdays(n));
                }}
              />
              <ChipGroup
                label="Which days work best?"
                columns={7}
                options={WEEKDAY_OPTIONS.map((d) => ({ value: d.value, label: d.label.slice(0, 2) }))}
                value={training_days}
                onChange={(next) => {
                  if (!next.length) return;
                  setTrainingDays(next);
                  setDays(Math.min(6, next.length));
                }}
              />
              <ScheduleSlider
                icon={Dumbbell}
                label="Session length"
                value={session_length_minutes}
                min={20}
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
                label="What can you train with?"
                columns={2}
                options={(Object.keys(EQUIPMENT_ACCESS_LABELS) as EquipmentAccess[]).map((v) => ({
                  value: v,
                  label: EQUIPMENT_ACCESS_LABELS[v].label,
                  hint: EQUIPMENT_ACCESS_LABELS[v].hint,
                  icon: equipmentIcons[v],
                }))}
                value={equipment_access}
                onChange={(v) => setEquipment(v as EquipmentAccess)}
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
            <div className="flex w-full flex-col gap-4">
              <ChipGroup
                label="Anything that hurts or needs care?"
                hint="Your trainer will pick joint-friendly moves."
                options={INJURY_AREAS.map((v) => ({ value: v, label: INJURY_LABELS[v] }))}
                value={injury_areas}
                onChange={setInjuryAreas}
              />
              <textarea
                className="h-20 w-full rounded-2xl border border-border bg-background p-3 text-sm leading-relaxed"
                value={injuries_limitations}
                onChange={(e) => setInjuries(e.target.value)}
                placeholder="Anything else? e.g. old ACL surgery, no jumping"
              />
              <ChipGroup
                label="Want to prioritise anything? (up to 2)"
                options={FOCUS_AREAS.map((v) => ({ value: v, label: FOCUS_LABELS[v] }))}
                value={focus_areas}
                max={2}
                onChange={setFocusAreas}
              />
            </div>
          )}
          {current === "review" && (
            <dl className="grid w-full gap-0 overflow-hidden rounded-2xl border border-border bg-muted/20 text-sm divide-y divide-border">
              <ReviewRow label="Level" value={experienceLabel(experience_level)} />
              <ReviewRow label="Goal" value={goalLabel(goal)} />
              <ReviewRow label="Schedule" value={`${days_per_week}×${session_length_minutes}m`} />
              <ReviewRow
                label="Days"
                value={WEEKDAY_OPTIONS.filter((d) => training_days.includes(d.value))
                  .map((d) => d.label)
                  .join(" · ")}
              />
              <ReviewRow label="Equipment" value={EQUIPMENT_ACCESS_LABELS[equipment_access].label} />
              {injury_areas.length > 0 && (
                <ReviewRow
                  label="Go easy on"
                  value={injury_areas.map((a) => INJURY_LABELS[a]).join(", ")}
                />
              )}
              {focus_areas.length > 0 && (
                <ReviewRow
                  label="Focus"
                  value={focus_areas.map((a) => FOCUS_LABELS[a]).join(", ")}
                />
              )}
            </dl>
          )}
        </div>

        <footer className="w-full shrink-0 border-t border-border px-5 py-3 pb-[calc(var(--sab)+0.75rem)]">
          <div className="grid w-full grid-cols-[minmax(5.5rem,auto)_1fr] gap-2">
            <button
              type="button"
              className="inline-flex w-full items-center justify-center gap-1 rounded-2xl border border-border py-3.5 text-sm font-medium"
              onClick={() => {
                if (step > 0) setStep((s) => s - 1);
                else setStarted(false);
              }}
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </button>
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
        </>
        )}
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
      <p className="text-sm font-medium text-muted-foreground">Usual training time</p>
      <div className="mt-2 grid w-full grid-cols-4 gap-2">
        {["06:30", "12:00", "18:00", "20:00"].map((t) => {
          const on = times[0] === t;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={on}
              onClick={() => onChange([t])}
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