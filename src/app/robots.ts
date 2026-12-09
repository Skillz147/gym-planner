import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

/**
 * Crawler policy:
 * - Allow Google / Bing / AI *search* bots on public pages
 * - Block app APIs, auth callbacks, and cron
 * - Opt out of pure training scrapers that don't power search answers
 */
export default function robots(): MetadataRoute.Robots {
  const sitemap = absoluteUrl("/sitemap.xml");
  const host = absoluteUrl("/");

  const disallowPrivate = ["/api/", "/auth/"];

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: "Googlebot",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: "Google-Extended",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: "Bingbot",
        allow: "/",
        disallow: disallowPrivate,
      },
      // ChatGPT / OpenAI search (keep GPTBot blocked for training-only scrapes)
      {
        userAgent: "OAI-SearchBot",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: "ChatGPT-User",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: "GPTBot",
        disallow: ["/"],
      },
      {
        userAgent: "ClaudeBot",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: "Anthropic-AI",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: "PerplexityBot",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: "Applebot",
        allow: "/",
        disallow: disallowPrivate,
      },
      {
        userAgent: "Applebot-Extended",
        allow: "/",
        disallow: disallowPrivate,
      },
    ],
    sitemap,
    host,
  };
}
