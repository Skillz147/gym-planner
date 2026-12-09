import { cn } from "@/lib/utils";
import { GymPlannerMark } from "./gym-planner-mark";

type GymPlannerLogoProps = {
  className?: string;
  markClassName?: string;
  wordmarkClassName?: string;
  variant?: "color" | "mono";
  /** `sm` for header, `lg` for splash/onboarding. */
  size?: "sm" | "lg";
  showWordmark?: boolean;
};

const sizes = {
  sm: { mark: "h-8 w-8", text: "text-base" },
  lg: { mark: "h-14 w-14", text: "text-2xl" },
} as const;

export function GymPlannerLogo({
  className,
  markClassName,
  wordmarkClassName,
  variant = "color",
  size = "sm",
  showWordmark = true,
}: GymPlannerLogoProps) {
  const s = sizes[size];
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <GymPlannerMark
        className={cn(s.mark, markClassName)}
        variant={variant}
        title="Gym Planner"
      />
      {showWordmark ? (
        <span
          className={cn(
            "font-semibold tracking-tight",
            s.text,
            variant === "color" ? "text-foreground" : undefined,
            wordmarkClassName,
          )}
        >
          Gym{" "}
          <span className={variant === "color" ? "text-brand-lime" : undefined}>
            Planner
          </span>
        </span>
      ) : null}
    </div>
  );
}