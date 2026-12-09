"use client";

import Image from "next/image";
import { dicebearAvatarUrl } from "@/lib/avatar";
import { formatHeight, formatWeight } from "@/lib/body-metrics";
import { countryLabel } from "@/lib/countries";
import type { BuddyAthleteProfile } from "@/lib/buddy-intro";
import type {
  GuestCheckInState,
  GuestJourneySync,
  GuestPlan,
  GuestProfile,
  GuestWorkoutSession,
} from "@/lib/guest/types";
import { buildTrainingJourney } from "@/lib/training-journey";
import { cn } from "@/lib/utils";

export function ProfileSummaryCard({
  profile,
  buddyProfile,
  checkIn,
  workouts,
  plan,
  journeySync,
  syncedEmail,
  className,
  onAdvanceLevel,
}: {
  profile: GuestProfile;
  buddyProfile?: BuddyAthleteProfile | null;
  checkIn: GuestCheckInState;
  workouts: GuestWorkoutSession[];
  plan: GuestPlan | null;
  journeySync?: GuestJourneySync | null;
  syncedEmail?: string | null;
  className?: string;
  onAdvanceLevel?: () => void;
}) {
  const name =
    buddyProfile?.preferred_name?.trim() || profile.display_name || "Athlete";
  const avatarSrc = dicebearAvatarUrl(name, { size: 160 });
  const journey = buildTrainingJourney({
    profile,
    buddyProfile,
    checkIn,
    workouts,
    plan,
    timezone: profile.timezone,
    journeySync,
  });

  const stats: { label: string; value: string }[] = [
    {
      label: "Height",
      value: formatHeight(profile.height_cm, profile.units),
    },
    {
      label: "Weight",
      value: formatWeight(profile.weight_kg, profile.units),
    },
    {
      label: "Age",
      value: profile.age_years != null ? String(profile.age_years) : "—",
    },
    {
      label: "Days / wk",
      value: profile.days_per_week != null ? String(profile.days_per_week) : "—",
    },
  ];

  return (
    <section
      className={cn(
        "overflow-hidden rounded-3xl border border-border bg-card",
        className,
      )}
    >
      <div className="relative px-4 pb-4 pt-5">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-primary/15 to-transparent"
          aria-hidden
        />

        <div className="relative flex items-start gap-3.5">
          <div className="relative shrink-0">
            <div className="overflow-hidden rounded-2xl border border-border bg-muted ring-2 ring-primary/25">
              <Image
                src={avatarSrc}
                alt=""
                width={72}
                height={72}
                className="h-[72px] w-[72px] object-cover"
                unoptimized
              />
            </div>
          </div>

          <div className="min-w-0 flex-1 pt-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-primary">
              Athlete
            </p>
            <h3 className="mt-0.5 truncate font-display text-2xl font-bold tracking-tight">
              {name}
            </h3>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Chip tone="primary">{journey.goalLabel}</Chip>
              <Chip tone="level">{journey.levelLabel}</Chip>
              <Chip>{journey.placeLabel}</Chip>
              <Chip>{countryLabel(profile.country_code)}</Chip>
              <Chip>{journey.coachLabel}</Chip>
            </div>
          </div>
        </div>

        <div className="relative mt-4 rounded-2xl border border-border/80 bg-muted/40 px-3 py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Training journey
            </p>
            <p className="text-[10px] font-semibold text-primary">
              {journey.phaseLabel}
            </p>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${journey.progressPct}%` }}
            />
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {journey.coachLine}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
            <span>{journey.workoutsLogged} sessions</span>
            <span>
              {journey.checkInStreak > 0
                ? `${journey.checkInStreak}-day streak`
                : "No active streak"}
            </span>
            <span>{journey.strongSetRate}% top-rep sets</span>
            <span>{journey.effectiveDaysPerWeek}×/week booked</span>
            {(journey.setBonus > 0 || journey.repsBonus > 0) && (
              <span>
                +{journey.setBonus} sets · +{journey.repsBonus} reps
              </span>
            )}
          </div>
          {journey.readyToLevelUp && journey.nextLevel && onAdvanceLevel ? (
            <button
              type="button"
              onClick={onAdvanceLevel}
              className="mt-3 w-full rounded-xl bg-primary py-2 text-xs font-semibold text-primary-foreground"
            >
              Advance to {journey.nextLevel}
            </button>
          ) : null}
        </div>

        <dl className="relative mt-3 grid grid-cols-4 gap-2">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl bg-muted/60 px-2 py-2.5 text-center"
            >
              <dt className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                {s.label}
              </dt>
              <dd className="mt-1 truncate text-xs font-semibold tabular-nums">
                {s.value}
              </dd>
            </div>
          ))}
        </dl>

        {profile.injuries_limitations ? (
          <p className="relative mt-3 line-clamp-2 rounded-2xl bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Limits · </span>
            {profile.injuries_limitations}
          </p>
        ) : null}

        <p className="relative mt-3 text-[11px] text-muted-foreground">
          {syncedEmail
            ? `Synced as ${syncedEmail}`
            : "Saved on this device only"}
        </p>
      </div>
    </section>
  );
}

function Chip({
  children,
  tone = "default",
}: {
  children: React.ReactNode;
  tone?: "default" | "primary" | "level";
}) {
  return (
    <span
      className={cn(
        "rounded-lg px-2 py-1 text-[10px] font-semibold tracking-wide",
        tone === "primary" && "bg-primary/15 text-primary",
        tone === "level" && "bg-foreground/90 text-background",
        tone === "default" && "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}
