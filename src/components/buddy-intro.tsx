"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  ACCOUNTABILITY_OPTIONS,
  BUDDY_INTRO_STEPS,
  ENERGY_OPTIONS,
  STYLE_OPTIONS,
  WHY_OPTIONS,
  buddyIntroCopy,
  defaultBuddyProfile,
  type BuddyAthleteProfile,
} from "@/lib/buddy-intro";
import { gymHeroImage } from "@/lib/imagery";
import { GymPlannerLogo } from "./brand/gym-planner-logo";
import { cn } from "@/lib/utils";

export function BuddyIntro({
  initialName,
  onComplete,
}: {
  initialName?: string;
  onComplete: (profile: BuddyAthleteProfile) => void | Promise<void>;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<BuddyAthleteProfile>(() => ({
    ...defaultBuddyProfile(),
    preferred_name:
      initialName && initialName !== "Athlete" && initialName !== "Guest"
        ? initialName
        : "",
  }));
  const [whyCustom, setWhyCustom] = useState("");
  const [saving, setSaving] = useState(false);

  const step = BUDDY_INTRO_STEPS[stepIndex];
  const copy = buddyIntroCopy(step, draft);
  const progress = ((stepIndex + 1) / BUDDY_INTRO_STEPS.length) * 100;

  function canContinue(): boolean {
    if (step === "name") return draft.preferred_name.trim().length >= 2;
    if (step === "coach_name") return draft.trainer_name.trim().length >= 2;
    if (step === "why")
      return draft.why_training.trim().length > 0 || whyCustom.trim().length > 0;
    if (step === "welcome" || step === "notes" || step === "done") return true;
    if (step === "style") return Boolean(draft.coaching_style);
    if (step === "energy") return Boolean(draft.energy_window);
    if (step === "accountability") return Boolean(draft.accountability);
    return true;
  }

  async function next() {
    if (step === "why" && whyCustom.trim()) {
      setDraft((d) => ({ ...d, why_training: whyCustom.trim() }));
    }
    if (step === "done") {
      setSaving(true);
      const finished: BuddyAthleteProfile = {
        ...draft,
        preferred_name: draft.preferred_name.trim(),
        trainer_name: draft.trainer_name.trim() || "Buddy",
        why_training: (whyCustom.trim() || draft.why_training).trim(),
        intro_completed_at: new Date().toISOString(),
      };
      await onComplete(finished);
      setSaving(false);
      return;
    }
    if (!canContinue()) return;
    setStepIndex((i) => Math.min(i + 1, BUDDY_INTRO_STEPS.length - 1));
  }

  return (
    <div className="fixed inset-0 z-50 mx-auto w-full max-w-lg">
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

      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <GymPlannerLogo
          size="sm"
          variant="color"
          className="drop-shadow-sm"
          wordmarkClassName="text-white"
        />
        <span className="rounded-full bg-black/40 px-2.5 py-1 text-[11px] font-medium text-white/90 backdrop-blur-sm">
          {stepIndex + 1} / {BUDDY_INTRO_STEPS.length}
        </span>
      </header>

      <section className="absolute inset-x-0 bottom-0 z-20 flex max-h-[min(88dvh,100%)] w-full flex-col rounded-t-[1.75rem] bg-card shadow-[0_-18px_50px_rgba(0,0,0,0.55)]">
        <div className="mx-auto mt-2.5 h-1 w-12 shrink-0 rounded-full bg-muted-foreground/30" aria-hidden />

        <div className="min-h-0 w-full overflow-y-auto overscroll-contain px-5 pb-3 pt-3">
          <div className="mb-3 h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
            Meet your trainer
          </p>
          <h1 className="mt-1 font-display text-xl font-bold leading-snug">{copy.title}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{copy.body}</p>

          <div className="mt-4">
            {step === "welcome" && (
              <p className="rounded-2xl border border-border bg-muted/30 p-3 text-sm leading-relaxed">
                This is separate from your workout plan setup — it&apos;s how I talk to you,
                remind you, and hold you accountable.
              </p>
            )}

            {step === "name" && (
              <input
                autoFocus
                className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-base"
                placeholder="e.g. Alex"
                value={draft.preferred_name}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, preferred_name: e.target.value }))
                }
              />
            )}

            {step === "coach_name" && (
              <input
                autoFocus
                className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-base"
                placeholder="Buddy"
                maxLength={24}
                value={draft.trainer_name}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, trainer_name: e.target.value }))
                }
              />
            )}

            {step === "why" && (
              <div className="space-y-2">
                {WHY_OPTIONS.map((o) => (
                  <Choice
                    key={o.value}
                    selected={draft.why_training === o.label}
                    label={o.label}
                    onClick={() => {
                      setWhyCustom("");
                      setDraft((d) => ({ ...d, why_training: o.label }));
                    }}
                  />
                ))}
                <input
                  className="mt-2 w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm"
                  placeholder="Or type your own why…"
                  value={whyCustom}
                  onChange={(e) => {
                    setWhyCustom(e.target.value);
                    setDraft((d) => ({ ...d, why_training: e.target.value }));
                  }}
                />
              </div>
            )}

            {step === "style" && (
              <div className="space-y-2">
                {STYLE_OPTIONS.map((o) => (
                  <Choice
                    key={o.value}
                    selected={draft.coaching_style === o.value}
                    label={o.label}
                    hint={o.hint}
                    onClick={() => setDraft((d) => ({ ...d, coaching_style: o.value }))}
                  />
                ))}
              </div>
            )}

            {step === "energy" && (
              <div className="grid grid-cols-2 gap-2">
                {ENERGY_OPTIONS.map((o) => (
                  <Choice
                    key={o.value}
                    selected={draft.energy_window === o.value}
                    label={o.label}
                    centered
                    onClick={() => setDraft((d) => ({ ...d, energy_window: o.value }))}
                  />
                ))}
              </div>
            )}

            {step === "accountability" && (
              <div className="space-y-2">
                {ACCOUNTABILITY_OPTIONS.map((o) => (
                  <Choice
                    key={o.value}
                    selected={draft.accountability === o.value}
                    label={o.label}
                    hint={o.hint}
                    onClick={() => setDraft((d) => ({ ...d, accountability: o.value }))}
                  />
                ))}
              </div>
            )}

            {step === "notes" && (
              <textarea
                className="h-28 w-full rounded-2xl border border-border bg-background p-3 text-sm leading-relaxed"
                placeholder="Optional — e.g. travel often, prefer short sessions…"
                value={draft.trainer_notes}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, trainer_notes: e.target.value }))
                }
              />
            )}

            {step === "done" && (
              <dl className="mt-1 overflow-hidden rounded-2xl border border-border divide-y divide-border text-sm">
                <Row label="Name" value={draft.preferred_name} />
                <Row label="Trainer" value={draft.trainer_name.trim() || "Buddy"} />
                <Row label="Why" value={whyCustom.trim() || draft.why_training} />
                <Row label="Style" value={draft.coaching_style} />
                <Row label="Energy" value={draft.energy_window} />
                <Row label="Accountability" value={draft.accountability} />
              </dl>
            )}
          </div>
        </div>

        <footer className="w-full shrink-0 border-t border-border px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div
            className={cn(
              "grid w-full gap-2",
              stepIndex > 0 ? "grid-cols-[minmax(5.5rem,auto)_1fr]" : "grid-cols-1",
            )}
          >
            {stepIndex > 0 ? (
              <button
                type="button"
                className="inline-flex w-full items-center justify-center gap-1 rounded-2xl border border-border py-3.5 text-sm font-medium"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                Back
              </button>
            ) : null}
            <button
              type="button"
              disabled={!canContinue() || saving}
              onClick={() => void next()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
            >
              {step === "done"
                ? saving
                  ? "Saving…"
                  : "Start training"
                : step === "welcome"
                  ? "Let's go"
                  : "Continue"}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}

function Choice({
  selected,
  label,
  hint,
  onClick,
  centered,
}: {
  selected: boolean;
  label: string;
  hint?: string;
  onClick: () => void;
  centered?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-2xl border px-4 py-3 text-left transition",
        centered && "text-center",
        selected
          ? "border-primary bg-primary/12 ring-2 ring-primary/35"
          : "border-border bg-background",
      )}
    >
      <span className="block text-sm font-semibold">{label}</span>
      {hint ? <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span> : null}
    </button>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 px-4 py-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium capitalize">{value}</dd>
    </div>
  );
}