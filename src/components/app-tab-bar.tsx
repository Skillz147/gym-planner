"use client";

import type { LucideIcon } from "lucide-react";
import {
  Calendar,
  ClipboardList,
  Dumbbell,
  Home,
  UserRound,
} from "lucide-react";

export type AppTabId =
  | "home"
  | "schedule"
  | "log"
  | "equipment"
  | "settings";

const TABS: { id: AppTabId; label: string; Icon: LucideIcon }[] = [
  { id: "home", label: "Home", Icon: Home },
  { id: "schedule", label: "Schedule", Icon: Calendar },
  { id: "log", label: "Log", Icon: ClipboardList },
  { id: "equipment", label: "Gears", Icon: Dumbbell },
  { id: "settings", label: "Profile", Icon: UserRound },
];

export function AppTabBar({
  tab,
  onChange,
}: {
  tab: AppTabId;
  onChange: (tab: AppTabId) => void;
}) {
  return (
    <nav className="gp-tabbar" aria-label="Main">
      <div className="gp-tabbar__row">
        {TABS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              className="gp-tabbar__btn"
              data-active={active ? "true" : "false"}
              onClick={() => onChange(id)}
            >
              <Icon
                className="gp-tabbar__icon"
                strokeWidth={active ? 2.25 : 1.75}
                aria-hidden
              />
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
