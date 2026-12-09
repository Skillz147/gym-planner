"use client";

import { Settings, Trophy, UtensilsCrossed } from "lucide-react";
import { GymPlannerLogo } from "./brand/gym-planner-logo";
import { SyncStatusChip } from "./sync-status-chip";
import { cn } from "@/lib/utils";

export function AppHeader({
  onSignIn,
  onOpenSettings,
  onOpenRewards,
  onOpenDiet,
  prestige = 0,
  trophyCount = 0,
  hasDietPlan = false,
}: {
  onSignIn: () => void;
  onOpenSettings: () => void;
  onOpenRewards: () => void;
  onOpenDiet: () => void;
  prestige?: number;
  trophyCount?: number;
  hasDietPlan?: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-lg items-center justify-between gap-3 px-4 py-3">
        <GymPlannerLogo size="sm" variant="color" />
        <div className="flex items-center gap-1.5">
          <SyncStatusChip onSignIn={onSignIn} />
          <button
            type="button"
            onClick={onOpenDiet}
            className={cn(
              "relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              hasDietPlan && "text-primary",
            )}
            aria-label="Weekly diet"
          >
            <UtensilsCrossed className="h-5 w-5" />
            {hasDietPlan && (
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenRewards}
            className={cn(
              "relative flex h-9 items-center gap-1 rounded-full px-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            )}
            aria-label="Trophies"
          >
            <Trophy className="h-5 w-5" />
            <span className="text-xs font-semibold tabular-nums">{prestige}</span>
            {trophyCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {trophyCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Settings"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
}
