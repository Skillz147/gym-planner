"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Droplets,
  Dumbbell,
  Lightbulb,
  RefreshCw,
  ShoppingBasket,
  UtensilsCrossed,
} from "lucide-react";
import { ensureWeeklyDiet, setDietPreferences } from "@/lib/guest/repository";
import { requestDietPlan, shouldPersonalise } from "@/lib/nutrition/client";
import {
  DIET_PREFERENCES,
  DIET_PREFERENCE_LABELS,
  type DietPreference,
} from "@/lib/nutrition/types";
import { goalLabel } from "@/lib/plan-generator";
import type { GuestDietPlan, GuestProfile } from "@/lib/guest/types";
import { cn } from "@/lib/utils";
import { SheetFrame } from "./sheet-frame";
import { SheetHeader } from "./sheet-header";

function fmt(n: number | undefined): string {
  return typeof n === "number" ? n.toLocaleString() : "–";
}

export function DietSheet({
  open,
  onClose,
  profile,
  dietPlan,
  preferences,
  onRefresh,
}: {
  open: boolean;
  onClose: () => void;
  profile: GuestProfile;
  dietPlan: GuestDietPlan | null;
  preferences: DietPreference[];
  onRefresh: () => Promise<void>;
}) {
  // undefined = default to the first day; null = all collapsed.
  const [openDayChoice, setOpenDay] = useState<string | null | undefined>(undefined);
  const openDay =
    openDayChoice === undefined ||
    (openDayChoice && !dietPlan?.days.some((d) => d.id === openDayChoice))
      ? (dietPlan?.days[0]?.id ?? null)
      : openDayChoice;
  const [ensuring, setEnsuring] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const planningRef = useRef(false);

  const plan = useCallback(
    async (opts?: { fresh?: boolean; quiet?: boolean }) => {
      if (planningRef.current) return;
      planningRef.current = true;
      setPlanning(true);
      setNotice(null);
      try {
        const next = await requestDietPlan({ fresh: opts?.fresh });
        if (next) await onRefresh();
        else if (!opts?.quiet)
          setNotice("Couldn’t plan new meals right now — showing your saved plan.");
      } finally {
        planningRef.current = false;
        setPlanning(false);
      }
    },
    [onRefresh],
  );

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void (async () => {
      setEnsuring(true);
      try {
        const store = await ensureWeeklyDiet(false);
        if (cancelled) return;
        await onRefresh();
        if (
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          const { enableOnDeviceReminders } = await import("@/lib/buddy-client");
          void enableOnDeviceReminders();
        }
        if (!cancelled && shouldPersonalise(store.dietPlan)) {
          void plan({ quiet: true });
        }
      } finally {
        if (!cancelled) setEnsuring(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function togglePreference(pref: DietPreference) {
    const next = preferences.includes(pref)
      ? preferences.filter((p) => p !== pref)
      : [...preferences, pref];
    await setDietPreferences(next);
    await ensureWeeklyDiet(false);
    await onRefresh();
    void plan({ fresh: true, quiet: true });
  }

  const goal = profile.goal ? goalLabel(profile.goal) : "General fitness";
  const targets = dietPlan?.targets;

  return (
    <SheetFrame open={open} onClose={onClose}>
      <SheetHeader
        icon={UtensilsCrossed}
        eyebrow="Meal plan"
        title="Weekly diet"
        subtitle="Built around your goal, your body and local foods."
        meta={[
          goal,
          ...(dietPlan?.weekKey ? [dietPlan.weekKey] : []),
          ...(dietPlan?.source === "ai" ? ["Coach-planned"] : []),
        ]}
        onClose={onClose}
      />

      <div className="gp-sheet-body space-y-3 overflow-y-auto px-5 pb-[calc(var(--sab)+0.75rem)] pt-3 md:px-6 md:pb-6">
        {targets ? (
          <section className="rounded-2xl border border-border bg-background/70 px-3.5 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              Daily targets
            </p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {(
                [
                  ["Calories", fmt(targets.kcal), "kcal"],
                  ["Protein", fmt(targets.protein_g), "g"],
                  ["Carbs", fmt(targets.carbs_g), "g"],
                  ["Fat", fmt(targets.fat_g), "g"],
                ] as const
              ).map(([label, value, unit]) => (
                <div
                  key={label}
                  className="rounded-xl border border-border bg-background px-1.5 py-2 text-center"
                >
                  <p className="font-display text-lg font-bold leading-tight tabular-nums">
                    {value}
                    <span className="ml-0.5 text-[10px] font-semibold text-muted-foreground">
                      {unit}
                    </span>
                  </p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                    {label}
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Droplets className="h-3.5 w-3.5 text-primary" aria-hidden />
              Water ~{targets.water_l} L · Fibre ~{targets.fiber_g} g · Maintenance ~
              {fmt(targets.tdee)} kcal
            </p>
            {!targets.personalised ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Add your height, weight and age in your profile for sharper numbers.
              </p>
            ) : null}
          </section>
        ) : null}

        <section className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {DIET_PREFERENCES.map((pref) => {
              const on = preferences.includes(pref);
              return (
                <button
                  key={pref}
                  type="button"
                  disabled={planning}
                  onClick={() => void togglePreference(pref)}
                  aria-pressed={on}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold disabled:opacity-60",
                    on
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-background text-muted-foreground",
                  )}
                >
                  {DIET_PREFERENCE_LABELS[pref]}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={planning || !dietPlan}
            onClick={() => void plan({ fresh: true })}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-primary/40 bg-primary/10 py-2.5 text-sm font-semibold text-primary disabled:opacity-60"
          >
            <RefreshCw className={cn("h-4 w-4", planning && "animate-spin")} aria-hidden />
            {planning ? "Planning your week…" : "New meal plan"}
          </button>
          {notice ? <p className="text-xs text-muted-foreground">{notice}</p> : null}
        </section>

        {ensuring && !dietPlan ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Building this week’s meals…
          </p>
        ) : dietPlan ? (
          <ul className="gp-diet-days space-y-2 md:space-y-0">
            {dietPlan.days.map((day) => {
              const isOpen = openDay === day.id;
              return (
                <li
                  key={day.id}
                  className={cn(
                    "overflow-hidden rounded-2xl border bg-background/70",
                    isOpen ? "border-primary/40" : "border-border",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setOpenDay(isOpen ? null : day.id)}
                    className="gp-diet-day-toggle flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left md:cursor-default"
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-sm font-semibold">
                        {day.label}
                        {day.training ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                            <Dumbbell className="h-3 w-3" aria-hidden />
                            Training
                          </span>
                        ) : null}
                      </span>
                      {day.totals ? (
                        <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
                          {fmt(day.totals.kcal)} kcal · {day.totals.protein_g} g protein
                        </span>
                      ) : null}
                    </span>
                    <span className="gp-diet-chevron">
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-primary" aria-hidden />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
                      )}
                    </span>
                  </button>
                  <div
                    className={cn(
                      "gp-diet-day-meals space-y-3 border-t border-border/80 bg-muted/20 px-3.5 py-3",
                      !isOpen && "hidden md:block",
                    )}
                  >
                    {day.meals.map((meal) => (
                      <div key={meal.id} className="text-sm leading-snug">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                            {meal.slot
                              ? meal.slot.charAt(0).toUpperCase() + meal.slot.slice(1)
                              : meal.name}
                          </p>
                          {meal.macros ? (
                            <p className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                              {meal.macros.kcal} kcal · {meal.macros.protein_g} g P
                            </p>
                          ) : null}
                        </div>
                        {meal.slot && meal.name ? (
                          <p className="mt-0.5 font-medium">{meal.name}</p>
                        ) : null}
                        {meal.slot ? (
                          <ul className="mt-0.5 space-y-0.5 text-foreground/85">
                            {meal.items.map((item, i) => (
                              <li key={`${meal.id}-${i}`}>{item}</li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-0.5 text-foreground/90">{meal.items.join(", ")}</p>
                        )}
                        {meal.notes ? (
                          <p className="mt-0.5 text-xs text-muted-foreground">{meal.notes}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Finish onboarding — the weekly plan builds itself after that.
          </p>
        )}

        {dietPlan?.tips?.length ? (
          <section className="rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden />
              Coach tips
            </p>
            <ul className="mt-1.5 space-y-1 text-sm leading-relaxed">
              {dietPlan.tips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {dietPlan?.shoppingNotes?.length ? (
          <section className="rounded-2xl border border-border bg-background/70 px-4 py-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
              <ShoppingBasket className="h-3.5 w-3.5" aria-hidden />
              Shopping list
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {dietPlan.shoppingNotes.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground"
                >
                  {item}
                </span>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </SheetFrame>
  );
}
