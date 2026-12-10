"use client";

import type { LucideIcon } from "lucide-react";
import { Calendar, ClipboardList, Home, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";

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
  return (
    <nav
      aria-label="Main"
      className="app-tabbar shrink-0 border-t border-border bg-background"
    >
      <div className="mx-auto grid h-12 w-full max-w-lg grid-cols-4">
        {TABS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              className={cn(
                "flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon
                className="size-5"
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
