import type { Metadata } from "next";
import Link from "next/link";
import { SystemPage } from "@/components/system-page";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Page not found",
  description: `That page isn’t part of ${siteConfig.name}.`,
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <SystemPage
      eyebrow="404"
      title="Page not found"
      body="That link doesn’t lead anywhere in Gym Planner. Head home to open your program, or check the URL."
    >
      <Link
        href="/"
        className="inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
      >
        Back to Gym Planner
      </Link>
      <Link
        href="/about"
        className="inline-flex items-center justify-center rounded-2xl border border-border px-5 py-3 text-sm font-medium text-muted-foreground"
      >
        About
      </Link>
    </SystemPage>
  );
}
