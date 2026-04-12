import type { Item, Space } from "@launchpad/shared"
import { filterTodayItems, isToday } from "@launchpad/shared"
import { EmptyState, ItemCard } from "@launchpad/ui"
import { Sun } from "lucide-react"
import { Greeting } from "./greeting"
import { OverdueSection } from "./overdue-section"
import { CompletedSection } from "./completed-section"
import { SortableItemList } from "./sortable-item-list"

interface TodayViewProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
}

export const TodayView = ({ items, spaces, userName, onToggleComplete, onOpen, onReorder }: TodayViewProps) => {
  const todayItems = filterTodayItems(items)
  const todayActiveItems = todayItems
    .filter((i) => !i.completed && i.scheduledDate && isToday(i.scheduledDate))
    .sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <div className="flex flex-1 flex-col">
      <Greeting name={userName} items={items} />

      <OverdueSection
        items={items}
        spaces={spaces}
        onToggleComplete={onToggleComplete}
        onOpen={onOpen}
      />

      {todayActiveItems.length === 0 && todayItems.length === 0 ? (
        <EmptyState
          icon={<Sun size={48} />}
          title="Nothing planned for today"
          description="Use Cmd+Shift+S to save items for today"
        />
      ) : (
        <SortableItemList
          items={todayActiveItems}
          onToggleComplete={onToggleComplete}
          onOpen={onOpen}
          onReorder={onReorder}
        />
      )}

      <CompletedSection items={items} spaces={spaces} onToggleComplete={onToggleComplete} onOpen={onOpen} />
    </div>
  )
}
