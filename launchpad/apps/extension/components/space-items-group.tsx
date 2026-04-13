import type { Item, Space } from "@launchpad/shared"
import { SortableItemList } from "./sortable-item-list"
import { ItemCardWithScreenshot } from "./item-card-with-screenshot"

interface SpaceItemsGroupProps {
  space: Space
  items: Item[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  showDragHandles?: boolean
  onReorder?: (orderedIds: string[]) => void
}

export const SpaceItemsGroup = ({
  space,
  items,
  onToggleComplete,
  onOpen,
  showDragHandles = false,
  onReorder,
}: SpaceItemsGroupProps) => {
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <div className="mb-8">
      <div className="mb-3 flex items-center gap-2">
        <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: space.color }} />
        <h2 className="font-display text-xs font-semibold uppercase tracking-widest text-text-secondary">{space.name}</h2>
      </div>
      {showDragHandles && onReorder ? (
        <SortableItemList
          items={sorted}
          space={space}
          onToggleComplete={onToggleComplete}
          onOpen={onOpen}
          onReorder={onReorder}
        />
      ) : (
        <div className="space-y-2">
          {sorted.map((item) => (
            <ItemCardWithScreenshot
              key={item.id}
              item={item}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}
    </div>
  )
}
