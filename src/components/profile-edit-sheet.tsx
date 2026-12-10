"use client";

import { useEffect, useState, useTransition } from "react";
import { UserRound } from "lucide-react";
import { SheetFrame } from "./sheet-frame";
import { SheetHeader } from "./sheet-header";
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
import { ChipGroup, WEEKDAY_OPTIONS } from "./ui/chip-group";
import { pickTrainingWeekdays } from "@/lib/auto-schedule";
import { formatTime12h } from "@/lib/timezone";
import {
  EQUIPMENT_ACCESS,
  EQUIPMENT_ACCESS_LABELS,
  FOCUS_AREAS,
  FOCUS_LABELS,
  INJURY_AREAS,
  INJURY_LABELS,
  SPLITS,
  SPLIT_LABELS,
  type EquipmentAccess,
  type FocusArea,
  type InjuryArea,
  type SplitPreference,
} from "@/lib/training/types";
import type { ExperienceLevel } from "@/types/database";

const LEVELS: { value: ExperienceLevel; label: string }[] = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
];
const TIMES = ["06:00", "07:00", "12:00", "17:00", "18:00", "19:00", "20:00"];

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
  const [level, setLevel] = useState<ExperienceLevel>(profile.experience_level ?? "beginner");
  const [trainingDays, setTrainingDays] = useState<number[]>([]);
  const [sessionLength, setSessionLength] = useState(profile.session_length_minutes ?? 45);
  const [equipment, setEquipment] = useState<EquipmentAccess>("full_gym");
  const [split, setSplit] = useState<SplitPreference>("auto");
  const [focus, setFocus] = useState<FocusArea[]>([]);
  const [injuryAreas, setInjuryAreas] = useState<InjuryArea[]>([]);
  const [trainTime, setTrainTime] = useState("18:00");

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
    setLevel(profile.experience_level ?? "beginner");
    setTrainingDays(
      profile.training_days?.length
        ? profile.training_days
        : pickTrainingWeekdays(profile.days_per_week ?? 3),
    );
    setSessionLength(profile.session_length_minutes ?? 45);
    setEquipment(
      profile.equipment_access ??
        (profile.training_location === "home" ? "dumbbells" : "full_gym"),
    );
    setSplit(profile.preferred_split ?? "auto");
    setFocus(profile.focus_areas ?? []);
    setInjuryAreas(profile.injury_areas ?? []);
    setTrainTime(profile.preferred_training_times?.[0] ?? "18:00");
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
        experience_level: level,
        training_days: trainingDays,
        session_length_minutes: sessionLength,
        equipment_access: equipment,
        preferred_split: split,
        focus_areas: focus,
        injury_areas: injuryAreas,
        preferred_training_times: [trainTime],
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
    <SheetFrame open={open} onClose={onClose}>
        <SheetHeader
          icon={UserRound}
          eyebrow="Athlete"
          title="Update profile"
          subtitle="How you train, what you have, and your body — your trainer re-plans around it."
          onClose={onClose}
        />

        <div className="space-y-3 overflow-y-auto px-5 pb-[calc(var(--sab)+0.75rem)] pt-3">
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

          <ChipGroup
            label="Experience"
            columns={3}
            multiple={false}
            options={LEVELS}
            value={[level]}
            onChange={(v) => setLevel(v[0] ?? level)}
          />

          <div>
            <p className="text-sm">Days / week · {daysPerWeek}</p>
            <input
              type="range"
              min={2}
              max={6}
              value={daysPerWeek}
              onChange={(e) => {
                const n = Number(e.target.value);
                setDaysPerWeek(n);
                setTrainingDays(pickTrainingWeekdays(n));
              }}
              className="mt-2 w-full accent-primary"
            />
          </div>

          <ChipGroup
            label="Training days"
            columns={7}
            options={WEEKDAY_OPTIONS.map((d) => ({ value: d.value, label: d.label.slice(0, 2) }))}
            value={trainingDays}
            onChange={(next) => {
              if (!next.length) return;
              setTrainingDays(next);
              setDaysPerWeek(Math.max(2, Math.min(6, next.length)));
            }}
          />

          <ChipGroup
            label="Usual time"
            columns={4}
            multiple={false}
            options={TIMES.map((t) => ({ value: t, label: formatTime12h(t) }))}
            value={[trainTime]}
            onChange={(v) => setTrainTime(v[0] ?? trainTime)}
          />

          <div>
            <p className="text-sm">Session length · {sessionLength} min</p>
            <input
              type="range"
              min={20}
              max={90}
              step={5}
              value={sessionLength}
              onChange={(e) => setSessionLength(Number(e.target.value))}
              className="mt-2 w-full accent-primary"
            />
          </div>

          <ChipGroup
            label="Equipment"
            columns={2}
            multiple={false}
            options={EQUIPMENT_ACCESS.map((v) => ({ value: v, label: EQUIPMENT_ACCESS_LABELS[v].label }))}
            value={[equipment]}
            onChange={(v) => {
              const next = v[0] ?? equipment;
              setEquipment(next);
              setLocation(next === "full_gym" || next === "basic_gym" ? "gym" : "home");
            }}
          />

          <ChipGroup
            label="Split"
            columns={2}
            multiple={false}
            options={SPLITS.map((v) => ({ value: v, label: SPLIT_LABELS[v] }))}
            value={[split]}
            onChange={(v) => setSplit(v[0] ?? split)}
          />

          <ChipGroup
            label="Focus areas (up to 2)"
            options={FOCUS_AREAS.map((v) => ({ value: v, label: FOCUS_LABELS[v] }))}
            value={focus}
            max={2}
            onChange={setFocus}
          />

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

          <ChipGroup
            label="Go easy on"
            options={INJURY_AREAS.map((v) => ({ value: v, label: INJURY_LABELS[v] }))}
            value={injuryAreas}
            onChange={setInjuryAreas}
          />

          <label className="block text-sm">
            Other notes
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
    </SheetFrame>
  );
}
