"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { RuntimeFeatureFlags } from "@/lib/env.public";
import {
  completeGuestOnboarding,
  loadGuestStore,
  saveGuestStore,
} from "@/lib/guest/repository";
import type { GuestStore } from "@/lib/guest/types";
import { createClient } from "@/lib/supabase/client";
import type { User } from "@supabase/supabase-js";

type AppContextValue = {
  flags: RuntimeFeatureFlags;
  guest: GuestStore | null;
  refreshGuest: () => Promise<void>;
  setGuest: (store: GuestStore) => Promise<void>;
  completeOnboarding: (
    profile: Parameters<typeof completeGuestOnboarding>[0],
  ) => Promise<GuestStore>;
  user: User | null;
  loading: boolean;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  flags,
  children,
}: {
  flags: RuntimeFeatureFlags;
  children: React.ReactNode;
}) {
  const [guest, setGuestState] = useState<GuestStore | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshGuest = useCallback(async () => {
    const store = await loadGuestStore();
    setGuestState(store);
  }, []);

  const setGuest = useCallback(async (store: GuestStore) => {
    await saveGuestStore(store);
    setGuestState(store);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await refreshGuest();
      if (flags.supabase) {
        const supabase = createClient();
        if (supabase) {
          const { data } = await supabase.auth.getUser();
          if (mounted) setUser(data.user);
          if (data.user) {
            const {
              hydrateAccountFromRemote,
              hydrateCheckInFromRemote,
            } = await import("@/lib/guest/repository");
            await hydrateAccountFromRemote(data.user.id);
            const hydrated = await hydrateCheckInFromRemote(data.user.id);
            if (mounted) setGuestState(hydrated);
          }
          supabase.auth.onAuthStateChange((event, session) => {
            if (!mounted) return;
            setUser(session?.user ?? null);
            if (
              session?.user &&
              (event === "SIGNED_IN" || event === "INITIAL_SESSION")
            ) {
              void (async () => {
                const {
                  hydrateAccountFromRemote,
                  hydrateCheckInFromRemote,
                } = await import("@/lib/guest/repository");
                await hydrateAccountFromRemote(session.user.id);
                const hydrated = await hydrateCheckInFromRemote(
                  session.user.id,
                );
                if (mounted) setGuestState(hydrated);
              })();
            }
          });
        }
      }
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [flags.supabase, refreshGuest]);

  // Realtime: keep check-ins/streak in sync from DB while signed in
  useEffect(() => {
    if (!flags.supabase || !user) return;
    const supabase = createClient();
    if (!supabase) return;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function pullOnly() {
      const { hydrateCheckInFromRemote } = await import("@/lib/guest/repository");
      const store = await hydrateCheckInFromRemote(user!.id, { pushLocal: false });
      setGuestState(store);
    }

    function schedulePull() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void pullOnly();
      }, 250);
    }

    const channel = supabase
      .channel(`check-in:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "daily_check_ins",
          filter: `user_id=eq.${user.id}`,
        },
        schedulePull,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "check_in_progress",
          filter: `user_id=eq.${user.id}`,
        },
        schedulePull,
      )
      .subscribe();

    void (async () => {
      const {
        hydrateAccountFromRemote,
        hydrateCheckInFromRemote,
      } = await import("@/lib/guest/repository");
      await hydrateAccountFromRemote(user.id);
      const store = await hydrateCheckInFromRemote(user.id);
      setGuestState(store);
    })();

    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [flags.supabase, user]);

  const completeOnboarding = useCallback(
    async (profile: Parameters<typeof completeGuestOnboarding>[0]) => {
      const store = await completeGuestOnboarding(profile);
      setGuestState(store);
      const supabase = createClient();
      if (supabase && user) {
        await supabase
          .from("profiles")
          .update({
            display_name: profile.display_name ?? store.profile.display_name,
            experience_level: profile.experience_level,
            goal: profile.goal,
            days_per_week: profile.days_per_week,
            session_length_minutes: profile.session_length_minutes,
            preferred_training_times: profile.preferred_training_times,
            injuries_limitations: profile.injuries_limitations,
            training_location: profile.training_location,
            units: profile.units,
            height_cm: store.profile.height_cm,
            weight_kg: store.profile.weight_kg,
            age_years: store.profile.age_years,
            sex: store.profile.sex,
            onboarding_completed_at: store.profile.onboarding_completed_at,
          })
          .eq("id", user.id);
        await supabase
          .from("profiles")
          .update({
            equipment_access: store.profile.equipment_access,
            injury_areas: store.profile.injury_areas,
            focus_areas: store.profile.focus_areas,
            preferred_split: store.profile.preferred_split,
            training_days: store.profile.training_days,
          })
          .eq("id", user.id);
        const { instantiatePlanFromTemplate } = await import("@/lib/plan-actions");
        await instantiatePlanFromTemplate(supabase, user.id, profile);
      }
      return store;
    },
    [user],
  );

  const value = useMemo(
    () => ({
      flags,
      guest,
      refreshGuest,
      setGuest,
      completeOnboarding,
      user,
      loading,
    }),
    [flags, guest, refreshGuest, setGuest, completeOnboarding, user, loading],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}