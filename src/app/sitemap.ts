import type { MetadataRoute } from "next";

import { EXAMPLES } from "@/lib/examples";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const lastModified = new Date();

  return [
    { url: `${base}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/models`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/parse`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/examples`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/about`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    ...EXAMPLES.map((example) => ({
      url: `${base}/examples/${example.slug}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
