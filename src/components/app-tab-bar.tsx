"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { LucideIcon } from "lucide-react";
import { Calendar, ClipboardList, Home, Wrench } from "lucide-react";
import "./app-chrome.css";

export type AppTabId = "home" | "schedule" | "log" | "equipment";

const TABS: { id: AppTabId; label: string; Icon: LucideIcon }[] = [
  { id: "home", label: "Home", Icon: Home },
  { id: "schedule", label: "Schedule", Icon: Calendar },
  { id: "log", label: "Log", Icon: ClipboardList },
  { id: "equipment", label: "Gears", Icon: Wrench },
];

export function AppTabBar({
  tab,
  onChange,
}: {
  tab: AppTabId | "settings";
  onChange: (tab: AppTabId) => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const bar = (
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

  /* Portal to <body> so no app-shell / overflow ancestor can offset fixed. */
  if (!mounted) return null;
  return createPortal(bar, document.body);
}
