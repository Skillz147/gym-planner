"use client";

import { createClient } from "@/lib/supabase/client";
import { getPublicEnv } from "@/lib/env.public";
import type { GuestStore } from "@/lib/guest/types";

function appUrl(): string {
  // The browser origin is what holds the PKCE cookies, so it must be the redirect target.
  if (typeof window !== "undefined") return window.location.origin;
  const env = getPublicEnv();
  if (env.NEXT_PUBLIC_APP_URL) return env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  return "http://localhost:3000";
}

export const SIGN_IN_ERROR = "We couldn't sign you in. Please try again.";

export async function signInWithGoogle(
  next = "/",
): Promise<{ error?: string }> {
  const supabase = createClient();
  if (!supabase) return { error: "Accounts are unavailable right now." };
  try {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${appUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
        queryParams: { prompt: "select_account" },
      },
    });
    return error ? { error: SIGN_IN_ERROR } : {};
  } catch {
    return { error: SIGN_IN_ERROR };
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
  guest: GuestStore,
): Promise<{ error?: string; migrated?: boolean }> {
  const supabase = createClient();
  if (!supabase) return { error: "Accounts are unavailable right now." };
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  if (data.user) {
    const { migrateGuestToSupabase } = await import("@/lib/guest/migrate-to-supabase");
    await migrateGuestToSupabase(supabase, data.user.id, guest);
    return { migrated: true };
  }
  return {};
}

export async function signUpWithEmailPassword(
  email: string,
  password: string,
): Promise<{ error?: string; needsConfirm?: boolean }> {
  const supabase = createClient();
  if (!supabase) return { error: "Accounts are unavailable right now." };
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${appUrl()}/auth/callback?next=/` },
  });
  if (error) return { error: error.message };
  return { needsConfirm: true };
}

export async function signOut(): Promise<void> {
  const supabase = createClient();
  await supabase?.auth.signOut();
}

/** After OAuth redirect, migrate local guest data once. */
export async function migrateGuestIfNeeded(guest: GuestStore): Promise<boolean> {
  const supabase = createClient();
  if (!supabase) return false;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  // A blank guest profile must never overwrite an existing account.
  if (!guest.profile.onboarding_completed_at) return false;
  const key = `gym-planner-migrated-${user.id}`;
  try {
    if (localStorage.getItem(key) === "1") return false;
  } catch {
    /* continue */
  }
  const { migrateGuestToSupabase } = await import("@/lib/guest/migrate-to-supabase");
  await migrateGuestToSupabase(supabase, user.id, guest);
  try {
    localStorage.setItem(key, "1");
  } catch {
    /* ignore */
  }
  return true;
}