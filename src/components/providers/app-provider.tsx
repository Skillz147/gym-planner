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
      return store;
    },
    [],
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