import type { Metadata } from "next";
import Link from "next/link";
import { absoluteUrl, siteConfig } from "@/lib/site";
import { SiteFooterLinks } from "@/components/legal/site-footer-links";

export const metadata: Metadata = {
  title: "About",
  description: siteConfig.description,
  alternates: {
    canonical: absoluteUrl("/about"),
  },
  openGraph: {
    title: `About ${siteConfig.name}`,
    description: siteConfig.description,
    url: absoluteUrl("/about"),
  },
};

export default function AboutPage() {
  return (
    <article className="page-safe flex-1 overflow-y-auto px-5 text-foreground">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
        {siteConfig.name}
      </p>
      <h1 className="mt-2 font-display text-4xl font-bold tracking-tight">
        About
      </h1>
      <p className="mt-4 text-base leading-relaxed text-muted-foreground">
        {siteConfig.description}
      </p>

      <h2 className="mt-10 font-display text-2xl font-bold tracking-tight">
        What you get
      </h2>
      <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
        {siteConfig.features.map((feature) => (
          <li key={feature} className="flex gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-10 font-display text-2xl font-bold tracking-tight">
        Who it is for
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Beginners building a habit, intermediate lifters who want denser
        programming from real logs, and anyone who wants meal + session
        reminders without another cluttered fitness social feed.
      </p>

      <h2 className="mt-10 font-display text-2xl font-bold tracking-tight">
        Privacy-minded by default
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        Guest mode keeps plans, logs, diet, and gear on your device. Optional
        sign-in syncs when you want backups and server push — not required to
        train.
      </p>

      <div className="mt-12 flex flex-wrap gap-3">
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          Open Gym Planner
        </Link>
        <a
          href="/llms.txt"
          className="inline-flex items-center justify-center rounded-2xl border border-border px-5 py-3 text-sm font-medium text-muted-foreground"
        >
          llms.txt
        </a>
      </div>
      <SiteFooterLinks className="mt-12 border-t border-border pt-6" />
    </article>
  );
}
