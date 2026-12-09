import type { Metadata } from "next";
import { AppViews } from "@/components/app-views";
import { absoluteUrl, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: {
    absolute: `${siteConfig.name} — AI workout planner & gym buddy`,
  },
  description: siteConfig.description,
  alternates: {
    canonical: absoluteUrl("/"),
  },
};

export default function HomePage() {
  return (
    <>
      <noscript>
        <section style={{ padding: "1.5rem", maxWidth: "40rem" }}>
          <h1>{siteConfig.name}</h1>
          <p>{siteConfig.description}</p>
          <ul>
            {siteConfig.features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
          <p>
            <a href="/about">About Gym Planner</a>
            {" · "}
            <a href="/llms.txt">llms.txt</a>
          </p>
        </section>
      </noscript>
      <AppViews />
    </>
  );
}
