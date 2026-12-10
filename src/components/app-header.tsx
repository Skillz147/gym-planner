"use client";

import { Settings, Trophy, UtensilsCrossed } from "lucide-react";
import { GymPlannerLogo } from "./brand/gym-planner-logo";
import "./app-chrome.css";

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
      className="gp-header__icon-btn"
      data-active={active ? "true" : undefined}
      style={{
        position: "relative",
        display: "inline-flex",
        width: "2.5rem",
        height: "2.5rem",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "9999px",
        border: 0,
        background: "transparent",
        color: active ? "var(--primary)" : "var(--muted-foreground)",
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

export function AppHeader({
  onOpenSettings,
  onOpenRewards,
  onOpenDiet,
  prestige = 0,
  trophyCount = 0,
  hasDietPlan = false,
}: {
  onOpenSettings: () => void;
  onOpenRewards: () => void;
  onOpenDiet: () => void;
  prestige?: number;
  trophyCount?: number;
  hasDietPlan?: boolean;
}) {
  return (
    <header className="gp-header">
      <div className="gp-header__row">
        <GymPlannerLogo size="sm" variant="color" />
        <div className="gp-header__actions">
          <HeaderIconButton
            label="Weekly diet"
            onClick={onOpenDiet}
            active={hasDietPlan}
          >
            <UtensilsCrossed className="size-5" />
            {hasDietPlan ? (
              <span
                style={{
                  position: "absolute",
                  right: 8,
                  top: 8,
                  width: 6,
                  height: 6,
                  borderRadius: 9999,
                  background: "var(--primary)",
                }}
              />
            ) : null}
          </HeaderIconButton>
          <button
            type="button"
            onClick={onOpenRewards}
            aria-label="Trophies"
            style={{
              position: "relative",
              display: "inline-flex",
              height: "2.5rem",
              alignItems: "center",
              gap: 4,
              borderRadius: 9999,
              border: 0,
              paddingInline: 8,
              background: "transparent",
              color: "var(--muted-foreground)",
              cursor: "pointer",
            }}
          >
            <Trophy className="size-5" />
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {prestige}
            </span>
            {trophyCount > 0 ? (
              <span
                style={{
                  position: "absolute",
                  right: -2,
                  top: -2,
                  display: "flex",
                  minWidth: 16,
                  height: 16,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 9999,
                  paddingInline: 4,
                  background: "var(--primary)",
                  color: "var(--primary-foreground)",
                  fontSize: 10,
                  fontWeight: 700,
                }}
              >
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
