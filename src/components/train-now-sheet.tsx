"use client";

import { useMemo, useState, useTransition } from "react";
import { AlertTriangle, Building2, Home, MapPin, Plus, Users, Zap } from "lucide-react";
import { SheetFrame } from "./sheet-frame";
import { SheetHeader } from "./sheet-header";
import { ChipGroup } from "./ui/chip-group";
import { SpinIcon } from "./coach-ui";
import type { GuestStore } from "@/lib/guest/types";
import { quickDefaults, requestQuickSession, withPlace, withPreset } from "@/lib/training/client";
import { addGuestGym } from "@/lib/guest/repository";
import { findPlace, placeSummary } from "@/lib/training/places";
import { fatigueCheck, fatigueNote } from "@/lib/training/quick-session";
import { toLoggedSessions } from "@/lib/training/store";
import {
  EQUIPMENT_ACCESS,
  EQUIPMENT_ACCESS_LABELS,
  QUICK_FOCUS,
  QUICK_FOCUS_LABELS,
  type EquipmentAccess,
  type QuickFocus,
  type QuickSessionPlan,
  type QuickSessionRequest,
} from "@/lib/training/types";
import { cn } from "@/lib/utils";

const MINUTES = [30, 45, 60, 75, 90];

/** "Train now" — pick muscles, time and place; the coach plans one session. */
export function TrainNowSheet({
  open,
  guest,
  prefill,
  onClose,
  onReady,
  onPlacesChanged,
}: {
  open: boolean;
  guest: GuestStore;
  prefill?: Partial<QuickSessionRequest> | null;
  onClose: () => void;
  onReady: (plan: QuickSessionPlan) => void | Promise<void>;
  onPlacesChanged?: () => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const [req, setReq] = useState<QuickSessionRequest>(() => {
    let base = quickDefaults(guest);
    const place = findPlace(guest, prefill?.place_id ?? prefill?.place_name ?? null);
    if (place) base = withPlace(base, place);
    else if (prefill?.equipment_access) base = withPreset(base, prefill.equipment_access);
    const minutes = prefill?.minutes ?? base.minutes;
    return {
      ...base,
      partner: prefill?.partner ?? base.partner,
      focus: prefill?.focus ?? [],
      minutes: MINUTES.reduce((a, b) => (Math.abs(b - minutes) < Math.abs(a - minutes) ? b : a)),
    };
  });
  const [error, setError] = useState<string | null>(null);
  const [elsewhere, setElsewhere] = useState(() => !req.place_id);
  const [newPlace, setNewPlace] = useState("");
  const [savingPlace, setSavingPlace] = useState(false);

  async function savePlace() {
    const name = newPlace.trim();
    if (!name) return;
    setSavingPlace(true);
    try {
      const access = req.equipment_access ?? "dumbbells";
      const store = await addGuestGym({
        name,
        is_home: /home|house|room|garage/i.test(name),
        base_access: access,
      });
      const place = store.gyms.find((g) => g.name === name) ?? null;
      if (place) {
        setReq((r) => withPlace(r, place));
        setElsewhere(false);
        setNewPlace("");
      }
      await onPlacesChanged?.();
    } finally {
      setSavingPlace(false);
    }
  }

  const fatigue = useMemo(
    () => (req.focus.length ? fatigueCheck(toLoggedSessions(guest.workouts), req.focus) : []),
    [guest.workouts, req.focus],
  );

  if (!open) return null;

  function plan() {
    if (!req.focus.length) return;
    setError(null);
    startTransition(async () => {
      try {
        const { plan } = await requestQuickSession(req);
        await onReady(plan);
      } catch {
        setError("Couldn't plan that one — try again.");
      }
    });
  }

  const note = fatigueNote(fatigue);
  const currentPlace = req.place_id ? guest.gyms.find((g) => g.id === req.place_id) ?? null : null;
  const placeLine = currentPlace
    ? `Using ${placeSummary(currentPlace).toLowerCase()} — only moves you can do there.`
    : null;

  return (
    <SheetFrame open={open} onClose={pending ? () => {} : onClose} zIndex={55}>
      <SheetHeader
        icon={Zap}
        eyebrow="Train now"
        title="Quick session"
        subtitle="Pick what you want to hit — your coach plans it around your history."
        onClose={onClose}
      />
      <div className="space-y-4 overflow-y-auto px-5 pb-[calc(var(--sab)+0.75rem)] pt-3">
        <ChipGroup<QuickFocus>
          label="Focus"
          hint="Up to three."
          options={QUICK_FOCUS.map((f) => ({ value: f, label: QUICK_FOCUS_LABELS[f] }))}
          value={req.focus}
          max={3}
          columns={4}
          onChange={(focus) => {
            // Full body replaces the others and vice versa.
            const last = focus[focus.length - 1];
            const next = last === "full_body" ? ["full_body" as const] : focus.filter((f) => f !== "full_body");
            setReq((r) => ({ ...r, focus: next }));
          }}
        />

        {note ? (
          <p className="flex items-start gap-1.5 rounded-2xl bg-amber-500/15 px-3 py-2 text-[11px] font-medium leading-snug text-amber-700 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            <span>{note}</span>
          </p>
        ) : null}

        <ChipGroup<number>
          label="Time"
          options={MINUTES.map((m) => ({ value: m, label: `${m} min` }))}
          value={[req.minutes]}
          multiple={false}
          columns={5}
          onChange={([m]) => setReq((r) => ({ ...r, minutes: m ?? r.minutes }))}
        />

        <div>
          <p className="text-sm font-medium text-muted-foreground">Where are you training?</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {guest.gyms.map((g) => {
              const on = req.place_id === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setElsewhere(false);
                    setReq((r) => withPlace(r, g));
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors",
                    on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background hover:border-primary/40",
                  )}
                >
                  {g.is_home ? <Home className="h-3.5 w-3.5" aria-hidden /> : <Building2 className="h-3.5 w-3.5" aria-hidden />}
                  {g.name}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={elsewhere}
              onClick={() => {
                setElsewhere(true);
                setReq((r) => withPreset(r, r.equipment_access ?? "dumbbells"));
              }}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors",
                elsewhere ? "border-primary bg-primary text-primary-foreground" : "border-dashed border-border bg-background hover:border-primary/40",
              )}
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden />
              Somewhere else
            </button>
          </div>
          {placeLine ? <p className="mt-1.5 text-[11px] text-muted-foreground">{placeLine}</p> : null}
        </div>

        {elsewhere ? (
          <div className="space-y-2 rounded-2xl border border-border p-3">
            <ChipGroup<EquipmentAccess>
              label="What's there?"
              options={EQUIPMENT_ACCESS.map((e) => ({ value: e, label: EQUIPMENT_ACCESS_LABELS[e].label }))}
              value={req.equipment_access ? [req.equipment_access] : []}
              multiple={false}
              columns={2}
              onChange={([e]) => e && setReq((r) => withPreset(r, e))}
            />
            <div className="flex gap-2">
              <input
                value={newPlace}
                onChange={(e) => setNewPlace(e.target.value)}
                placeholder="Save it as… e.g. Causs's gym"
                className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
              <button
                type="button"
                disabled={!newPlace.trim() || savingPlace}
                onClick={savePlace}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-semibold text-primary disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                Add this gym
              </button>
            </div>
          </div>
        ) : null}

        <button
          type="button"
          role="switch"
          aria-checked={req.partner}
          onClick={() => setReq((r) => ({ ...r, partner: !r.partner }))}
          className="flex w-full items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3 text-left"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">Training with a partner</span>
              <span className="block text-[11px] text-muted-foreground">Alternate sets — your rest is their set.</span>
            </span>
          </span>
          <span
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors",
              req.partner ? "bg-primary" : "bg-muted",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 h-5 w-5 rounded-full bg-background shadow transition-transform",
                req.partner ? "translate-x-[1.375rem]" : "translate-x-0.5",
              )}
            />
          </span>
        </button>

        {error ? <p className="text-xs text-destructive">{error}</p> : null}

        <button
          type="button"
          disabled={pending || !req.focus.length}
          onClick={plan}
          className="flex w-full items-center justify-center gap-2 rounded-3xl bg-primary py-4 text-base font-bold text-primary-foreground disabled:opacity-40"
        >
          {pending ? (
            <>
              <SpinIcon spinning className="h-4 w-4" />
              Planning your session…
            </>
          ) : (
            <>
              <Zap className="h-4 w-4" aria-hidden />
              {req.focus.length ? "Plan it & start" : "Pick a focus"}
            </>
          )}
        </button>
      </div>
    </SheetFrame>
  );
}

