import { memo } from "react"
import type { Item, Space } from "@launchpad/shared"
import { filterUpcomingItems, groupItemsByDay } from "@launchpad/shared"
import { EmptyState } from "@launchpad/ui"
import { CalendarDays } from "lucide-react"
import { ItemCardWithScreenshot } from "./item-card-with-screenshot"
import { PopupShortcutHint } from "./popup-shortcut-hint"

interface UpcomingViewProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onDeleteItem: (id: string) => void
  onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
}

const formatDayHeader = (dateStr: string): string => {
  const date = new Date(dateStr + "T00:00:00")
  const today = new Date()
  const tomorrow = new Date()
  tomorrow.setDate(today.getDate() + 1)

  if (date.toDateString() === tomorrow.toDateString()) return "Tomorrow"
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
}

const UpcomingViewInner = ({ items, spaces, onToggleComplete, onOpen, onDeleteItem, onUpdateItem }: UpcomingViewProps) => {
  const upcoming = filterUpcomingItems(items)
  const dayGroups = groupItemsByDay(upcoming)

  if (dayGroups.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays size={48} strokeWidth={1} />}
        title="Nothing coming up"
        description="Items with a scheduled date will appear here"
        action={<PopupShortcutHint />}
      />
    )
  }

  return (
    <div>
      <h1 className="mb-8 font-display text-3xl font-bold tracking-tight text-text">Upcoming</h1>
      {dayGroups.map(({ date, items: dayItems }) => (
        <div key={date} className="mb-8">
          <h2 className="mb-3 font-mono text-xs font-medium uppercase tracking-widest text-text-muted">{formatDayHeader(date)}</h2>
          <div className="space-y-2">
            {dayItems.map((item) => (
              <ItemCardWithScreenshot
                key={item.id}
                item={item}
                space={spaces.find((s) => s.id === item.spaceId)}
                onToggleComplete={onToggleComplete}
                onOpen={onOpen}
                onDelete={onDeleteItem}
                onUpdateItem={onUpdateItem}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export const UpcomingView = memo(UpcomingViewInner)
