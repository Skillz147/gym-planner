import type { Metadata } from "next";
import Link from "next/link";
import { allEarnTrophies } from "@/lib/earn";
import { rarityLabel } from "@/lib/trophies";
import { absoluteUrl, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Trophy catalog",
  description:
    "Hard-earned Gym Planner trophies — streaks, workouts, and iron will. No participation medals.",
  alternates: { canonical: absoluteUrl("/earn") },
  openGraph: {
    title: `Trophies · ${siteConfig.name}`,
    description: "Hard-earned trophies. Show up or they stay locked.",
    url: absoluteUrl("/earn"),
  },
};

export default function EarnIndexPage() {
  const trophies = allEarnTrophies();

  return (
    <article className="page-safe flex-1 overflow-y-auto px-5 text-foreground">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
        {siteConfig.name}
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">
        Trophy catalog
      </h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Hard trophies only. Miss a day and streaks die. Share your earn page when
        you unlock one.
      </p>

      <ul className="mt-8 space-y-3">
        {trophies.map((t) => (
          <li key={t.id}>
            <Link
              href={`/earn/${t.id}`}
              className="block rounded-2xl border border-border bg-card px-4 py-3 transition hover:border-primary/40"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold tracking-tight">
                    {t.title}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{t.body}</p>
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {t.requirement}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                    {rarityLabel(t.rarity)}
                  </p>
                  <p className="mt-1 text-xs font-semibold">+{t.prestige}</p>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <Link
        href="/"
        className="mt-10 inline-flex rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
      >
        Open Gym Planner
      </Link>
    </article>
  );
}
