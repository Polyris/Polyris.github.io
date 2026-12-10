import type { MetadataRoute } from "next"
import { siteConfig } from "@/config/site"
import { source } from "@/lib/docs/source"

export const dynamic = "force-static"

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: siteConfig.url,
      lastModified: new Date("2026-10-29"),
      changeFrequency: "weekly",
      priority: 1,
    },
    ...source.getPages().map((page) => ({
      url: `${siteConfig.url}${page.url}`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ]
}
