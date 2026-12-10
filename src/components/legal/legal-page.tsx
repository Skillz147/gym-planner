import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowLeft } from "lucide-react";
import { SiteFooterLinks } from "./site-footer-links";

export const LEGAL_EFFECTIVE_DATE = "December 10, 2026";

export type LegalSection = {
  id: string;
  title: string;
  icon: LucideIcon;
  body: React.ReactNode;
};

export function LegalPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <article className="flex-1 page-safe flex-1 overflow-y-auto px-5 text-foreground">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Back to Gym Planner
      </Link>
      <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
        Gym Planner
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-xs text-muted-foreground">
        Effective {LEGAL_EFFECTIVE_DATE}
      </p>
      <div className="mt-4 text-sm leading-relaxed text-muted-foreground">{intro}</div>

      <div className="mt-8 space-y-8">
        {sections.map(({ id, title: sectionTitle, icon: Icon, body }) => (
          <section key={id} id={id} aria-labelledby={`${id}-heading`}>
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <h2
                id={`${id}-heading`}
                className="font-display text-xl font-bold tracking-tight"
              >
                {sectionTitle}
              </h2>
            </div>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground [&_a]:text-foreground [&_a]:underline [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
              {body}
            </div>
          </section>
        ))}
      </div>

      <SiteFooterLinks className="mt-12 border-t border-border pt-6" />
    </article>
  );
}
