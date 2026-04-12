import { useState, useCallback } from "react"
import type { Item, Space } from "@launchpad/shared"
import { filterTodayItems } from "@launchpad/shared"
import { EmptyState } from "@launchpad/ui"
import { Sun } from "lucide-react"
import { Greeting } from "./greeting"
import { CompletedSection } from "./completed-section"
import { SortableItemList } from "./sortable-item-list"

interface TodayViewProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
  onClearCompleted: () => void
}

export const TodayView = ({ items, spaces, userName, onToggleComplete, onOpen, onReorder, onClearCompleted }: TodayViewProps) => {
  const todayItems = filterTodayItems(items)
  const todayActiveItems = todayItems.sort((a, b) => a.sortOrder - b.sortOrder)
  const [leavingIds, setLeavingIds] = useState<Set<string>>(new Set())

  const handleToggleComplete = useCallback(
    (id: string) => {
      const item = items.find((i) => i.id === id)
      if (!item) return

      if (!item.completed) {
        setLeavingIds((prev) => new Set(prev).add(id))
        setTimeout(() => {
          setLeavingIds((prev) => {
            const next = new Set(prev)
            next.delete(id)
            return next
          })
          onToggleComplete(id)
        }, 300)
      } else {
        onToggleComplete(id)
      }
    },
    [items, onToggleComplete]
  )

  return (
    <div className="flex flex-1 flex-col">
      <Greeting name={userName} items={items} />

      {todayActiveItems.length === 0 ? (
        <EmptyState
          icon={<Sun size={48} />}
          title="Nothing planned for today"
          description="Use Cmd+Shift+S to save items for today"
        />
      ) : (
        <SortableItemList
          items={todayActiveItems}
          leavingIds={leavingIds}
          onToggleComplete={handleToggleComplete}
          onOpen={onOpen}
          onReorder={onReorder}
        />
      )}

      <CompletedSection items={items} spaces={spaces} onToggleComplete={handleToggleComplete} onOpen={onOpen} onClearCompleted={onClearCompleted} />
    </div>
  )
}
