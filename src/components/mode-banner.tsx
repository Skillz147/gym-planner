"use client";

import { Cloud, HardDrive } from "lucide-react";
import { useApp } from "./providers/app-provider";

export function ModeBanner() {
  const { flags, user } = useApp();
  if (flags.supabase && user) return null;

  return (
    <div className="border-b border-border bg-muted/40 px-4 py-2 text-center text-xs text-muted-foreground">
      {flags.guestMode ? (
        <span className="inline-flex items-center gap-1.5">
          <HardDrive className="h-3.5 w-3.5" />
          Guest mode — data stays on this device until you connect Supabase.
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5">
          <Cloud className="h-3.5 w-3.5" />
          Cloud sign-in available — connect in Settings to sync across devices.
        </span>
      )}
    </div>
  );
}