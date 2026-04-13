import { useState, useEffect, useRef, useCallback } from "react"
import { useGetScreenshot } from "../lib/screenshot-context"

/**
 * Lazy-loads a screenshot URL via the ScreenshotContext (Supabase signed URL).
 * Only loads when the element is visible (IntersectionObserver).
 * Uses a callback ref to avoid timing issues where the ref may be null
 * when the effect runs.
 */
export const useScreenshot = (screenshotId?: string) => {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const loadedRef = useRef(false)
  const getScreenshot = useGetScreenshot()

  useEffect(() => {
    loadedRef.current = false
    setUrl(null)
  }, [screenshotId])

  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      // Disconnect previous observer
      if (observerRef.current) {
        observerRef.current.disconnect()
        observerRef.current = null
      }

      if (!node || !screenshotId || loadedRef.current) return

      const load = async () => {
        if (loadedRef.current) return
        loadedRef.current = true
        setLoading(true)
        try {
          const result = await getScreenshot(screenshotId)
          setUrl(result)
        } catch {
          setUrl(null)
        } finally {
          setLoading(false)
        }
      }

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
    [screenshotId, getScreenshot],
  )

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      observerRef.current?.disconnect()
    }
  }, [])

  return { dataUrl: url, loading, ref }
}
