import { useState } from "react"
import { ItemCard } from "@launchpad/ui"
import type { Item, Space } from "@launchpad/shared"
import { SCREENSHOT_STORAGE_KEY_PREFIX } from "@launchpad/shared"
import { useScreenshot } from "../hooks/use-screenshot"
import { ScreenshotPreviewModal } from "./screenshot-preview-modal"

interface ItemCardWithScreenshotProps {
  item: Item
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen?: (url: string) => void
  showDragHandle?: boolean
  dragListeners?: Record<string, Function>
  onUpdateDate?: (id: string, date: string | undefined) => void
  onDelete?: (id: string) => void
  onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent" | "screenshotId">>) => void
}

export const ItemCardWithScreenshot = (props: ItemCardWithScreenshotProps) => {
  const { dataUrl, ref } = useScreenshot(props.item.screenshotId)
  const [showPreview, setShowPreview] = useState(false)

  const handleDeleteScreenshot = async () => {
    if (props.item.screenshotId) {
      const key = `${SCREENSHOT_STORAGE_KEY_PREFIX}${props.item.screenshotId}`
      await chrome.storage.local.remove([key])
      // Clear the screenshotId reference on the item
      props.onUpdateItem?.(props.item.id, { screenshotId: undefined })
    }
    setShowPreview(false)
  }

  return (
    <div ref={ref}>
      <ItemCard
        {...props}
        screenshotSrc={dataUrl ?? undefined}
        onScreenshotClick={() => setShowPreview(true)}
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
