import { ItemCardWithScreenshot } from "./item-card-with-screenshot"
import type { Item, Space } from "@launchpad/shared"

interface VirtualGridRowProps {
  items: Item[]
  spaces: Space[]
  columns: number
  onToggleComplete: (id: string) => Promise<void>
  onOpen: (url: string) => void
  onDeleteItem: (id: string) => Promise<void>
  onUpdateItem: (
    id: string,
    updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type" | "screenshotIds">>,
  ) => Promise<void>
}

export const VirtualGridRow = ({
  items,
  spaces,
  columns,
  onToggleComplete,
  onOpen,
  onDeleteItem,
  onUpdateItem,
}: VirtualGridRowProps) => {
  return (
    <div className="flex items-stretch gap-4">
      {items.map((item) => {
        const space = spaces.find((s) => s.id === item.spaceId)
        return (
          <div key={item.id} className="flex flex-1 min-w-0">
            <ItemCardWithScreenshot
              item={item}
              space={space}
              onToggleComplete={() => onToggleComplete(item.id)}
              onOpen={item.url ? () => onOpen(item.url!) : undefined}
              onDelete={() => onDeleteItem(item.id)}
              onUpdateItem={(id, updates) => onUpdateItem(id, updates)}
              showDragHandle={false}
              showCompletionToggle={false}
            />
          </div>
        )
      })}
      {/* Fill remaining slots to maintain grid alignment */}
      {Array.from({ length: columns - items.length }).map((_, i) => (
        <div key={`empty-${columns}-${i}`} className="flex-1 min-w-0" />
      ))}
    </div>
  )
}
