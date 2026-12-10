import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { earnPageUrl, isTrophyId, resolveEarnTrophy } from "@/lib/earn";
import { rarityLabel } from "@/lib/trophies";
import { absoluteUrl, siteConfig } from "@/lib/site";

type PageProps = {
  params: Promise<{ trophyId: string }>;
  searchParams: Promise<{ name?: string }>;
};

export async function generateStaticParams() {
  const { allEarnTrophies } = await import("@/lib/earn");
  return allEarnTrophies().map((t) => ({ trophyId: t.id }));
}

/** Metadata from the trophy id only — keep searchParams out of the static shell. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ trophyId: string }>;
}): Promise<Metadata> {
  const { trophyId } = await params;
  const trophy = resolveEarnTrophy(trophyId);
  if (!trophy) return { title: "Trophy" };

  const title = `${trophy.title} · Gym Planner trophy`;
  const description = `${trophy.body} ${trophy.requirement}. +${trophy.prestige} prestige.`;

  return {
    title,
    description,
    alternates: { canonical: earnPageUrl(trophy.id) },
    openGraph: {
      title,
      description,
      url: earnPageUrl(trophy.id),
      images: [
        { url: "/icons/og.png", width: 1200, height: 630, alt: trophy.title },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/icons/og.png"],
    },
  };
}

function EarnFallback() {
  return (
    <article className="page-safe flex-1 overflow-y-auto px-5 text-foreground">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
        Trophy earn sheet
      </p>
      <div className="mt-4 h-8 w-2/3 animate-pulse rounded-lg bg-muted" />
      <div className="mt-4 h-20 w-full animate-pulse rounded-lg bg-muted" />
    </article>
  );
}

async function EarnTrophyContent({ params, searchParams }: PageProps) {
  const { trophyId } = await params;
  const { name } = await searchParams;
  if (!isTrophyId(trophyId)) notFound();
  const trophy = resolveEarnTrophy(trophyId);
  if (!trophy) notFound();

  const athlete = name?.trim().slice(0, 40) || null;
  const rarity = rarityLabel(trophy.rarity);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: trophy.title,
    description: trophy.body,
    isPartOf: {
      "@type": "WebSite",
      name: siteConfig.name,
      url: absoluteUrl("/"),
    },
    about: {
      "@type": "Thing",
      name: trophy.title,
      description: `${rarity} trophy · ${trophy.requirement}`,
    },
  };

  return (
    <article className="page-safe flex-1 overflow-y-auto px-5 text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
        Trophy earn sheet
      </p>
      <p className="mt-3 inline-flex rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-primary">
        {rarity}
      </p>
      <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">
        {trophy.title}
      </h1>
      {athlete ? (
        <p className="mt-2 text-sm font-medium text-foreground">
          Earned by <span className="text-primary">{athlete}</span>
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          Hard-earned on {siteConfig.name}
        </p>
      )}
      <p className="mt-4 text-base leading-relaxed text-muted-foreground">
        {trophy.body}
      </p>
      <p className="mt-4 text-sm font-semibold">
        +{trophy.prestige} prestige · {trophy.requirement}
      </p>

      <div className="mt-10 flex flex-wrap gap-3">
        <Link
          href="/"
          className="inline-flex rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
        >
          Earn yours in Gym Planner
        </Link>
        <Link
          href="/earn"
          className="inline-flex rounded-2xl border border-border px-5 py-3 text-sm font-medium text-muted-foreground"
        >
          All trophies
        </Link>
      </div>
    </article>
  );
}

export default function EarnTrophyPage(props: PageProps) {
  return (
    <Suspense fallback={<EarnFallback />}>
      <EarnTrophyContent {...props} />
    </Suspense>
  );
}
