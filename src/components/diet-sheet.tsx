"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { countryLabel } from "@/lib/countries";
import { ensureWeeklyDiet } from "@/lib/guest/repository";
import { goalLabel } from "@/lib/plan-generator";
import type { GuestDietPlan, GuestProfile } from "@/lib/guest/types";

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
    <div className="fixed inset-0 z-50 mx-auto w-full max-w-lg">
      <button
        type="button"
        className="absolute inset-0 bg-black/50"
        aria-label="Close"
        onClick={onClose}
      />
      <section className="absolute inset-x-0 bottom-0 z-20 flex max-h-[min(90dvh,100%)] w-full flex-col rounded-t-[1.75rem] bg-card shadow-[0_-18px_50px_rgba(0,0,0,0.55)]">
        <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-4">
          <div className="min-w-0">
            <p className="font-display text-xl font-bold tracking-tight">
              Weekly diet
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {country} · {goal}
              {dietPlan?.weekKey ? ` · ${dietPlan.weekKey}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1">
          {ensuring && !dietPlan ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Building this week’s meals…
            </p>
          ) : dietPlan ? (
            <>
              <ul className="space-y-2">
                {dietPlan.days.map((day) => {
                  const isOpen = openDay === day.id;
                  return (
                    <li
                      key={day.id}
                      className="rounded-2xl border border-border bg-background"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenDay(isOpen ? null : day.id)}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
                      >
                        <span className="text-sm font-semibold">{day.label}</span>
                        {isOpen ? (
                          <ChevronUp
                            className="h-4 w-4 text-muted-foreground"
                            aria-hidden
                          />
                        ) : (
                          <ChevronDown
                            className="h-4 w-4 text-muted-foreground"
                            aria-hidden
                          />
                        )}
                      </button>
                      {isOpen && (
                        <div className="space-y-1.5 border-t border-border px-3 py-2.5">
                          {day.meals.map((meal) => (
                            <p key={meal.id} className="text-sm leading-snug">
                              <span className="font-medium text-muted-foreground">
                                {meal.name}
                              </span>
                              <span className="text-muted-foreground"> · </span>
                              <span>{meal.items.join(", ")}</span>
                              {meal.notes ? (
                                <span className="text-muted-foreground">
                                  {" "}
                                  — {meal.notes}
                                </span>
                              ) : null}
                            </p>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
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
