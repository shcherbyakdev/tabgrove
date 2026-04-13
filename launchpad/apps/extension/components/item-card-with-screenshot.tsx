import { useState } from "react"
import { ItemCard } from "@launchpad/ui"
import type { Item, Space } from "@launchpad/shared"
import { useScreenshots } from "../hooks/use-screenshots"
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
  onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent" | "screenshotIds">>) => void
}

export const ItemCardWithScreenshot = (props: ItemCardWithScreenshotProps) => {
  const ids = props.item.screenshotIds ?? []
  const { urls, ref, refreshOne } = useScreenshots(ids)
  const [showPreview, setShowPreview] = useState(false)

  // Use first screenshot URL for the card's camera icon indicator
  const firstUrl = ids.length > 0 ? (urls.get(ids[0]) ?? undefined) : undefined

  const handleDeleteScreenshot = (index: number) => {
    if (!window.confirm("Delete this screenshot?")) return
    const newIds = ids.filter((_, i) => i !== index)
    props.onUpdateItem?.(props.item.id, {
      screenshotIds: newIds.length > 0 ? newIds : undefined,
    })
  }

  // Build array of resolved URLs for the gallery modal
  const resolvedUrls = ids.map((id) => urls.get(id)).filter((u): u is string => u != null)

  return (
    <div ref={ref} className="flex h-full w-full flex-col">
      <ItemCard
        {...props}
        screenshotSrc={firstUrl}
        onScreenshotClick={() => setShowPreview(true)}
        onScreenshotError={() => { if (ids[0]) refreshOne(ids[0]) }}
      />
      {showPreview && resolvedUrls.length > 0 && (
        <ScreenshotPreviewModal
          dataUrls={resolvedUrls}
          initialIndex={0}
          onClose={() => setShowPreview(false)}
          onDelete={handleDeleteScreenshot}
        />
      )}
    </div>
  )
}
