"use client";

import { Settings, Trophy, UtensilsCrossed } from "lucide-react";
import { GymPlannerLogo } from "./brand/gym-planner-logo";
import { SyncStatusChip } from "./sync-status-chip";
import { cn } from "@/lib/utils";

function HeaderIconButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        "relative inline-flex size-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        active && "text-primary",
      )}
    >
      {children}
    </button>
  );
}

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
    <header className="app-header shrink-0 border-b border-border bg-background">
      <div className="mx-auto flex h-12 w-full max-w-lg items-center justify-between gap-2 px-3">
        <GymPlannerLogo size="sm" variant="color" />
        <div className="flex items-center gap-0.5">
          <SyncStatusChip onSignIn={onSignIn} />
          <HeaderIconButton
            label="Weekly diet"
            onClick={onOpenDiet}
            active={hasDietPlan}
          >
            <UtensilsCrossed className="size-5" />
            {hasDietPlan ? (
              <span className="absolute right-2 top-2 size-1.5 rounded-full bg-primary" />
            ) : null}
          </HeaderIconButton>
          <button
            type="button"
            onClick={onOpenRewards}
            aria-label="Trophies"
            className="relative inline-flex h-10 items-center gap-1 rounded-full px-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Trophy className="size-5" />
            <span className="text-xs font-semibold tabular-nums">{prestige}</span>
            {trophyCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                {trophyCount}
              </span>
            ) : null}
          </button>
          <HeaderIconButton label="Settings" onClick={onOpenSettings}>
            <Settings className="size-5" />
          </HeaderIconButton>
        </div>
      </div>
    </header>
  );
}
