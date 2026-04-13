import { useState, useRef, useCallback } from "react"
import { Crop, Check, X } from "lucide-react"

interface ScreenshotCropProps {
  dataUrl: string
  onCrop: (croppedDataUrl: string) => void
  onRemove: () => void
}

/**
 * Shows the screenshot preview. User can click "Crop" to draw a rectangle
 * on the image, then confirm to crop to that selection.
 */
export const ScreenshotCrop = ({ dataUrl, onCrop, onRemove }: ScreenshotCropProps) => {
  const [cropMode, setCropMode] = useState(true) // start in crop mode immediately
  const [dragging, setDragging] = useState(false)
  const [startPos, setStartPos] = useState({ x: 0, y: 0 })
  const [rect, setRect] = useState({ x: 0, y: 0, w: 0, h: 0 })
  const imgRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const getRelativePos = useCallback((e: React.MouseEvent) => {
    const container = containerRef.current
    if (!container) return { x: 0, y: 0 }
    const bounds = container.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(e.clientX - bounds.left, bounds.width)),
      y: Math.max(0, Math.min(e.clientY - bounds.top, bounds.height)),
    }
  }, [])

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!cropMode) return
    const pos = getRelativePos(e)
    setStartPos(pos)
    setRect({ x: pos.x, y: pos.y, w: 0, h: 0 })
    setDragging(true)
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return
    const pos = getRelativePos(e)
    setRect({
      x: Math.min(startPos.x, pos.x),
      y: Math.min(startPos.y, pos.y),
      w: Math.abs(pos.x - startPos.x),
      h: Math.abs(pos.y - startPos.y),
    })
  }

  const handleMouseUp = () => {
    setDragging(false)
  }

  const applyCrop = async () => {
    const img = imgRef.current
    const container = containerRef.current
    if (!img || !container || rect.w < 5 || rect.h < 5) return

    // Scale from display coordinates to natural image coordinates
    const scaleX = img.naturalWidth / container.clientWidth
    const scaleY = img.naturalHeight / container.clientHeight

    const canvas = document.createElement("canvas")
    const sx = Math.round(rect.x * scaleX)
    const sy = Math.round(rect.y * scaleY)
    const sw = Math.round(rect.w * scaleX)
    const sh = Math.round(rect.h * scaleY)
    canvas.width = sw
    canvas.height = sh

    const ctx = canvas.getContext("2d")!
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh)

    const croppedDataUrl = canvas.toDataURL("image/jpeg", 0.9)
    onCrop(croppedDataUrl)
    setCropMode(false)
    setRect({ x: 0, y: 0, w: 0, h: 0 })
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        {cropMode ? (
          <>
            <span className="text-xs text-accent">Select area on the image</span>
            <div className="flex items-center gap-1.5">
              {rect.w >= 5 && rect.h >= 5 && (
                <button
                  type="button"
                  onClick={applyCrop}
                  className="flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-xs text-white transition-colors hover:bg-accent-hover"
                >
                  <Check size={12} />
                  Apply
                </button>
              )}
              <button
                type="button"
                onClick={() => { setCropMode(false); setRect({ x: 0, y: 0, w: 0, h: 0 }) }}
                className="text-xs text-text-muted hover:text-text"
              >
                Use full page
              </button>
              <button
                type="button"
                onClick={onRemove}
                className="text-text-muted transition-colors hover:text-danger"
              >
                <X size={14} />
              </button>
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setCropMode(true)}
              className="flex items-center gap-1 text-xs text-text-muted transition-colors hover:text-accent"
            >
              <Crop size={12} />
              Select area
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="text-text-muted transition-colors hover:text-danger"
            >
              <X size={14} />
            </button>
          </>
        )}
      </div>
      <div
        ref={containerRef}
        className="relative overflow-hidden rounded-lg border border-border"
        style={{ cursor: cropMode ? "crosshair" : "default" }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <img
          ref={imgRef}
          src={dataUrl}
          alt="Screenshot"
          className="w-full"
          draggable={false}
        />
        {/* Dim overlay when in crop mode */}
        {cropMode && (
          <div className="absolute inset-0 bg-black/40 pointer-events-none" />
        )}
        {/* Selection rectangle */}
        {cropMode && rect.w > 0 && rect.h > 0 && (
          <div
            className="absolute border-2 border-accent bg-transparent pointer-events-none"
            style={{
              left: rect.x,
              top: rect.y,
              width: rect.w,
              height: rect.h,
              boxShadow: "0 0 0 9999px rgba(0,0,0,0.4)",
            }}
          />
        )}
      </div>
    </div>
  )
}
