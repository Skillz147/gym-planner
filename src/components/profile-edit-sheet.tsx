"use client";

import { useEffect, useState, useTransition } from "react";
import { X } from "lucide-react";
import {
  SEX_OPTIONS,
  clampAge,
  clampHeightCm,
  clampWeightKg,
  cmToFeetInches,
  feetInchesToCm,
  kgToLb,
  lbToKg,
} from "@/lib/body-metrics";
import {
  DEFAULT_TRAINER_NAME,
  resolveTrainerName,
  type BuddyAthleteProfile,
} from "@/lib/buddy-intro";
import { COUNTRY_OPTIONS } from "@/lib/countries";
import { saveBuddyProfile, updateGuestProfile } from "@/lib/guest/repository";
import type { GuestProfile } from "@/lib/guest/types";
import { goalLabel } from "@/lib/plan-generator";
import type {
  BiologicalSex,
  Goal,
  TrainingLocation,
  Units,
} from "@/types/database";
import { cn } from "@/lib/utils";

const GOALS: Goal[] = [
  "general_fitness",
  "fat_loss",
  "muscle",
  "strength",
];

export function ProfileEditSheet({
  open,
  onClose,
  profile,
  buddyProfile,
  onRefresh,
}: {
  open: boolean;
  onClose: () => void;
  profile: GuestProfile;
  buddyProfile: BuddyAthleteProfile;
  onRefresh: () => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const [units, setUnits] = useState<Units>(profile.units);
  const [trainerName, setTrainerName] = useState(DEFAULT_TRAINER_NAME);
  const [countryCode, setCountryCode] = useState(profile.country_code ?? "NG");
  const [goal, setGoal] = useState<Goal>(profile.goal ?? "general_fitness");
  const [daysPerWeek, setDaysPerWeek] = useState(profile.days_per_week ?? 3);
  const [location, setLocation] = useState<TrainingLocation>(
    profile.training_location ?? "gym",
  );
  const [heightCm, setHeightCm] = useState("");
  const [heightFt, setHeightFt] = useState("5");
  const [heightIn, setHeightIn] = useState("8");
  const [weightInput, setWeightInput] = useState("");
  const [ageInput, setAgeInput] = useState("");
  const [sex, setSex] = useState<BiologicalSex | "">("");
  const [injuries, setInjuries] = useState("");

  useEffect(() => {
    if (!open) return;
    setUnits(profile.units);
    setTrainerName(resolveTrainerName(buddyProfile));
    setCountryCode(profile.country_code ?? "NG");
    setGoal(profile.goal ?? "general_fitness");
    setDaysPerWeek(profile.days_per_week ?? 3);
    setLocation(profile.training_location ?? "gym");
    setHeightCm(
      profile.height_cm != null ? String(Math.round(profile.height_cm)) : "",
    );
    const parts = profile.height_cm
      ? cmToFeetInches(profile.height_cm)
      : { feet: 5, inches: 8 };
    setHeightFt(String(parts.feet));
    setHeightIn(String(parts.inches));
    setWeightInput(
      profile.weight_kg == null
        ? ""
        : profile.units === "imperial"
          ? String(Math.round(kgToLb(profile.weight_kg)))
          : String(Math.round(profile.weight_kg * 10) / 10),
    );
    setAgeInput(profile.age_years != null ? String(profile.age_years) : "");
    setSex(profile.sex ?? "");
    setInjuries(profile.injuries_limitations ?? "");
  }, [open, profile, buddyProfile]);

  if (!open) return null;

  function save() {
    startTransition(async () => {
      const nextHeight =
        units === "imperial"
          ? clampHeightCm(
              feetInchesToCm(Number(heightFt) || 0, Number(heightIn) || 0),
            )
          : clampHeightCm(heightCm === "" ? null : Number(heightCm));
      const rawWeight = weightInput === "" ? null : Number(weightInput);
      const nextWeight =
        units === "imperial"
          ? clampWeightKg(rawWeight == null ? null : lbToKg(rawWeight))
          : clampWeightKg(rawWeight);

      const nextTrainer =
        trainerName.trim().slice(0, 24) || DEFAULT_TRAINER_NAME;

      await updateGuestProfile({
        units,
        country_code: countryCode || null,
        goal,
        days_per_week: daysPerWeek,
        training_location: location,
        height_cm: nextHeight,
        weight_kg: nextWeight,
        age_years: clampAge(ageInput === "" ? null : Number(ageInput)),
        sex: sex || null,
        injuries_limitations: injuries.trim() || null,
      });
      await saveBuddyProfile({
        ...buddyProfile,
        trainer_name: nextTrainer,
      });
      await onRefresh();
      onClose();
    });
  }

  return (
    <div className="fixed inset-0 z-50 mx-auto w-full max-w-lg">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label="Close"
        onClick={onClose}
      />
      <section className="absolute inset-x-0 bottom-0 z-20 flex max-h-[min(88dvh,100%)] w-full flex-col rounded-t-[1.75rem] bg-card shadow-[0_-18px_50px_rgba(0,0,0,0.55)]">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <div>
            <p className="font-display text-xl font-bold tracking-tight">
              Update profile
            </p>
            <p className="text-xs text-muted-foreground">
              Country, purpose, and body — changes rebuild your plan
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
          <label className="block text-sm">
            Trainer name
            <input
              className="mt-1 w-full rounded-2xl border border-border bg-background px-3 py-2 text-base"
              placeholder={DEFAULT_TRAINER_NAME}
              maxLength={24}
              value={trainerName}
              onChange={(e) => setTrainerName(e.target.value)}
            />
          </label>

          <label className="block text-sm">
            Country
            <select
              className="mt-1 w-full rounded-2xl border border-border bg-background px-3 py-2 text-base"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
            >
              {COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-muted-foreground">
              Used for local diet foods (e.g. Nigeria ≠ US groceries)
            </span>
          </label>

          <div>
            <p className="text-sm">Training purpose</p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {GOALS.map((g) => (
                <button
                  key={g}
                  type="button"
                  disabled={pending}
                  onClick={() => setGoal(g)}
                  className={cn(
                    "rounded-xl px-2 py-2 text-xs font-semibold",
                    goal === g
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-muted-foreground",
                  )}
                >
                  {goalLabel(g)}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Changing this rebuilds your plan and schedule
            </p>
          </div>

          <div>
            <p className="text-sm">Days / week · {daysPerWeek}</p>
            <input
              type="range"
              min={2}
              max={6}
              value={daysPerWeek}
              onChange={(e) => setDaysPerWeek(Number(e.target.value))}
              className="mt-2 w-full accent-primary"
            />
          </div>

          <div className="flex gap-2">
            {(["gym", "home"] as const).map((loc) => (
              <button
                key={loc}
                type="button"
                disabled={pending}
                onClick={() => setLocation(loc)}
                className={cn(
                  "flex-1 rounded-xl py-2 text-xs font-semibold capitalize",
                  location === loc
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-muted-foreground",
                )}
              >
                {loc}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            {(["metric", "imperial"] as const).map((u) => (
              <button
                key={u}
                type="button"
                disabled={pending}
                onClick={() => setUnits(u)}
                className={cn(
                  "flex-1 rounded-xl py-2 text-xs font-semibold",
                  units === u
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-background text-muted-foreground",
                )}
              >
                {u === "metric" ? "Metric" : "Imperial"}
              </button>
            ))}
          </div>

          {units === "metric" ? (
            <label className="block text-sm">
              Height (cm)
              <input
                type="number"
                inputMode="decimal"
                min={90}
                max={250}
                className="mt-1 w-full rounded-2xl border border-border bg-background px-3 py-2 text-base"
                placeholder="175"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
            </label>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-sm">
                Height (ft)
                <input
                  type="number"
                  inputMode="numeric"
                  min={3}
                  max={8}
                  className="mt-1 w-full rounded-2xl border border-border bg-background px-3 py-2 text-base"
                  value={heightFt}
                  onChange={(e) => setHeightFt(e.target.value)}
                />
              </label>
              <label className="block text-sm">
                Height (in)
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={11}
                  className="mt-1 w-full rounded-2xl border border-border bg-background px-3 py-2 text-base"
                  value={heightIn}
                  onChange={(e) => setHeightIn(e.target.value)}
                />
              </label>
            </div>
          )}

          <label className="block text-sm">
            Weight ({units === "imperial" ? "lb" : "kg"})
            <input
              type="number"
              inputMode="decimal"
              className="mt-1 w-full rounded-2xl border border-border bg-background px-3 py-2 text-base"
              placeholder={units === "imperial" ? "165" : "75"}
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm">
              Age
              <input
                type="number"
                inputMode="numeric"
                min={13}
                max={100}
                className="mt-1 w-full rounded-2xl border border-border bg-background px-3 py-2 text-base"
                placeholder="28"
                value={ageInput}
                onChange={(e) => setAgeInput(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Sex
              <select
                className="mt-1 w-full rounded-2xl border border-border bg-background px-3 py-2 text-base"
                value={sex}
                onChange={(e) => setSex(e.target.value as BiologicalSex | "")}
              >
                <option value="">Not set</option>
                {SEX_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-sm">
            Injuries / limits
            <textarea
              rows={3}
              className="mt-1 w-full resize-none rounded-2xl border border-border bg-background px-3 py-2 text-base"
              placeholder="e.g. left knee, avoid overhead pressing"
              value={injuries}
              onChange={(e) => setInjuries(e.target.value)}
            />
          </label>

          <button
            type="button"
            disabled={pending}
            onClick={save}
            className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
      </section>
    </div>
  );
}
