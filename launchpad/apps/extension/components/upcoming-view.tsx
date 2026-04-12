import type { Item, Space } from "@launchpad/shared"
import { filterUpcomingItems, groupItemsByDay } from "@launchpad/shared"
import { EmptyState, ItemCard } from "@launchpad/ui"
import { CalendarDays } from "lucide-react"

interface UpcomingViewProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
}

const formatDayHeader = (dateStr: string): string => {
  const date = new Date(dateStr + "T00:00:00")
  const today = new Date()
  const tomorrow = new Date()
  tomorrow.setDate(today.getDate() + 1)

  if (date.toDateString() === tomorrow.toDateString()) return "Tomorrow"
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })
}

export const UpcomingView = ({ items, spaces, onToggleComplete, onOpen }: UpcomingViewProps) => {
  const upcoming = filterUpcomingItems(items)
  const dayGroups = groupItemsByDay(upcoming)

  if (dayGroups.length === 0) {
    return (
      <EmptyState
        icon={<CalendarDays size={48} />}
        title="Nothing coming up"
        description="Items scheduled for the next 7 days will appear here"
      />
    )
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Upcoming</h1>
      {dayGroups.map(({ date, items: dayItems }) => (
        <div key={date} className="mb-6">
          <h2 className="mb-2 text-sm font-semibold text-gray-500">{formatDayHeader(date)}</h2>
          <div className="space-y-2">
            {dayItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                space={spaces.find((s) => s.id === item.spaceId)}
                onToggleComplete={onToggleComplete}
                onOpen={onOpen}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
