import { useState, useEffect, useRef, useCallback } from "react"
import { SCREENSHOT_STORAGE_KEY_PREFIX } from "@launchpad/shared"

/**
 * Lazy-loads a screenshot data URL from chrome.storage.local.
 * Only loads when the element is visible (IntersectionObserver).
 * Uses a callback ref to avoid timing issues where the ref may be null
 * when the effect runs.
 */
export const useScreenshot = (screenshotId?: string) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const loadedRef = useRef(false)

  useEffect(() => {
    loadedRef.current = false
    setDataUrl(null)
  }, [screenshotId])

  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      // Disconnect previous observer
      if (observerRef.current) {
        observerRef.current.disconnect()
        observerRef.current = null
      }

      if (!node || !screenshotId || loadedRef.current) return

      const loadScreenshot = async () => {
        if (loadedRef.current) return
        loadedRef.current = true
        setLoading(true)
        try {
          const key = `${SCREENSHOT_STORAGE_KEY_PREFIX}${screenshotId}`
          const result = await chrome.storage.local.get([key])
          setDataUrl((result[key] as string) ?? null)
        } catch {
          setDataUrl(null)
        } finally {
          setLoading(false)
        }
      }

      observerRef.current = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            loadScreenshot()
            observerRef.current?.disconnect()
          }
        },
        { threshold: 0.1 }
      )

      observerRef.current.observe(node)
    },
    [screenshotId]
  )

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      observerRef.current?.disconnect()
    }
  }, [])

  return { dataUrl, loading, ref }
}
