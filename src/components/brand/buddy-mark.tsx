import { cn } from "@/lib/utils";

/** Buddy trainer mark — dumbbell + pulse, pairs with GymPlannerMark. */
export function BuddyMark({
  className,
  variant = "color",
  title,
}: {
  className?: string;
  variant?: "color" | "mono";
  title?: string;
}) {
  const stroke = variant === "mono" ? "currentColor" : "#C6FF3D";
  const fill = variant === "mono" ? "currentColor" : "#C6FF3D";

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
      <circle cx="50" cy="38" r="16" stroke={stroke} strokeWidth="5" />
      <path
        d="M28 72c0-12 10-20 22-20s22 8 22 20"
        stroke={stroke}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M42 36h16M50 28v16"
        stroke={fill}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M22 78h12M66 78h12"
        stroke={stroke}
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
