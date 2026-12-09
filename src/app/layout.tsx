import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/providers/app-provider";
import { ModeBanner } from "@/components/mode-banner";
import { PwaRegister } from "@/components/pwa-register";
import { getRuntimeFeatureFlags } from "@/lib/env";
import { ThemeScript } from "@/components/theme-script";
import { GymPlannerLogo } from "@/components/brand/gym-planner-logo";
import { brandColors } from "@/lib/brand";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Gym Planner",
  description:
    "Multi-user gym planner with schedules, logging, and an Ollama-powered gym buddy. Works offline in guest mode.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    title: "Gym Planner",
    description: "Plan workouts and get to the gym on time.",
    images: [{ url: "/icons/og.png", width: 1200, height: 630, alt: "Gym Planner" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Gym Planner",
    description: "Plan workouts and get to the gym on time.",
    images: ["/icons/og.png"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: brandColors.ink },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const flags = getRuntimeFeatureFlags();

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans antialiased">
        <ThemeScript />
        <AppProvider flags={flags}>
          <header className="border-b border-border bg-card/50">
            <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
              <GymPlannerLogo size="sm" variant="color" />
              <span className="text-xs text-muted-foreground">Skillz147 · MIT</span>
            </div>
            <ModeBanner />
            <PwaRegister />
          </header>
          <main className="mx-auto flex w-full max-w-lg flex-1 flex-col">{children}</main>
        </AppProvider>
      </body>
    </html>
  );
}