"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, UtensilsCrossed } from "lucide-react";
import { countryLabel } from "@/lib/countries";
import { ensureWeeklyDiet } from "@/lib/guest/repository";
import { goalLabel } from "@/lib/plan-generator";
import type { GuestDietPlan, GuestProfile } from "@/lib/guest/types";
import { cn } from "@/lib/utils";
import { SheetHeader } from "./sheet-header";

export function DietSheet({
  open,
  onClose,
  profile,
  dietPlan,
  onRefresh,
}: {
  open: boolean;
  onClose: () => void;
  profile: GuestProfile;
  dietPlan: GuestDietPlan | null;
  onRefresh: () => Promise<void>;
}) {
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [ensuring, setEnsuring] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setEnsuring(true);
    void (async () => {
      try {
        await ensureWeeklyDiet(false);
        if (!cancelled) await onRefresh();
        if (
          !cancelled &&
          typeof Notification !== "undefined" &&
          Notification.permission === "granted"
        ) {
          const { enableOnDeviceReminders } = await import("@/lib/buddy-client");
          void enableOnDeviceReminders();
        }
      } finally {
        if (!cancelled) setEnsuring(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, onRefresh]);

  useEffect(() => {
    if (!open) return;
    setOpenDay(dietPlan?.days[0]?.id ?? null);
  }, [open, dietPlan]);

  if (!open) return null;

  const country = countryLabel(profile.country_code);
  const goal = profile.goal ? goalLabel(profile.goal) : "General fitness";

  return (
    <div className="gp-sheet-root">
      <button
        type="button"
        className="gp-sheet-backdrop"
        aria-label="Close"
        onClick={onClose}
      />
      <section className="gp-sheet-panel">
        <SheetHeader
          icon={UtensilsCrossed}
          eyebrow="Meal plan"
          title="Weekly diet"
          subtitle="Local foods matched to your goal — rebuilds each week."
          meta={[
            country,
            goal,
            ...(dietPlan?.weekKey ? [dietPlan.weekKey] : []),
          ]}
          onClose={onClose}
        />

        <div className="gp-sheet-body space-y-3 overflow-y-auto px-5 pb-[max(1.25rem,var(--sab))] pt-3 md:px-6 md:pb-6">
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
                      <span className="text-sm font-semibold">{day.label}</span>
                      <span className="gp-diet-chevron">
                        {isOpen ? (
                          <ChevronUp
                            className="h-4 w-4 text-primary"
                            aria-hidden
                          />
                        ) : (
                          <ChevronDown
                            className="h-4 w-4 text-muted-foreground"
                            aria-hidden
                          />
                        )}
                      </span>
                    </button>
                    <div
                      className={cn(
                        "gp-diet-day-meals space-y-2 border-t border-border/80 bg-muted/20 px-3.5 py-3",
                        !isOpen && "hidden md:block",
                      )}
                    >
                      {day.meals.map((meal) => (
                        <div key={meal.id} className="text-sm leading-snug">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
                            {meal.name}
                          </p>
                          <p className="mt-0.5 text-foreground/90">
                            {meal.items.join(", ")}
                          </p>
                          {meal.notes ? (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {meal.notes}
                            </p>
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
        </div>
      </section>
    </div>
  );
}
