import { GymPlannerLogo } from "./gym-planner-logo";

export function AppLoading({ label = "Loading your plan…" }: { label?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-16">
      <GymPlannerLogo size="lg" variant="color" />
      <p className="text-sm text-muted-foreground animate-pulse">{label}</p>
    </div>
  );
}