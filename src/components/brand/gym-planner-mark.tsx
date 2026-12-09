import { cn } from "@/lib/utils";

type GymPlannerMarkProps = {
  className?: string;
  /** Hole at the clock pivot; defaults to page background in mono mode. */
  pivotFill?: string;
  /** `color` = brand lime; `mono` = currentColor for UI chrome. */
  variant?: "color" | "mono";
  title?: string;
};

const STROKE = 5.25;

export function GymPlannerMark({
  className,
  pivotFill,
  variant = "color",
  title,
}: GymPlannerMarkProps) {
  const stroke = variant === "mono" ? "currentColor" : "#C6FF3D";
  const fill = variant === "mono" ? "currentColor" : "#C6FF3D";
  const pivot =
    pivotFill ?? (variant === "mono" ? "var(--background)" : "#0B0F14");

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      fill="none"
      className={cn("shrink-0", className)}
      role={title ? "img" : "presentation"}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      <g
        stroke={stroke}
        strokeWidth={STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M 18.82 32 A 36 36 0 0 1 81.18 32" />
        <path d="M 81.18 68 A 36 36 0 0 1 18.82 68" />
        <line x1="29" y1="50" x2="71" y2="50" />
        <line x1="50" y1="50" x2="50" y2="36.5" />
        <line x1="50" y1="50" x2="61.5" y2="39" />
      </g>
      <rect x="7.5" y="42.5" width="7" height="15" rx="2.75" fill={fill} />
      <rect x="13.5" y="39" width="9.5" height="22" rx="3" fill={fill} />
      <rect x="85.5" y="42.5" width="7" height="15" rx="2.75" fill={fill} />
      <rect x="77" y="39" width="9.5" height="22" rx="3" fill={fill} />
      <circle cx="50" cy="50" r="4.25" fill={pivot} />
    </svg>
  );
}