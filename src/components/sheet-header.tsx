"use client";

import type { LucideIcon } from "lucide-react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function SheetHeader({
  title,
  subtitle,
  eyebrow,
  icon: Icon,
  meta,
  onClose,
  closeLabel = "Close",
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  icon?: LucideIcon;
  meta?: string[];
  onClose: () => void;
  closeLabel?: string;
}) {
  return (
    <header className="gp-sheet-header">
      <div className="gp-sheet-handle" aria-hidden />
      <div className="gp-sheet-header__row">
        <div className="gp-sheet-header__main">
          {Icon ? (
            <div className="gp-sheet-header__icon" aria-hidden>
              <Icon className="h-5 w-5" strokeWidth={2.25} />
            </div>
          ) : null}
          <div className="min-w-0 flex-1">
            {eyebrow ? <p className="gp-sheet-header__eyebrow">{eyebrow}</p> : null}
            <h2 className="gp-sheet-header__title">{title}</h2>
            {subtitle ? (
              <p className="gp-sheet-header__subtitle">{subtitle}</p>
            ) : null}
            {meta && meta.length > 0 ? (
              <div className="gp-sheet-header__meta">
                {meta.map((item) => (
                  <span key={item} className="gp-sheet-chip">
                    {item}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="gp-sheet-close"
          aria-label={closeLabel}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}

export function SheetSectionLabel({
  children,
  tone = "muted",
}: {
  children: React.ReactNode;
  tone?: "muted" | "primary";
}) {
  return (
    <p
      className={cn(
        "mb-2 text-[10px] font-semibold uppercase tracking-[0.14em]",
        tone === "primary" ? "text-primary" : "text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}
