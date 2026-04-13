import { useState, useEffect, useCallback } from "react"
import { createPortal } from "react-dom"
import { X, Trash2, ChevronLeft, ChevronRight } from "lucide-react"

interface ScreenshotPreviewModalProps {
  dataUrls: string[]
  initialIndex?: number
  onClose: () => void
  onDelete?: (index: number) => void
}

export const ScreenshotPreviewModal = ({
  dataUrls,
  initialIndex = 0,
  onClose,
  onDelete,
}: ScreenshotPreviewModalProps) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)

  const canGoPrev = currentIndex > 0
  const canGoNext = currentIndex < dataUrls.length - 1

  const goPrev = useCallback(() => {
    if (canGoPrev) setCurrentIndex((i) => i - 1)
  }, [canGoPrev])

  const goNext = useCallback(() => {
    if (canGoNext) setCurrentIndex((i) => i + 1)
  }, [canGoNext])

  const handleDelete = useCallback(() => {
    if (!onDelete) return
    onDelete(currentIndex)
    if (dataUrls.length <= 1) {
      onClose()
      return
    }
    // Advance to next, or fall back to previous if deleting last
    if (currentIndex >= dataUrls.length - 1) {
      setCurrentIndex((i) => Math.max(0, i - 1))
    }
  }, [currentIndex, dataUrls.length, onDelete, onClose])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onClose()
      }
      if (e.key === "ArrowLeft") goPrev()
      if (e.key === "ArrowRight") goNext()
    }
    document.addEventListener("keydown", handleKey)
    return () => document.removeEventListener("keydown", handleKey)
  }, [onClose, goPrev, goNext])

  const currentUrl = dataUrls[currentIndex]
  if (!currentUrl) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-8 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <div
        className="relative max-w-4xl overflow-hidden rounded-xl border border-border bg-elevated shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2.5">
          <span className="text-xs font-medium text-text-muted">
            {dataUrls.length > 1
              ? `Screenshot ${currentIndex + 1} of ${dataUrls.length}`
              : "Screenshot preview"}
          </span>
          <div className="flex items-center gap-3">
            {onDelete && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-text-muted transition-colors hover:bg-danger-subtle hover:text-danger"
                aria-label="Delete screenshot"
              >
                <Trash2 size={13} />
                <span>Delete</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="flex h-6 w-6 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-surface hover:text-text"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="relative">
          <img
            src={currentUrl}
            alt={`Screenshot ${currentIndex + 1}`}
            className="block max-h-[75vh] w-full object-contain"
          />

          {canGoPrev && (
            <button
              onClick={goPrev}
              className="absolute left-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
              aria-label="Previous screenshot"
            >
              <ChevronLeft size={18} />
            </button>
          )}
          {canGoNext && (
            <button
              onClick={goNext}
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white transition-colors hover:bg-black/70"
              aria-label="Next screenshot"
            >
              <ChevronRight size={18} />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
