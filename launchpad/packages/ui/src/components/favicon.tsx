import { useState, useEffect } from "react"
import { Link2 } from "lucide-react"

const isValidFaviconUrl = (url?: string): boolean => {
  if (!url) return false
  try {
    const parsed = new URL(url)
    return parsed.protocol === "https:" || parsed.protocol === "chrome:"
  } catch {
    return false
  }
}

interface FaviconProps {
  favicon?: string
  hostname: string | null
  size?: number
  className?: string
}

/**
 * Favicon with a three-step fallback:
 * 1. Stored favicon URL (if valid https/chrome)
 * 2. Google's s2 service resolved from hostname
 * 3. Generic Link2 glyph (last resort)
 *
 * Handles dead favicon URLs gracefully instead of showing a broken-image placeholder.
 */
export const Favicon = ({ favicon, hostname, size = 14, className = "" }: FaviconProps) => {
  const [stage, setStage] = useState<"primary" | "fallback" | "glyph">(
    isValidFaviconUrl(favicon) ? "primary" : "fallback"
  )

  // Reset stage when the favicon prop changes (different item rendering in same slot)
  useEffect(() => {
    setStage(isValidFaviconUrl(favicon) ? "primary" : "fallback")
  }, [favicon])

  if (stage === "glyph" || !hostname) {
    return <Link2 size={size} className={`shrink-0 text-text-muted/60 ${className}`} />
  }
  const src = stage === "primary" ? favicon : `https://www.google.com/s2/favicons?domain=${hostname}&sz=32`
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className={`shrink-0 rounded-sm ${className}`}
      referrerPolicy="no-referrer"
      onError={() => setStage(stage === "primary" ? "fallback" : "glyph")}
    />
  )
}
