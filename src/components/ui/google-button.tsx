"use client";

import { useState } from "react";
import { signInWithGoogle } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { GoogleMark } from "./google-mark";

export const AUTH_ERROR_MESSAGE =
  "We couldn't sign you in. Please try again.";

/** "Continue with Google" — callers decide when to render it (only when accounts are available). */
export function GoogleButton({
  onError,
  next = "/",
  className,
}: {
  onError?: (message: string) => void;
  next?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);

  async function start() {
    setBusy(true);
    onError?.("");
    const { error } = await signInWithGoogle(next);
    if (error) {
      onError?.(error);
      setBusy(false);
    }
    // On success the browser navigates away; keep the busy state.
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void start()}
      className={cn(
        "flex w-full items-center justify-center gap-3 rounded-2xl border border-border bg-white py-3 text-sm font-semibold text-neutral-800 shadow-sm transition hover:bg-neutral-50 disabled:opacity-60",
        className,
      )}
    >
      <GoogleMark className="h-5 w-5 shrink-0" />
      {busy ? "Opening Google…" : "Continue with Google"}
    </button>
  );
}
