import { useState, useEffect, useRef, useCallback } from "react"
import { useGetScreenshot } from "../lib/screenshot-context"

/**
 * Lazy-loads a screenshot URL via the ScreenshotContext (Supabase signed URL).
 * Only loads when the element is visible (IntersectionObserver).
 * Tracks fetch timestamp so signed URLs can be refreshed after expiry.
 */
export const useScreenshot = (screenshotId?: string) => {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const fetchedAtRef = useRef(0)
  const getScreenshot = useGetScreenshot()

  // Signed URLs expire after 1 hour — refetch if stale
  const SIGNED_URL_MAX_AGE_MS = 50 * 60 * 1000 // 50 minutes (safety margin)

  useEffect(() => {
    fetchedAtRef.current = 0
    setUrl(null)
  }, [screenshotId])

  const load = useCallback(async () => {
    if (!screenshotId) return
    setLoading(true)
    try {
      const result = await getScreenshot(screenshotId)
      setUrl(result)
      fetchedAtRef.current = Date.now()
    } catch {
      setUrl(null)
    } finally {
      setLoading(false)
    }
  }, [screenshotId, getScreenshot])

  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      if (observerRef.current) {
        observerRef.current.disconnect()
        observerRef.current = null
      }

      if (!node || !screenshotId) return

      // Skip observer if already loaded recently
      if (fetchedAtRef.current > 0 && Date.now() - fetchedAtRef.current < SIGNED_URL_MAX_AGE_MS) return

      observerRef.current = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            load()
            observerRef.current?.disconnect()
          }
        },
        { threshold: 0.1 },
      )

      observerRef.current.observe(node)
    },
    [screenshotId, load, SIGNED_URL_MAX_AGE_MS],
  )

  // Refresh signed URL on img error (403 from expired URL)
  const handleImgError = useCallback(() => {
    if (screenshotId && fetchedAtRef.current > 0) {
      fetchedAtRef.current = 0
      load()
    }
  }, [screenshotId, load])

  useEffect(() => () => { observerRef.current?.disconnect() }, [])

  return { dataUrl: url, loading, ref, handleImgError }
}
