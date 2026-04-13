import { useState, useEffect, useRef } from "react"

/**
 * Lazy-loads a screenshot data URL from chrome.storage.local.
 * Only loads when the element is visible (IntersectionObserver).
 */
export const useScreenshot = (screenshotId?: string) => {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const elementRef = useRef<HTMLDivElement | null>(null)
  const loadedRef = useRef(false)

  useEffect(() => {
    loadedRef.current = false
    setDataUrl(null)
  }, [screenshotId])

  useEffect(() => {
    if (!screenshotId) return

    const loadScreenshot = async () => {
      if (loadedRef.current) return
      loadedRef.current = true
      setLoading(true)
      try {
        const key = `launchpad_screenshot_${screenshotId}`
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

    if (elementRef.current) {
      observerRef.current.observe(elementRef.current)
    }

    return () => observerRef.current?.disconnect()
  }, [screenshotId])

  return { dataUrl, loading, ref: elementRef }
}
