"use client";

import { cn } from "@/lib/utils";

/** Multi- or single-select pill chips (onboarding, profile, reminders). */
export function ChipGroup<T extends string | number>({
  label,
  hint,
  options,
  value,
  onChange,
  multiple = true,
  max,
  className,
  columns,
}: {
  label?: string;
  hint?: string;
  options: { value: T; label: string }[];
  value: T[];
  onChange: (next: T[]) => void;
  multiple?: boolean;
  max?: number;
  className?: string;
  columns?: number;
}) {
  return (
    <div className={cn("w-full", className)}>
      {label ? <p className="text-sm font-medium text-muted-foreground">{label}</p> : null}
      {hint ? <p className="mt-0.5 text-[11px] text-muted-foreground">{hint}</p> : null}
      <div
        className={cn("mt-2 gap-2", columns ? "grid" : "flex flex-wrap")}
        style={columns ? { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } : undefined}
      >
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (!multiple) return onChange([o.value]);
                if (on) return onChange(value.filter((v) => v !== o.value));
                const next = [...value, o.value];
                onChange(max && next.length > max ? next.slice(next.length - max) : next);
              }}
              className={cn(
                "rounded-xl border px-3 py-2 text-center text-xs font-semibold transition-colors",
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:border-primary/40",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const WEEKDAY_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
  { value: 0, label: "Sun" },
];
