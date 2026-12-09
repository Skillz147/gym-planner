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
          Saved on this device. Create an account to sync across devices.
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5">
          <Cloud className="h-3.5 w-3.5" />
          Create an account in Settings to sync across devices.
        </span>
      )}
    </div>
  );
}