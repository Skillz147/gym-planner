import { GymPlannerLogo } from "@/components/brand/gym-planner-logo";

export function SystemPage({
  eyebrow,
  title,
  body,
  children,
}: {
  eyebrow: string;
  title: string;
  body: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-safe flex flex-1 flex-col items-center justify-center px-5 text-center">
      <GymPlannerLogo size="lg" variant="color" className="justify-center" />
      <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
        {eyebrow}
      </p>
      <h1 className="mt-2 max-w-md font-display text-3xl font-bold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
      {children ? (
        <div className="mt-8 flex w-full max-w-sm flex-col gap-2 sm:flex-row sm:justify-center">
          {children}
        </div>
      ) : null}
    </div>
  );
}
