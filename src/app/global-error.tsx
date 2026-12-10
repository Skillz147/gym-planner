"use client";

import { useEffect } from "react";
import { Barlow_Condensed, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeScript } from "@/components/theme-script";
import { brandColors } from "@/lib/brand";
import { siteConfig } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const barlowCondensed = Barlow_Condensed({
  variable: "--font-barlow-condensed",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html
      lang={siteConfig.language}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${barlowCondensed.variable} h-full`}
    >
      <body className="app-shell bg-background text-foreground font-sans antialiased">
        <ThemeScript />
        <main className="page-safe flex min-h-0 w-full flex-1 flex-col items-center justify-center overflow-hidden px-5 text-center">
          <p
            className="text-[11px] font-semibold uppercase tracking-[0.18em]"
            style={{ color: brandColors.lime }}
          >
            Error
          </p>
          <h1 className="mt-2 max-w-md font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Something went wrong
          </h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Gym Planner couldn’t finish loading. Try again, or refresh the
            page.
          </p>
          <div className="mt-8 flex w-full max-w-sm flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex items-center justify-center rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
            >
              Try again
            </button>
            <a
              href="/"
              className="inline-flex items-center justify-center rounded-2xl border border-border px-5 py-3 text-sm font-medium text-muted-foreground"
            >
              Back home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
