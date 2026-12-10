"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { BatteryCharging, Check, ChevronRight } from "lucide-react";
import {
  enableOnDeviceReminders,
} from "@/lib/buddy-client";
import { OnboardingWizard } from "./onboarding-wizard";
import { BuddyIntro } from "./buddy-intro";
import { NotificationPrompt } from "./notification-prompt";
import { AppUpdatePrompt } from "./app-update-prompt";
import { ViewportStability } from "./viewport-stability";
import { SyncAccountPrompt } from "./sync-account-prompt";
import { AuthNotice } from "./auth-notice";
import { GoogleButton } from "./ui/google-button";
import { SiteFooterLinks } from "./legal/site-footer-links";
import { AppLoading } from "./brand/app-loading";
import { AppHeader } from "./app-header";
import { AppTabBar } from "./app-tab-bar";
import { ConfirmDialog } from "./confirm-dialog";
import { DesktopNotice } from "./desktop-notice";
import { GymPlannerLogo } from "./brand/gym-planner-logo";
import { useApp } from "./providers/app-provider";
import { BuddyChatProvider } from "./providers/buddy-chat-provider";
import { BuddyWidget } from "./buddy-chat";
import { NotConfigured } from "./ui/not-configured";
import { formatInTimezone } from "@/lib/timezone";
import { quickSessionTarget, resolveActiveLogTarget } from "@/lib/session-workout";
import {
  addGuestWorkout,
  advanceExperienceLevel,
  ensureBuddySchedule,
  loadGuestStore,
  saveBuddyProfile,
} from "@/lib/guest/repository";
import { GearsView } from "./gears-view";
import { ScheduleView } from "./schedule-view";
import type { GuestWorkoutSet } from "@/lib/guest/types";
import { EXERCISE_BY_ID } from "@/lib/training/library";
import { currentDeload, extraSessionAdjustment, targetsForDay } from "@/lib/training/store";
import { formatReps } from "@/lib/training/progression";
import type { NextTarget } from "@/lib/training/types";
import { afterWorkoutLogged } from "@/lib/training/after-workout";
import { requestTrainingPlan, shouldPersonaliseProgram } from "@/lib/training/client";
import { CoachNote, FeedbackCard, RpeChips, TargetLine } from "./coach-ui";
import { cn } from "@/lib/utils";
import { MotivationBanner } from "./motivation-banner";
import { DailyCheckIn } from "./daily-check-in";
import { RewardsSheet } from "./rewards-sheet";
import { TrophyEarnSheet } from "./trophy-earn-sheet";
import { ProfileEditSheet } from "./profile-edit-sheet";
import { RemindersSheet } from "./reminders-sheet";
import { ProfileSummaryCard } from "./profile-summary-card";
import { DietSheet } from "./diet-sheet";
import { GymMode } from "./gym-mode";
import { TrainNowCard, TrainNowSheet, pendingQuickSession } from "./train-now-sheet";
import { QUICK_SESSION_EVENT } from "@/lib/training/client";
import type { QuickSessionPlan, QuickSessionRequest } from "@/lib/training/types";
import { SessionShareSheet } from "./session-share-sheet";
import { WeekReviewSheet } from "./week-review-sheet";
import { PwaRegister } from "./pwa-register";
import { ProfileVersion } from "./profile-version";
import { buildCheckInSnapshot } from "@/lib/check-in";
import type { SessionShareInput } from "@/lib/session-share";
import { isLocalSunday } from "@/lib/week-review";
import type { CheckInRewardId, GuestTrophy } from "@/lib/guest/types";
import {
  migrateGuestIfNeeded,
  signInWithEmailPassword,
  signOut,
  signUpWithEmailPassword,
} from "@/lib/auth-client";

type Tab = "home" | "schedule" | "log" | "equipment" | "settings";

const TAB_STORAGE_KEY = "gym-planner-active-tab";
const TABS: Tab[] = ["home", "schedule", "log", "equipment", "settings"];

function readStoredTab(): Tab {
  try {
    if (typeof window !== "undefined") {
      const fromUrl = new URLSearchParams(window.location.search).get("tab");
      if (fromUrl && (TABS as string[]).includes(fromUrl)) return fromUrl as Tab;
    }
    const raw = localStorage.getItem(TAB_STORAGE_KEY);
    if (raw && (TABS as string[]).includes(raw)) return raw as Tab;
  } catch {
    /* private mode */
  }
  return "home";
}

