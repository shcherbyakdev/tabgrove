import type { MetadataRoute } from "next"

const SITE = "https://tabgrove.com"

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date()
  return [
    { url: `${SITE}/`, lastModified, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE}/terms`, lastModified, changeFrequency: "yearly", priority: 0.5 },
    { url: `${SITE}/support`, lastModified, changeFrequency: "monthly", priority: 0.6 },
  ]
}
