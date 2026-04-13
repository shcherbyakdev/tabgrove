import { useEffect, useRef } from "react"
import { X, Trash2 } from "lucide-react"

interface ScreenshotPreviewModalProps {
  dataUrl: string
  onClose: () => void
  onDelete?: () => void
}

export const ScreenshotPreviewModal = ({
  dataUrl,
  onClose,
  onDelete,
}: ScreenshotPreviewModalProps) => {
  const backdropRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleEsc)
    return () => document.removeEventListener("keydown", handleEsc)
  }, [onClose])

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-8"
      onClick={(e) => {
        if (e.target === backdropRef.current) onClose()
      }}
    >
      <div className="relative max-h-full max-w-3xl overflow-hidden rounded-xl border border-border bg-elevated shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-2">
          <span className="text-xs text-text-muted">Screenshot preview</span>
          <div className="flex items-center gap-2">
            {onDelete && (
              <button
                onClick={() => {
                  if (window.confirm("Delete this screenshot?")) onDelete()
                }}
                className="text-text-muted transition-colors hover:text-danger"
                aria-label="Delete screenshot"
              >
                <Trash2 size={14} />
              </button>
            )}
            <button
              onClick={onClose}
              className="text-text-muted transition-colors hover:text-text"
              aria-label="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>
        <img
          src={dataUrl}
          alt="Screenshot full view"
          className="max-h-[70vh] w-auto"
        />
      </div>
    </div>
  )
}
