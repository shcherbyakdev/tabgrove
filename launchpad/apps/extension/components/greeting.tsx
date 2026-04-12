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
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-gray-900">{getGreeting(name)}</h1>
      <p className="mt-1 text-sm text-gray-500">
        {totalCount === 0
          ? "Nothing planned for today"
          : `${totalCount} item${totalCount !== 1 ? "s" : ""} today${
              overdueCount > 0 ? ` \u00b7 ${overdueCount} overdue` : ""
            }`}
      </p>
    </div>
  )
}
