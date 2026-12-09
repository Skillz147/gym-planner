"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { RuntimeFeatureFlags } from "@/lib/env";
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
          supabase.auth.onAuthStateChange((_e, session) => {
            if (mounted) setUser(session?.user ?? null);
          });
        }
      }
      if (mounted) setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [flags.supabase, refreshGuest]);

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
            onboarding_completed_at: store.profile.onboarding_completed_at,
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