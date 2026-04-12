import { getGreeting, filterTodayItems, isOverdue } from "@launchpad/shared"
import type { Item } from "@launchpad/shared"

interface GreetingProps {
  name?: string
  items: Item[]
}

export const Greeting = ({ name, items }: GreetingProps) => {
  const todayItems = filterTodayItems(items)
  const overdueCount = todayItems.filter(
    (i) => i.scheduledDate && isOverdue(i.scheduledDate)
  ).length
  const totalCount = todayItems.length

  return (
    <div className="mb-8">
      <h1 className="font-display text-3xl font-bold tracking-tight text-text">{getGreeting(name)}</h1>
      <p className="mt-2 text-sm text-text-muted">
        {totalCount === 0
          ? "Nothing planned for today"
          : `${totalCount} item${totalCount !== 1 ? "s" : ""} today${
              overdueCount > 0 ? ` \u00b7 ${overdueCount} overdue` : ""
            }`}
      </p>
    </div>
  )
}
