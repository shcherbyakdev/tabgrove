import { useEffect, useState } from "react"

interface HistoryShortcut {
  url: string
  title: string
  domain: string
  favicon: string
}

export const useHistoryShortcuts = (
  hasPermission: boolean,
  pinnedDomains: string[],
  hiddenDomains: string[]
): HistoryShortcut[] => {
  const [shortcuts, setShortcuts] = useState<HistoryShortcut[]>([])

  useEffect(() => {
    if (!hasPermission) {
      setShortcuts([])
      return
    }

    chrome.history.search(
      { text: "", maxResults: 100, startTime: Date.now() - 30 * 86_400_000 },
      (results) => {
        const domainMap = new Map<string, { url: string; title: string; visitCount: number }>()

        for (const entry of results) {
          if (!entry.url) continue
          try {
            const url = new URL(entry.url)
            if (url.protocol !== "http:" && url.protocol !== "https:") continue
            const domain = url.hostname

            if (pinnedDomains.includes(domain) || hiddenDomains.includes(domain)) continue

            const existing = domainMap.get(domain)
            const visitCount = entry.visitCount ?? 0
            if (!existing || visitCount > existing.visitCount) {
              domainMap.set(domain, {
                url: entry.url,
                title: domain.replace(/^www\./, ""),
                visitCount,
              })
            }
          } catch {
            // Skip invalid URLs
          }
        }

        const sorted = Array.from(domainMap.entries())
          .sort(([, a], [, b]) => b.visitCount - a.visitCount)
          .slice(0, 8)
          .map(([domain, data]) => ({
            url: data.url,
            title: data.title,
            domain,
            favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
          }))

        setShortcuts(sorted)
      }
    )
  }, [hasPermission, [...pinnedDomains].sort().join(","), [...hiddenDomains].sort().join(",")])

  return shortcuts
}
