import { getGreeting, countTodayProgress } from "@tabgrove/shared"
import type { Item } from "@tabgrove/shared"

interface GreetingProps {
  name?: string
  items: Item[]
}

export const Greeting = ({ name, items }: GreetingProps) => {
  const { active, completed, total } = countTodayProgress(items)

  const subtitle =
    total === 0
      ? "Nothing planned for today"
      : completed === total
        ? `All ${total} item${total !== 1 ? "s" : ""} done today`
        : `${completed}/${total} done today`

  return (
    <div className="mb-8">
      <h1 className="font-display text-3xl font-bold tracking-tight text-text">{getGreeting(name)}</h1>
      <p className="mt-2 text-sm text-text-muted">{subtitle}</p>
    </div>
  )
}
