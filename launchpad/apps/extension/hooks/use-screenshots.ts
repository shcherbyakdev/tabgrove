import { useState, useEffect, useRef, useCallback } from "react"
import { useGetScreenshot } from "../lib/screenshot-context"

const SIGNED_URL_MAX_AGE_MS = 50 * 60 * 1000 // 50 minutes

/**
 * Lazy-loads signed URLs for multiple screenshot IDs.
 * Single IntersectionObserver per component — fetches all URLs in parallel when visible.
 */
export const useScreenshots = (screenshotIds: string[]) => {
  const [urls, setUrls] = useState<Map<string, string | null>>(new Map())
  const [loading, setLoading] = useState(false)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const fetchedAtRef = useRef<Map<string, number>>(new Map())
  const getScreenshot = useGetScreenshot()

  // Reset when IDs change
  const idsKey = screenshotIds.join(",")
  useEffect(() => {
    fetchedAtRef.current.clear()
    setUrls(new Map())
  }, [idsKey])

  const loadAll = useCallback(async () => {
    if (screenshotIds.length === 0) return
    setLoading(true)
    try {
      const results = await Promise.all(
        screenshotIds.map(async (id) => {
          try {
            const url = await getScreenshot(id)
            // Only cache successful fetches — null means storage wasn't ready yet
            if (url) fetchedAtRef.current.set(id, Date.now())
            return [id, url] as const
          } catch {
            return [id, null] as const
          }
        })
      )
      setUrls(new Map(results))
    } finally {
      setLoading(false)
    }
  }, [idsKey, getScreenshot])

  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      if (observerRef.current) {
        observerRef.current.disconnect()
        observerRef.current = null
      }

      if (!node || screenshotIds.length === 0) return

      // Skip if all recently fetched
      const allFresh = screenshotIds.every((id) => {
        const fetchedAt = fetchedAtRef.current.get(id) ?? 0
        return fetchedAt > 0 && Date.now() - fetchedAt < SIGNED_URL_MAX_AGE_MS
      })
      if (allFresh) return

      observerRef.current = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            loadAll()
            observerRef.current?.disconnect()
          }
        },
        { threshold: 0.1 },
      )
      observerRef.current.observe(node)
    },
    [idsKey, loadAll],
  )

  const refreshOne = useCallback(async (id: string) => {
    fetchedAtRef.current.delete(id)
    try {
      const url = await getScreenshot(id)
      if (url) fetchedAtRef.current.set(id, Date.now())
      setUrls((prev) => new Map(prev).set(id, url))
    } catch {
      setUrls((prev) => new Map(prev).set(id, null))
    }
  }, [getScreenshot])

  useEffect(() => () => { observerRef.current?.disconnect() }, [])

  return { urls, loading, ref, refreshOne }
}
