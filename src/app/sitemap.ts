import type { MetadataRoute } from "next";
import { allEarnTrophies } from "@/lib/earn";
import { absoluteUrl, publicRoutes } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";

  const lastModified = new Date("2026-03-09T00:00:00.000Z");

  const base = publicRoutes.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const earns = allEarnTrophies().map((t) => ({
    url: absoluteUrl(`/earn/${t.id}`),
    lastModified,
    changeFrequency: "monthly" as const,
    priority: 0.55,
  }));

  return [...base, ...earns];
}
