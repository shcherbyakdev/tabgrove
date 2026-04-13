import { useState } from "react"
import { ItemCard } from "@launchpad/ui"
import type { Item, Space } from "@launchpad/shared"
import { useScreenshot } from "../hooks/use-screenshot"
import { ScreenshotPreviewModal } from "./screenshot-preview-modal"

interface ItemCardWithScreenshotProps {
  item: Item
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen?: (url: string) => void
  showDragHandle?: boolean
  showCompletionToggle?: boolean
  dragListeners?: Record<string, Function>
  onUpdateDate?: (id: string, date: string | undefined) => void
  onDelete?: (id: string) => void
  onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent" | "screenshotId">>) => void
}

export const ItemCardWithScreenshot = (props: ItemCardWithScreenshotProps) => {
  const { dataUrl, ref, handleImgError } = useScreenshot(props.item.screenshotId)
  const [showPreview, setShowPreview] = useState(false)

  const handleDeleteScreenshot = () => {
    if (!window.confirm("Delete this screenshot?")) return
    if (props.item.screenshotId) {
      props.onUpdateItem?.(props.item.id, { screenshotId: undefined })
    }
    setShowPreview(false)
  }

  return (
    <div ref={ref} className="flex h-full w-full flex-col">
      <ItemCard
        {...props}
        screenshotSrc={dataUrl ?? undefined}
        onScreenshotClick={() => setShowPreview(true)}
        onScreenshotError={handleImgError}
      />
      {showPreview && dataUrl && (
        <ScreenshotPreviewModal
          dataUrl={dataUrl}
          onClose={() => setShowPreview(false)}
          onDelete={handleDeleteScreenshot}
        />
      )}
    </div>
  )
}
