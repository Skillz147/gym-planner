"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { GymPlannerLogo } from "./brand/gym-planner-logo";
import type { ExperienceLevel, Goal, TrainingLocation } from "@/types/database";
import { goalLabel, experienceLabel } from "@/lib/plan-generator";
import { useApp } from "./providers/app-provider";
import { cn } from "@/lib/utils";

const STEPS = [
  "experience",
  "goal",
  "schedule",
  "preferences",
  "limitations",
  "review",
] as const;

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
    <div className="mx-auto max-w-lg px-4 py-8">
      <div className="mb-8 space-y-4">
        <GymPlannerLogo size="lg" variant="color" />
        <h1 className="text-xl font-bold tracking-tight">Set up your plan</h1>
      </div>
      <p className="mb-6 text-sm text-muted-foreground">
        Step {step + 1} of {STEPS.length}
      </p>

      {current === "experience" && (
        <StepOptions
          label="How much lifting experience do you have?"
          options={(["beginner", "intermediate", "advanced"] as const).map((v) => ({
            value: v,
            label: experienceLabel(v),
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
          ).map((v) => ({ value: v, label: goalLabel(v) }))}
          value={goal}
          onChange={(v) => setGoal(v as Goal)}
        />
      )}
      {current === "schedule" && (
        <div className="space-y-4">
          <label className="block text-sm font-medium">Days per week</label>
          <input
            type="range"
            min={1}
            max={6}
            value={days_per_week}
            onChange={(e) => setDays(Number(e.target.value))}
            className="w-full"
          />
          <p className="text-sm text-muted-foreground">{days_per_week} days</p>
          <label className="block text-sm font-medium">Session length (minutes)</label>
          <input
            type="range"
            min={30}
            max={90}
            step={5}
            value={session_length_minutes}
            onChange={(e) => setLength(Number(e.target.value))}
            className="w-full"
          />
          <p className="text-sm text-muted-foreground">{session_length_minutes} min</p>
        </div>
      )}
      {current === "preferences" && (
        <div className="space-y-4">
          <StepOptions
            label="Where do you train?"
            options={[
              { value: "gym", label: "Commercial gym" },
              { value: "home", label: "Home" },
            ]}
            value={training_location}
            onChange={(v) => setLocation(v as TrainingLocation)}
          />
          <StepOptions
            label="Units"
            options={[
              { value: "metric", label: "Metric (kg)" },
              { value: "imperial", label: "Imperial (lb)" },
            ]}
            value={units}
            onChange={(v) => setUnits(v as "metric" | "imperial")}
          />
          <div>
            <label className="text-sm font-medium">Preferred times (tap to toggle)</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {["05:30", "06:30", "12:00", "17:30", "18:00", "20:00"].map((t) => {
                const on = preferred_training_times.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      setTimes((prev) =>
                        on ? prev.filter((x) => x !== t) : [...prev, t],
                      )
                    }
                    className={cn(
                      "rounded-full px-3 py-1 text-sm border",
                      on
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border",
                    )}
                  >
                    {t}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {current === "limitations" && (
        <div>
          <label className="text-sm font-medium">Injuries or limitations (optional)</label>
          <textarea
            className="mt-2 w-full rounded-xl border border-border bg-background p-3 text-sm"
            rows={4}
            value={injuries_limitations}
            onChange={(e) => setInjuries(e.target.value)}
            placeholder="e.g. sensitive lower back, no overhead pressing"
          />
        </div>
      )}
      {current === "review" && (
        <div className="space-y-2 rounded-2xl border border-border p-4 text-sm">
          <p>
            <strong>Level:</strong> {experienceLabel(experience_level)}
          </p>
          <p>
            <strong>Goal:</strong> {goalLabel(goal)}
          </p>
          <p>
            <strong>Schedule:</strong> {days_per_week}×{session_length_minutes} min
          </p>
          <p>
            <strong>Location:</strong> {training_location}
          </p>
        </div>
      )}

      <div className="mt-8 flex gap-3">
        {step > 0 && (
          <button
            type="button"
            className="rounded-xl border border-border px-4 py-2 text-sm"
            onClick={() => setStep((s) => s - 1)}
          >
            Back
          </button>
        )}
        <button
          type="button"
          disabled={submitting}
          className="ml-auto inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground"
          onClick={() => {
            if (step < STEPS.length - 1) setStep((s) => s + 1);
            else void finish();
          }}
        >
          {step < STEPS.length - 1 ? "Continue" : submitting ? "Building…" : "Create plan"}
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function StepOptions({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">{label}</p>
      <div className="grid gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={cn(
              "rounded-xl border px-4 py-3 text-left text-sm transition",
              value === o.value
                ? "border-primary bg-primary/10"
                : "border-border hover:bg-muted/50",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
