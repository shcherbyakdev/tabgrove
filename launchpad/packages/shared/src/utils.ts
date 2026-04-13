import type { Item, Space } from "./types"

export const getTodayISO = (): string => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export const getGreeting = (name?: string): string => {
  const hour = new Date().getHours()
  let period: string
  if (hour < 12) period = "morning"
  else if (hour < 18) period = "afternoon"
  else period = "evening"
  return name ? `Good ${period}, ${name}` : `Good ${period}`
}

export const isToday = (date: string): boolean => date === getTodayISO()

export const isOverdue = (date: string): boolean => date < getTodayISO()

export const isUpcoming = (date: string): boolean => {
  return date > getTodayISO()
}

export const daysOverdue = (date: string): number => {
  const today = new Date(getTodayISO())
  const target = new Date(date)
  const diff = today.getTime() - target.getTime()
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)))
}

export const filterTodayItems = (items: Item[]): Item[] =>
  items.filter(
    (item) =>
      !item.completed &&
      item.scheduledDate &&
      (isToday(item.scheduledDate) || isOverdue(item.scheduledDate))
  )

export const countTodayProgress = (
  items: Item[]
): { active: number; completed: number; total: number } => {
  const scheduled = items.filter(
    (item) =>
      item.scheduledDate && (isToday(item.scheduledDate) || isOverdue(item.scheduledDate))
  )
  const active = scheduled.filter((i) => !i.completed).length
  const completed = scheduled.filter((i) => i.completed).length
  return { active, completed, total: active + completed }
}

export const filterUpcomingItems = (items: Item[]): Item[] =>
  items.filter(
    (item) =>
      !item.completed && item.scheduledDate && isUpcoming(item.scheduledDate)
  )

export interface SpaceGroup {
  space: Space
  items: Item[]
}

export const groupItemsBySpace = (
  items: Item[],
  spaces: Space[]
): SpaceGroup[] => {
  const groups: SpaceGroup[] = []
  for (const space of spaces) {
    const spaceItems = items.filter((i) => i.spaceId === space.id)
    if (spaceItems.length > 0) {
      groups.push({ space, items: spaceItems })
    }
  }
  return groups
}

export interface DayGroup {
  date: string
  items: Item[]
}

export const groupItemsByDay = (items: Item[]): DayGroup[] => {
  const map = new Map<string, Item[]>()
  for (const item of items) {
    if (!item.scheduledDate) continue
    const existing = map.get(item.scheduledDate) ?? []
    existing.push(item)
    map.set(item.scheduledDate, existing)
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({ date, items }))
}

export const sortItemsByCreatedAt = (items: Item[]): Item[] =>
  [...items].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1
    return b.createdAt - a.createdAt
  })

export const formatRelativeTime = (timestamp: number): string => {
  const diff = Date.now() - timestamp
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return "just now"
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  const weeks = Math.floor(days / 7)
  return `${weeks}w ago`
}
