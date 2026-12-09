"use client";

import {
  Award,
  Crown,
  Flame,
  Medal,
  Shield,
  Star,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  rarityLabel,
  type TrophyDef,
  type TrophyIconId,
  type TrophyRarity,
} from "@/lib/trophies";

const ICONS: Record<TrophyIconId, LucideIcon> = {
  flame: Flame,
  medal: Medal,
  trophy: Trophy,
  shield: Shield,
  crown: Crown,
  star: Star,
  award: Award,
};

const RARITY_RING: Record<TrophyRarity, string> = {
  rare: "border-lime-500/70 text-lime-400 shadow-[0_0_0_1px_rgba(132,204,22,0.25)]",
  epic: "border-violet-400/80 text-violet-300 shadow-[0_0_0_1px_rgba(167,139,250,0.3)]",
  legendary:
    "border-amber-400 text-amber-300 shadow-[0_0_0_1px_rgba(251,191,36,0.35)]",
};

const RARITY_BG: Record<TrophyRarity, string> = {
  rare: "bg-lime-500/10",
  epic: "bg-violet-500/10",
  legendary: "bg-amber-500/15",
};

/** Hex-style achievement badge — Lucide icons (MIT), GitHub-achievement inspired. */
export function TrophyBadge({
  trophy,
  locked = false,
  size = "md",
  className,
}: {
  trophy: Pick<TrophyDef, "icon" | "rarity" | "title">;
  locked?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const Icon = ICONS[trophy.icon] ?? Trophy;
  const dim =
    size === "lg" ? "h-28 w-28" : size === "sm" ? "h-12 w-12" : "h-16 w-16";
  const iconSize =
    size === "lg" ? "h-10 w-10" : size === "sm" ? "h-5 w-5" : "h-7 w-7";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center",
        dim,
        className,
      )}
      title={`${trophy.title} · ${rarityLabel(trophy.rarity)}`}
    >
      <div
        className={cn(
          "absolute inset-0 rotate-0 rounded-[22%] border-2",
          locked
            ? "border-border/60 bg-muted/40 text-muted-foreground"
            : cn(RARITY_RING[trophy.rarity], RARITY_BG[trophy.rarity]),
        )}
        style={{ clipPath: "polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)" }}
      />
      <div
        className={cn(
          "relative z-10 flex items-center justify-center",
          locked && "opacity-40 grayscale",
        )}
      >
        <Icon className={iconSize} strokeWidth={1.75} aria-hidden />
      </div>
    </div>
  );
}

export function TrophyRarityChip({ rarity }: { rarity: TrophyRarity }) {
  return (
    <span
      className={cn(
        "rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
        rarity === "legendary" && "bg-amber-500/15 text-amber-300",
        rarity === "epic" && "bg-violet-500/15 text-violet-300",
        rarity === "rare" && "bg-lime-500/15 text-lime-400",
      )}
    >
      {rarityLabel(rarity)}
    </span>
  );
}
