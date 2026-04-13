import { useState, useCallback, useRef, useEffect } from "react"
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
  onDeleteItem: (id: string) => void
  onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
}

export const TodayView = ({ items, spaces, userName, onToggleComplete, onOpen, onReorder, onClearCompleted, onDeleteItem, onUpdateItem }: TodayViewProps) => {
  const todayItems = filterTodayItems(items)
  const [leavingIds, setLeavingIds] = useState<Set<string>>(new Set())
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  useEffect(() => {
    return () => { timersRef.current.forEach(clearTimeout) }
  }, [])

  const handleToggleComplete = useCallback(
    (id: string) => {
      // Cancel any pending animation for this item (prevents double-toggle)
      const existing = timersRef.current.get(id)
      if (existing) {
        clearTimeout(existing)
        timersRef.current.delete(id)
        setLeavingIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        return
      }

      const item = items.find((i) => i.id === id)
      if (!item) return

      if (!item.completed) {
        setLeavingIds((prev) => new Set(prev).add(id))
        const timer = setTimeout(() => {
          timersRef.current.delete(id)
          setLeavingIds((prev) => {
            const next = new Set(prev)
            next.delete(id)
            return next
          })
          onToggleComplete(id)
        }, 300)
        timersRef.current.set(id, timer)
      } else {
        onToggleComplete(id)
      }
    },
    [items, onToggleComplete]
  )

  return (
    <div className="flex flex-1 flex-col">
      <Greeting name={userName} items={items} />

      {todayItems.length === 0 ? (
        <EmptyState
          icon={<Sun size={48} />}
          title="Nothing planned for today"
          description="Use Cmd+Shift+S to save items for today"
        />
      ) : (
        <SortableItemList
          items={todayItems}
          leavingIds={leavingIds}
          onToggleComplete={handleToggleComplete}
          onOpen={onOpen}
          onReorder={onReorder}
          onDelete={onDeleteItem}
          onUpdateItem={onUpdateItem}
        />
      )}

      <CompletedSection items={items} spaces={spaces} onToggleComplete={handleToggleComplete} onOpen={onOpen} onClearCompleted={onClearCompleted} onDelete={onDeleteItem} onUpdateItem={onUpdateItem} />
    </div>
  )
}