export function AppViews() {
  const { guest, loading, flags, refreshGuest, setGuest, user } = useApp();
  const [tab, setTabState] = useState<Tab>(() =>
    typeof window === "undefined" ? "home" : readStoredTab(),
  );
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [dietOpen, setDietOpen] = useState(false);
  const [weekReviewOpen, setWeekReviewOpen] = useState(false);
  const [gymModeOpen, setGymModeOpen] = useState(false);
  const [trainNowOpen, setTrainNowOpen] = useState(false);
  const [trainNowPrefill, setTrainNowPrefill] = useState<Partial<QuickSessionRequest> | null>(null);
  const [quickPlan, setQuickPlan] = useState<QuickSessionPlan | null>(null);
  const [sessionShare, setSessionShare] = useState<SessionShareInput | null>(
    null,
  );
  const [celebrateId, setCelebrateId] = useState<CheckInRewardId | null>(null);

  function setTab(next: Tab) {
    setTabState(next);
    try {
      localStorage.setItem(TAB_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }

  function queueTrophyCelebration(trophies: GuestTrophy[]) {
    if (!trophies.length) return;
    setCelebrateId(trophies[0]!.id);
  }

  useEffect(() => {
    if (!guest || !user || !flags.supabase) return;
    void migrateGuestIfNeeded(guest).then((did) => {
      if (did) void refreshGuest();
    });
  }, [guest, user, flags.supabase, refreshGuest]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("review") === "1") setWeekReviewOpen(true);
    if (params.get("gym") === "1") {
      setTab("log");
      setGymModeOpen(true);
    }
  }, []);

  // Buddy auto-books the calendar (no chat) once plan + intro exist
  useEffect(() => {
    if (!guest?.plan || !guest.buddyProfile?.intro_completed_at) return;
    let cancelled = false;
    void ensureBuddySchedule().then((store) => {
      if (cancelled) return;
      const nextUpcoming = store.sessions.filter(
        (s) => s.status === "planned" && new Date(s.scheduled_at) > new Date(),
      ).length;
      const prevUpcoming = guest.sessions.filter(
        (s) => s.status === "planned" && new Date(s.scheduled_at) > new Date(),
      ).length;
      if (nextUpcoming !== prevUpcoming || store.sessions.length !== guest.sessions.length) {
        void refreshGuest();
      }
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        void enableOnDeviceReminders();
      }
    });
    return () => {
      cancelled = true;
    };
    // Only (re)ensure when plan or intro completes — not on every session tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest?.plan?.id, guest?.buddyProfile?.intro_completed_at, refreshGuest]);

  // Quietly upgrade the curated program to a coach-planned one (AI), like the diet.
  useEffect(() => {
    if (!guest?.profile.onboarding_completed_at || !flags.ollama) return;
    if (!shouldPersonaliseProgram(guest.plan)) return;
    let cancelled = false;
    void requestTrainingPlan().then(async (store) => {
      if (cancelled || !store) return;
      await refreshGuest();
      void enableOnDeviceReminders();
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest?.plan?.fingerprint, guest?.plan?.source, flags.ollama]);

  // Buddy chat (or anywhere) can open the Train-now picker or a ready session.
  useEffect(() => {
    function onQuick(e: Event) {
      const detail = (e as CustomEvent<{ open: "picker" | "gym"; prefill?: Partial<QuickSessionRequest> }>).detail;
      if (!detail) return;
      if (detail.open === "picker") {
        setTrainNowPrefill(detail.prefill ?? null);
        setTrainNowOpen(true);
        return;
      }
      void loadGuestStore().then((store) => {
        if (!store.quickSession) return;
        setQuickPlan(store.quickSession);
        setTab("log");
        setGymModeOpen(true);
        void refreshGuest();
      });
    }
    window.addEventListener(QUICK_SESSION_EVENT, onQuick);
    return () => window.removeEventListener(QUICK_SESSION_EVENT, onQuick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshGuest]);

  function openTrainNow() {
    setTrainNowPrefill(null);
    setTrainNowOpen(true);
  }

  function resumeQuick() {
    const q = guest ? pendingQuickSession(guest) : null;
    if (!q) return;
    setQuickPlan(q);
    setTab("log");
    setGymModeOpen(true);
  }

  async function regenerateProgram() {
    await requestTrainingPlan({ fresh: true });
    await refreshGuest();
    void enableOnDeviceReminders();
  }

  if (loading || !guest) {
    return <AppLoading />;
  }

  if (!guest.profile.onboarding_completed_at) {
    return (
      <OnboardingWizard onDone={() => void refreshGuest()} />
    );
  }

  if (!guest.buddyProfile?.intro_completed_at) {
    return (
      <BuddyIntro
        initialName={guest.profile.display_name}
        onComplete={async (profile) => {
          await saveBuddyProfile(profile);
          await refreshGuest();
          setTab("home");
        }}
      />
    );
  }

  const rewardSnap = buildCheckInSnapshot(guest.checkIn, guest.profile.timezone);
  const logTarget = resolveActiveLogTarget(guest);
  const gymTarget = quickPlan ? quickSessionTarget(guest, quickPlan) : logTarget;

  return (
    <BuddyChatProvider>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <DesktopNotice />

        <div className="gp-desktop-shell">
          <AppTabBar tab={tab} onChange={setTab} />

          <div className="gp-desktop-stage">
            <AppHeader
              onOpenRewards={() => setRewardsOpen(true)}
              onOpenDiet={() => setDietOpen(true)}
              prestige={rewardSnap.points}
              trophyCount={rewardSnap.trophyCount}
              hasDietPlan={Boolean(guest.dietPlan)}
            />

            <div className="gp-main--with-tabbar min-h-0 flex-1 overflow-y-auto">
              {tab === "home" && (
                <HomeView
                  guest={guest}
                  onRefresh={refreshGuest}
                  onTrophiesEarned={queueTrophyCelebration}
                  onOpenWeekReview={() => setWeekReviewOpen(true)}
                  onStartGymMode={() => {
                    setQuickPlan(null);
                    setTab("log");
                    setGymModeOpen(true);
                  }}
                  onTrainNow={openTrainNow}
                  onResumeQuick={resumeQuick}
                />
              )}
              {tab === "schedule" && (
                <ScheduleView
                  guest={guest}
                  onRegenerate={regenerateProgram}
                  onStartGymMode={() => {
                    setQuickPlan(null);
                    setTab("log");
                    setGymModeOpen(true);
                  }}
                  onTrainNow={openTrainNow}
                  onResumeQuick={resumeQuick}
                />
              )}
              {tab === "log" && (
                <LogView
                  guest={guest}
                  onRefresh={refreshGuest}
                  onTrophiesEarned={queueTrophyCelebration}
                  onStartGymMode={() => {
                    setQuickPlan(null);
                    setGymModeOpen(true);
                  }}
                  onSessionShared={setSessionShare}
                />
              )}
              {tab === "equipment" && (
                <GearsView
                  guest={guest}
                  ollamaEnabled={flags.ollama}
                  onRefresh={refreshGuest}
                />
              )}
              {tab === "settings" && (
                <SettingsView flags={flags} guest={guest} setGuest={setGuest} />
              )}
            </div>
          </div>
        </div>

        <ViewportStability />
        <NotificationPrompt />
        <AppUpdatePrompt />
        <AuthNotice />
        <SyncAccountPrompt onOpenSettings={() => setTab("settings")} />
        <RewardsSheet
          open={rewardsOpen}
          onClose={() => setRewardsOpen(false)}
          checkIn={guest.checkIn}
          timezone={guest.profile.timezone}
          onRefresh={refreshGuest}
          onOpenTrophy={(id) => {
            setRewardsOpen(false);
            setCelebrateId(id);
          }}
        />
        <DietSheet
          open={dietOpen}
          onClose={() => setDietOpen(false)}
          profile={guest.profile}
          dietPlan={guest.dietPlan}
          preferences={guest.dietPreferences ?? []}
          onRefresh={refreshGuest}
        />
        <WeekReviewSheet
          open={weekReviewOpen}
          onClose={() => setWeekReviewOpen(false)}
          guest={guest}
        />
        <SessionShareSheet
          open={Boolean(sessionShare)}
          summary={sessionShare}
          onClose={() => setSessionShare(null)}
        />
        {celebrateId && (
          <TrophyEarnSheet
            trophyId={celebrateId}
            athleteName={
              guest.buddyProfile?.preferred_name || guest.profile.display_name
            }
            onClose={() => setCelebrateId(null)}
          />
        )}
        {trainNowOpen && (
          <TrainNowSheet
            open={trainNowOpen}
            guest={guest}
            prefill={trainNowPrefill}
            onClose={() => setTrainNowOpen(false)}
            onPlacesChanged={refreshGuest}
            onReady={async (plan) => {
              await refreshGuest();
              setTrainNowOpen(false);
              setQuickPlan(plan);
              setTab("log");
              setGymModeOpen(true);
            }}
          />
        )}
        {gymModeOpen && gymTarget && (
          <GymMode
            key={gymTarget.session.id}
            open={gymModeOpen}
            guest={guest}
            target={gymTarget}
            onClose={() => {
              setGymModeOpen(false);
              setQuickPlan(null);
            }}
            onRefresh={refreshGuest}
            onTrophiesEarned={queueTrophyCelebration}
            onSessionShared={setSessionShare}
          />
        )}

        <BuddyWidget />
      </div>
    </BuddyChatProvider>
  );
}

function HomeView({
  guest,
  onRefresh,
  onTrophiesEarned,
  onOpenWeekReview,
  onStartGymMode,
  onTrainNow,
  onResumeQuick,
}: {
  guest: NonNullable<ReturnType<typeof useApp>["guest"]>;
  onRefresh: () => Promise<void>;
  onTrophiesEarned?: (trophies: GuestTrophy[]) => void;
  onOpenWeekReview: () => void;
  onStartGymMode: () => void;
  onTrainNow: () => void;
  onResumeQuick: () => void;
}) {
  const plan = guest.plan;
  const next = guest.sessions.find(
    (s) => s.status === "planned" && new Date(s.scheduled_at) > new Date(),
  );
  const sessionsCompleted = guest.sessions.filter((s) => s.status === "completed").length;
  const showSundayNudge = isLocalSunday(guest.profile.timezone);

  return (
    <div className="gp-page px-4 py-6 md:px-8 md:py-8">
      <div className="mb-6 md:mb-8">
        <p className="text-sm text-muted-foreground">Welcome back</p>
        <h2 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
          {guest.profile.display_name}
        </h2>
      </div>

      <div className="gp-home-grid space-y-6 md:space-y-0">
        <div className="gp-home-grid__primary space-y-6">
          <DailyCheckIn
            checkIn={guest.checkIn}
            timezone={guest.profile.timezone}
            onRefresh={onRefresh}
            onTrophiesEarned={onTrophiesEarned}
          />

          <MotivationBanner
            context={{
              goal: guest.profile.goal,
              experience_level: guest.profile.experience_level,
              days_per_week: guest.profile.days_per_week,
              workoutsLogged: guest.workouts.length,
              sessionsCompleted,
              ...(() => {
                const s = buildCheckInSnapshot(
                  guest.checkIn,
                  guest.profile.timezone,
                );
                return {
                  checkedToday: s.checkedToday,
                  streakActive: s.streakActive,
                  streak: s.streak,
                  consecutive: s.consecutive,
                  daysToKickstart: s.daysToKickstart,
                };
              })(),
            }}
          />

          <TrainNowCard guest={guest} onTrainNow={onTrainNow} onResume={onResumeQuick} />

          <section className="rounded-3xl border border-border bg-gradient-to-br from-primary/12 via-card to-card p-5 md:p-6">
            <h3 className="font-display text-lg font-semibold md:text-xl">
              Next session
            </h3>
            {next ? (
              <>
                <p className="mt-2 text-sm font-medium md:text-base">
                  {formatInTimezone(next.scheduled_at, guest.profile.timezone)}
                </p>
                <button
                  type="button"
                  onClick={onStartGymMode}
                  className="mt-4 w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground md:max-w-sm md:py-3.5 md:text-base"
                >
                  Start Gym Mode
                </button>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">
                Buddy is booking your week — open Schedule in a moment.
              </p>
            )}
          </section>
        </div>

        <div className="gp-home-grid__side space-y-6">
          <section className="rounded-3xl border border-border bg-card p-5 md:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-semibold md:text-xl">
                  Week in review
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {showSundayNudge
                    ? "Sunday check — sessions, check-ins, and one tip."
                    : "Last 7 days of training + check-ins."}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenWeekReview}
                className="shrink-0 rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
              >
                Open
              </button>
            </div>
          </section>

          {plan && (
            <section className="rounded-3xl border border-border bg-card p-5 md:p-6">
              <h3 className="font-display text-lg font-semibold md:text-xl">
                {plan.name}
              </h3>
              <ul className="mt-4 grid gap-3 text-sm md:grid-cols-2 md:gap-4">
                {plan.days.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-border/60 bg-background/40 px-3 py-3"
                  >
                    <span className="font-medium">{d.label}</span>
                    <span className="text-right text-muted-foreground">
                      {d.focus}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function LogView({
  guest,
  onRefresh,
  onTrophiesEarned,
  onStartGymMode,
  onSessionShared,
}: {
  guest: NonNullable<ReturnType<typeof useApp>["guest"]>;
  onRefresh: () => Promise<void>;
  onTrophiesEarned?: (trophies: GuestTrophy[]) => void;
  onStartGymMode: () => void;
  onSessionShared?: (summary: SessionShareInput) => void;
}) {
  const target = useMemo(() => resolveActiveLogTarget(guest), [guest]);
  const [pending, startTransition] = useTransition();
  const [startedAt] = useState(() => new Date().toISOString());
  const [loggedSets, setLoggedSets] = useState<GuestWorkoutSet[]>([]);
  const [inputs, setInputs] = useState<
    Record<string, { weight: number; reps: number; rpe: number | null }>
  >({});

  const exercises = useMemo(() => {
    if (!target) return [];
    return target.exercises.map((ex) => ({
      row: ex,
      meta: guest.exercises.find((e) => e.id === ex.exercise_id),
      lib: EXERCISE_BY_ID.get(ex.exercise_id),
    }));
  }, [target, guest.exercises]);

  const targets = useMemo(
    () => (target ? targetsForDay(guest, target.planDay, undefined, target.session) : new Map<string, NextTarget>()),
    [guest, target],
  );
  const adjustment = useMemo(
    () => (target ? extraSessionAdjustment(guest, target.session, target.planDay) : null),
    [guest, target],
  );
  const deload = useMemo(() => currentDeload(guest), [guest]);
  const [viewOpenedAt] = useState(() => Date.now());
  const latestFeedback = useMemo(() => {
    const w = guest.workouts.find((x) => x.feedback);
    if (!w?.feedback || !w.completed_at) return null;
    const ageH = (viewOpenedAt - new Date(w.completed_at).getTime()) / 3_600_000;
    return ageH < 72 ? w.feedback : null;
  }, [guest.workouts, viewOpenedAt]);

  useEffect(() => {
    if (!target) return;
    setLoggedSets([]);
    const next: Record<string, { weight: number; reps: number; rpe: number | null }> = {};
    for (const { row } of exercises) {
      const t = targets.get(row.exercise_id);
      next[row.exercise_id] = {
        weight: t?.weight ?? 0,
        reps: t?.reps ?? row.reps_min,
        rpe: null,
      };
    }
    setInputs(next);
    // Reset when the active plan day / session changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.planDay.id, target?.session.id]);

  function setsFor(exerciseId: string) {
    return loggedSets.filter((s) => s.exercise_id === exerciseId);
  }

  function logSet(exerciseId: string, targetSets: number) {
    const vals = inputs[exerciseId] ?? { weight: 0, reps: 10, rpe: null };
    const setNumber = setsFor(exerciseId).length + 1;
    if (setNumber > targetSets + 2) return;
    const loadable = EXERCISE_BY_ID.get(exerciseId)?.loadable ?? true;
    const entry: GuestWorkoutSet = {
      id: crypto.randomUUID(),
      exercise_id: exerciseId,
      set_number: setNumber,
      reps: vals.reps,
      weight_kg: loadable || vals.weight > 0 ? vals.weight : null,
      rpe: vals.rpe,
    };
    setLoggedSets((prev) => [...prev, entry]);
    setInputs((prev) => ({ ...prev, [exerciseId]: { ...vals, rpe: null } }));
  }

  function finishSession() {
    if (!target || loggedSets.length === 0) return;
    const setsSnapshot = loggedSets;
    const exerciseIds = new Set(setsSnapshot.map((s) => s.exercise_id));
    const completedAt = new Date();
    const workoutId = crypto.randomUUID();
    const durationMinutes = Math.max(
      1,
      Math.round(
        (completedAt.getTime() - new Date(startedAt).getTime()) / 60_000,
      ),
    );
    startTransition(async () => {
      const { newlyEarned } = await addGuestWorkout({
        id: workoutId,
        user_plan_day_id: target.planDay.id,
        scheduled_session_id: target.session.id,
        started_at: startedAt,
        completed_at: completedAt.toISOString(),
        sets: setsSnapshot,
        day_label: target.planDay.label,
      });
      setLoggedSets([]);
      await onRefresh();
      onSessionShared?.({
        title: target.title,
        athleteName:
          guest.buddyProfile?.preferred_name || guest.profile.display_name,
        setCount: setsSnapshot.length,
        exerciseCount: exerciseIds.size,
        durationMinutes,
        lifts: target.lifts,
        whenLabel: formatInTimezone(
          completedAt.toISOString(),
          guest.profile.timezone,
          "EEE, MMM d · h:mm a",
        ),
      });
      if (newlyEarned.length) onTrophiesEarned?.(newlyEarned);
      void afterWorkoutLogged(workoutId).then(() => onRefresh());
    });
  }

  const unit = guest.profile.units === "imperial" ? "lb" : "kg";
  const when = target
    ? formatInTimezone(target.session.scheduled_at, guest.profile.timezone)
    : null;

  return (
    <div className="gp-page space-y-4 px-4 py-6 md:space-y-5 md:px-8 md:py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">
            Workout log
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Targets come from your last sessions — hit them, tap how hard it felt, and your trainer adjusts the next one.
          </p>
        </div>
        {loggedSets.length > 0 && (
          <button
            type="button"
            disabled={pending}
            onClick={finishSession}
            className="rounded-2xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {pending ? "Saving…" : "Finish session"}
          </button>
        )}
      </div>

      {latestFeedback && loggedSets.length === 0 && (
        <FeedbackCard feedback={latestFeedback} title="Last session" />
      )}

      {!target ? (
        <p className="rounded-2xl border border-dashed border-border px-3 py-4 text-sm text-muted-foreground">
          No workout queued yet. Your schedule will fill this in.
        </p>
      ) : (
        <>
          <section className="rounded-3xl border border-border bg-card p-4 md:flex md:items-center md:justify-between md:gap-6 md:p-5">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">
                {target.isToday ? "Today · " : "Next up · "}
                {when}
              </p>
              <p className="mt-0.5 font-display text-xl font-bold tracking-tight md:text-2xl">
                {target.title}
              </p>
              {target.lifts.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground md:text-sm">
                  {target.lifts.join(" · ")}
                </p>
              )}
              {deload.active && (
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-700 dark:text-sky-300">
                  <BatteryCharging className="h-3.5 w-3.5" aria-hidden />
                  {deload.reason}
                </p>
              )}
              {adjustment && !target.alreadyLogged ? (
                <CoachNote className="mt-2">{adjustment.reason}</CoachNote>
              ) : null}
              {target.planDay.warmup ? (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Warm-up: {target.planDay.warmup}
                </p>
              ) : null}
              {target.alreadyLogged && loggedSets.length === 0 && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-primary">
                  <Check className="h-3.5 w-3.5" aria-hidden />
                  Already logged for this session
                </p>
              )}
            </div>
            <div className="mt-4 shrink-0 md:mt-0 md:w-56">
              <button
                type="button"
                onClick={onStartGymMode}
                className="w-full rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground"
              >
                Start Gym Mode
              </button>
              <p className="mt-2 hidden text-[11px] text-muted-foreground md:block">
                Timers, rest countdown, stay-awake.
              </p>
            </div>
          </section>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {exercises.map(({ row, meta, lib }) => {
              const done = setsFor(row.exercise_id);
              const t = targets.get(row.exercise_id);
              const vals = inputs[row.exercise_id] ?? {
                weight: t?.weight ?? 0,
                reps: t?.reps ?? row.reps_min,
                rpe: null,
              };
              const timed = Boolean(lib?.timed);
              const loadable = lib?.loadable ?? true;
              const setCount = t?.sets ?? row.target_sets;
              return (
                <div
                  key={row.id}
                  className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {lib?.name ?? meta?.name ?? "Exercise"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {setCount} sets · {formatReps(row.exercise_id, row.reps_min, row.reps_max)}
                        {timed ? "" : " reps"} · {row.rest_seconds}s rest
                        {row.rir != null && !timed ? ` · ${row.rir} in reserve` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                      {done.length}/{setCount}
                    </span>
                  </div>

                  {t ? <TargetLine target={t} units={guest.profile.units} /> : null}

                  {done.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5">
                      {done.map((s) => (
                        <li
                          key={s.id}
                          className="rounded-lg bg-primary/12 px-2 py-1 text-[11px] font-medium text-primary"
                        >
                          Set {s.set_number}:{" "}
                          {s.weight_kg != null && s.weight_kg > 0 ? `${s.weight_kg}${unit} × ` : ""}
                          {s.reps}
                          {timed ? "s" : ""}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className={cn("mt-auto grid gap-2", loadable ? "grid-cols-2" : "grid-cols-1")}>
                    {loadable && (
                      <label className="text-[11px] text-muted-foreground">
                        Weight ({unit})
                        <input
                          type="number"
                          inputMode="decimal"
                          className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                          value={vals.weight}
                          onChange={(e) =>
                            setInputs((prev) => ({
                              ...prev,
                              [row.exercise_id]: {
                                ...vals,
                                weight: Number(e.target.value),
                              },
                            }))
                          }
                        />
                      </label>
                    )}
                    <label className="text-[11px] text-muted-foreground">
                      {timed ? "Seconds" : "Reps"}
                      <input
                        type="number"
                        inputMode="numeric"
                        className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                        value={vals.reps}
                        onChange={(e) =>
                          setInputs((prev) => ({
                            ...prev,
                            [row.exercise_id]: {
                              ...vals,
                              reps: Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </label>
                  </div>
                  {!timed && (
                    <RpeChips
                      value={vals.rpe}
                      onChange={(rpe) =>
                        setInputs((prev) => ({
                          ...prev,
                          [row.exercise_id]: { ...vals, rpe },
                        }))
                      }
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => logSet(row.exercise_id, setCount)}
                    className="w-full rounded-2xl border border-border py-2.5 text-sm font-semibold"
                  >
                    Log set {done.length + 1}
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      {guest.workouts.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            History
          </h3>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {guest.workouts.map((w) => {
              const names = w.sets
                .map(
                  (s) =>
                    guest.exercises.find((e) => e.id === s.exercise_id)?.name,
                )
                .filter(Boolean);
              const unique = [...new Set(names)];
              return (
                <li
                  key={w.id}
                  className="rounded-2xl border border-border bg-card px-3 py-2.5 text-sm"
                >
                  <p className="font-medium">
                    {formatInTimezone(
                      w.started_at,
                      guest.profile.timezone,
                      "EEE, MMM d · h:mm a",
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {w.extra ? (
                      <span className="mr-1 rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        Extra
                      </span>
                    ) : null}
                    {w.day_label ? `${w.day_label} · ` : ""}
                    {w.sets.length} set{w.sets.length === 1 ? "" : "s"}
                    {unique.length
                      ? ` · ${unique.slice(0, 3).join(", ")}`
                      : ""}
                  </p>
                  {w.feedback ? (
                    <p className="mt-1 text-xs font-medium text-primary">
                      {w.feedback.headline}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function SettingsView({
  flags,
  guest,
  setGuest,
}: {
  flags: ReturnType<typeof useApp>["flags"];
  guest: NonNullable<ReturnType<typeof useApp>["guest"]>;
  setGuest: (s: typeof guest) => Promise<void>;
}) {
  const { user, refreshGuest } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [signOutBusy, setSignOutBusy] = useState(false);

  async function signUp() {
    setBusy(true);
    setMsg("");
    const res = await signUpWithEmailPassword(email, password);
    setMsg(res.error ?? "Check your email to confirm, then sign in.");
    setBusy(false);
  }

  async function signIn() {
    setBusy(true);
    setMsg("");
    const res = await signInWithEmailPassword(email, password, guest);
    setMsg(res.error ?? "Signed in. Your plan is synced.");
    setBusy(false);
  }

  async function testPush() {
    if (!flags.push) return;
    setMsg("Preparing notification…");
    const { subscribeWebPush } = await import("@/lib/web-push-client");
    const sub = await subscribeWebPush();
    if (!sub.ok) {
      setMsg(sub.error);
      return;
    }
    const res = await fetch("/api/push/test", { method: "POST" });
    if (res.ok) {
      setMsg("Test notification sent.");
      return;
    }
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    setMsg(data?.error || "Couldn't send a test notification right now.");
  }

  return (
    <div className="gp-page space-y-4 px-4 py-6 md:px-8 md:py-8">
      <h2 className="font-display text-2xl font-bold md:text-3xl">Profile</h2>

      <div className="gp-desk-split space-y-4 md:space-y-0">
        <div className="space-y-4">
          <ProfileSummaryCard
            profile={guest.profile}
            buddyProfile={guest.buddyProfile}
            checkIn={guest.checkIn}
            workouts={guest.workouts}
            plan={guest.plan}
            journeySync={guest.journeySync}
            syncedEmail={user?.email}
            onAdvanceLevel={() => {
              const next =
                guest.profile.experience_level === "beginner"
                  ? "intermediate"
                  : guest.profile.experience_level === "intermediate"
                    ? "advanced"
                    : null;
              if (!next) return;
              void (async () => {
                await advanceExperienceLevel(next);
                await refreshGuest();
              })();
            }}
          />

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="flex w-full items-center justify-between gap-3 rounded-3xl border border-border bg-card px-4 py-4 text-left"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold">Update profile</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Helps your trainer know you better
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>

          <button
            type="button"
            onClick={() => setRemindersOpen(true)}
            className="flex w-full items-center justify-between gap-3 rounded-3xl border border-border bg-card px-4 py-4 text-left"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold">Coach reminders</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Choose what your trainer nudges you about, and when
              </p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </div>

        <div className="space-y-4">
          <button
            type="button"
            className="w-full rounded-2xl border border-border py-2.5 text-sm"
            onClick={() => {
              const dark = document.documentElement.classList.toggle("dark");
              localStorage.setItem("theme", dark ? "dark" : "light");
            }}
          >
            Toggle light / dark theme
          </button>
          <label className="block text-sm">
            Time zone
            <input
              className="mt-1 w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm"
              value={guest.profile.timezone}
              onChange={(e) =>
                void setGuest({
                  ...guest,
                  profile: { ...guest.profile, timezone: e.target.value },
                })
              }
            />
          </label>

          {!flags.supabase && (
            <NotConfigured
              title="Accounts are unavailable right now"
              description="Your plan and progress are saved on this device."
            />
          )}

          {flags.supabase && !user && (
            <div className="space-y-3 rounded-3xl border border-border p-4">
              <GymPlannerLogo size="sm" variant="color" className="mb-1" />
              <p className="text-sm font-semibold">Sync across devices</p>
              <p className="text-xs text-muted-foreground">
                Google is the fastest way to keep Buddy and your plan
                everywhere.
              </p>
              <GoogleButton onError={setMsg} />
              <button
                type="button"
                className="w-full text-center text-xs font-medium text-muted-foreground underline"
                onClick={() => setShowEmail((v) => !v)}
              >
                {showEmail ? "Hide email options" : "Use email instead"}
              </button>
              {showEmail && (
                <div className="space-y-2 pt-1">
                  <input
                    className="w-full rounded-2xl border border-border px-3 py-2 text-sm"
                    placeholder="Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <input
                    type="password"
                    className="w-full rounded-2xl border border-border px-3 py-2 text-sm"
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      className="flex-1 rounded-2xl border py-2.5 text-sm"
                      onClick={() => void signIn()}
                    >
                      Sign in
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="flex-1 rounded-2xl bg-muted py-2.5 text-sm"
                      onClick={() => void signUp()}
                    >
                      Sign up
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {flags.supabase && user && (
            <button
              type="button"
              className="w-full rounded-2xl border border-border py-2.5 text-sm"
              onClick={() => setSignOutOpen(true)}
            >
              Sign out
            </button>
          )}

          {flags.push && user && (
            <button
              type="button"
              onClick={() => void testPush()}
              className="w-full rounded-2xl border border-border py-2.5 text-sm"
            >
              Send a test notification
            </button>
          )}
          {msg && <p className="text-xs text-muted-foreground">{msg}</p>}
          <div className="pt-2">
            <PwaRegister />
          </div>
          <SiteFooterLinks className="pt-2" />
          <div className="pt-3 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))]">
            <ProfileVersion />
          </div>
        </div>
      </div>

      <ProfileEditSheet
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={guest.profile}
        buddyProfile={guest.buddyProfile}
        onRefresh={refreshGuest}
      />

      {remindersOpen && (
        <RemindersSheet
          open
          onClose={() => setRemindersOpen(false)}
          guest={guest}
          onRefresh={refreshGuest}
        />
      )}

      <ConfirmDialog
        open={signOutOpen}
        title="Sign out?"
        body="You’ll stay signed out on this device until you sign in again. Local guest data on this device is kept."
        confirmLabel="Sign out"
        tone="default"
        busy={signOutBusy}
        onCancel={() => {
          if (!signOutBusy) setSignOutOpen(false);
        }}
        onConfirm={() => {
          void (async () => {
            setSignOutBusy(true);
            try {
              await signOut();
              setSignOutOpen(false);
            } finally {
              setSignOutBusy(false);
            }
          })();
        }}
      />
    </div>
  );
}
