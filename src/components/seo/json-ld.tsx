import { absoluteUrl, siteConfig } from "@/lib/site";

/** Server-rendered JSON-LD for Google + AI answer engines. */
export function JsonLd() {
  const url = absoluteUrl("/");
  const aboutUrl = absoluteUrl("/about");
  const og = absoluteUrl("/icons/og.png");

  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${url}/#organization`,
        name: siteConfig.name,
        url,
        logo: {
          "@type": "ImageObject",
          url: absoluteUrl("/icons/icon-512.png"),
        },
        description: siteConfig.description,
      },
      {
        "@type": "WebSite",
        "@id": `${url}/#website`,
        url,
        name: siteConfig.name,
        description: siteConfig.tagline,
        publisher: { "@id": `${url}/#organization` },
        inLanguage: siteConfig.language,
      },
      {
        "@type": "WebApplication",
        "@id": `${url}/#app`,
        name: siteConfig.name,
        url,
        applicationCategory: "HealthApplication",
        operatingSystem: "Web, iOS, Android",
        browserRequirements: "Requires JavaScript. Works offline as a PWA.",
        description: siteConfig.description,
        image: og,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        featureList: [...siteConfig.features],
        isAccessibleForFree: true,
        about: { "@id": `${aboutUrl}#about` },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${url}/#software`,
        name: siteConfig.name,
        applicationCategory: "HealthApplication",
        operatingSystem: "Any",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        description: siteConfig.description,
        url,
      },
      {
        "@type": "WebPage",
        "@id": `${aboutUrl}#about`,
        url: aboutUrl,
        name: `About ${siteConfig.name}`,
        isPartOf: { "@id": `${url}/#website` },
        description: siteConfig.description,
        about: { "@id": `${url}/#app` },
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}
