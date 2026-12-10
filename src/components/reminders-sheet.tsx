"use client";

import { useState, useTransition } from "react";
import { BellRing } from "lucide-react";
import { SheetFrame } from "./sheet-frame";
import { SheetHeader } from "./sheet-header";
import { ChipGroup } from "./ui/chip-group";
import { enableOnDeviceReminders } from "@/lib/buddy-client";
import { normalizeReminderPrefs, type ReminderPrefs } from "@/lib/coach-notifications";
import { setReminderPrefs } from "@/lib/guest/repository";
import type { GuestStore } from "@/lib/guest/types";
import { formatTime12h } from "@/lib/timezone";
import { cn } from "@/lib/utils";

type ToggleKey = Exclude<keyof ReminderPrefs, "briefing_time">;

const TOGGLES: { key: ToggleKey; label: string; hint: string; gymOnly?: boolean }[] = [
  { key: "workout", label: "Workout briefing", hint: "Today's focus and targets, plus a 30-minute heads-up." },
  { key: "leave", label: "Time to leave", hint: "Based on your travel time to the gym.", gymOnly: true },
  { key: "missed", label: "Missed session nudge", hint: "A gentle check-in if a session goes unlogged." },
  { key: "rest_day", label: "Rest-day tips", hint: "Recovery ideas and a preview of tomorrow." },
  { key: "nutrition", label: "Meals & protein", hint: "Meal times and your daily protein target." },
  { key: "hydration", label: "Hydration", hint: "A midday water reminder sized to you." },
  { key: "check_in", label: "Daily check-in & streaks", hint: "Keep your streak alive." },
  { key: "weekly_review", label: "Weekly review", hint: "Sunday recap and what's next." },
];

const BRIEFING_TIMES = ["06:00", "07:00", "08:00", "09:00"];

export function RemindersSheet({
  open,
  onClose,
  guest,
  onRefresh,
}: {
  open: boolean;
  onClose: () => void;
  guest: GuestStore;
  onRefresh: () => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const [prefs, setPrefs] = useState<ReminderPrefs>(() =>
    normalizeReminderPrefs(guest.reminderPrefs, guest.buddyProfile?.accountability),
  );

  if (!open) return null;
  const atGym = guest.profile.training_location !== "home";

  function save() {
    startTransition(async () => {
      await setReminderPrefs(prefs);
      await onRefresh();
      void enableOnDeviceReminders();
      onClose();
    });
  }

  return (
    <SheetFrame open={open} onClose={onClose}>
      <SheetHeader
        icon={BellRing}
        eyebrow="Coach"
        title="Reminders"
        subtitle="Pick what your trainer pings you about. Timed to your training days."
        onClose={onClose}
      />
      <div className="space-y-3 overflow-y-auto px-5 pb-[calc(var(--sab)+0.75rem)] pt-3">
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border">
          {TOGGLES.filter((t) => !t.gymOnly || atGym).map((t) => {
            const on = prefs[t.key];
            return (
              <li key={t.key}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  onClick={() => setPrefs((p) => ({ ...p, [t.key]: !p[t.key] }))}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{t.label}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">{t.hint}</span>
                  </span>
                  <span
                    className={cn(
                      "relative h-6 w-11 shrink-0 rounded-full transition-colors",
                      on ? "bg-primary" : "bg-muted",
                    )}
                    aria-hidden
                  >
                    <span
                      className={cn(
                        "absolute top-0.5 h-5 w-5 rounded-full bg-background shadow transition-transform",
                        on ? "translate-x-[1.375rem]" : "translate-x-0.5",
                      )}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {prefs.workout && (
          <ChipGroup
            label="Morning briefing time"
            columns={4}
            multiple={false}
            options={BRIEFING_TIMES.map((t) => ({ value: t, label: formatTime12h(t) }))}
            value={[prefs.briefing_time]}
            onChange={(v) => setPrefs((p) => ({ ...p, briefing_time: v[0] ?? p.briefing_time }))}
          />
        )}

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
