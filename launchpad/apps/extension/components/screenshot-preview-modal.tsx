import { useEffect } from "react"
import { createPortal } from "react-dom"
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
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", handleEsc)
    return () => document.removeEventListener("keydown", handleEsc)
  }, [onClose])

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
          <span className="text-xs font-medium text-text-muted">Screenshot preview</span>
          <div className="flex items-center gap-3">
            {onDelete && (
              <button
                onClick={onDelete}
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
        <img
          src={dataUrl}
          alt="Screenshot full view"
          className="block max-h-[75vh] w-full object-contain"
        />
      </div>
    </div>,
    document.body,
  )
}