/** A quick session planned in the last 16 h that hasn't been logged yet. */
export function pendingQuickSession(guest: GuestStore): QuickSessionPlan | null {
  const q = guest.quickSession;
  if (!q) return null;
  const age = Date.now() - new Date(q.created_at).getTime();
  return age >= 0 && age < 16 * 3_600_000 ? q : null;
}

/** Home / Schedule entry point for an unplanned session. */
export function TrainNowCard({
  guest,
  onTrainNow,
  onResume,
  compact,
}: {
  guest: GuestStore;
  onTrainNow: () => void;
  onResume: () => void;
  compact?: boolean;
}) {
  const pendingPlan = pendingQuickSession(guest);
  return (
    <section
      className={cn(
        "rounded-3xl border border-border bg-card",
        compact ? "p-4" : "p-5 md:p-6",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className={cn("font-display font-semibold", compact ? "text-base" : "text-lg md:text-xl")}>
            Not on the plan today?
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground md:text-sm">
            Tell your coach what to hit and how long you have — it plans one session on the spot.
          </p>
        </div>
        <Zap className="h-6 w-6 shrink-0 text-primary" aria-hidden />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onTrainNow}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground"
        >
          <Zap className="h-4 w-4" aria-hidden />
          Train now
        </button>
        {pendingPlan ? (
          <button
            type="button"
            onClick={onResume}
            className="inline-flex flex-1 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm font-semibold text-primary"
          >
            Resume {pendingPlan.label}
          </button>
        ) : null}
      </div>
    </section>
  );
}
