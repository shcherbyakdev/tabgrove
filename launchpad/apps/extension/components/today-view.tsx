import { memo } from "react"
import type { Item, Space } from "@launchpad/shared"
import { filterTodayItems } from "@launchpad/shared"
import { EmptyState } from "@launchpad/ui"
import { Sun } from "lucide-react"
import { Greeting } from "./greeting"
import { CompletedSection } from "./completed-section"
import { SortableItemList } from "./sortable-item-list"
import { PopupShortcutHint } from "./popup-shortcut-hint"
import { useCompletionAnimation } from "../hooks/use-completion-animation"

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

const TodayViewInner = ({ items, spaces, userName, onToggleComplete, onOpen, onReorder, onClearCompleted, onDeleteItem, onUpdateItem }: TodayViewProps) => {
  const todayItems = filterTodayItems(items)
  const { leavingIds, handleToggleComplete } = useCompletionAnimation(items, onToggleComplete)

  return (
    <div className="flex flex-1 flex-col">
      <Greeting name={userName} items={items} />

      {todayItems.length === 0 ? (
        <EmptyState
          icon={<Sun size={48} />}
          title="Nothing planned for today"
          description="Save items with today's date to see them here"
          action={<PopupShortcutHint />}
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

export const TodayView = memo(TodayViewInner)
