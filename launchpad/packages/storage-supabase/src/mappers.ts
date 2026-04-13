import type { Item, Space, UserPreferences } from "@launchpad/shared"

interface ItemRow {
  id: string
  user_id: string
  space_id: string
  type: string
  title: string
  url: string | null
  favicon: string | null
  intent: string | null
  scheduled_date: string | null
  completed: boolean
  completed_at: number | null
  screenshot_id: string | null
  screenshot_ids: string[] | null
  sort_order: number
  created_at: string
  updated_at: string
}

interface SpaceRow {
  id: string
  user_id: string
  name: string
  color: string
  icon: string
  is_inbox: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

interface ProfileRow {
  id: string
  name: string | null
  theme: string
  provider: string
  tier: string
  created_at: string
  updated_at: string
}

export const rowToItem = (row: ItemRow): Item => ({
  id: row.id,
  spaceId: row.space_id,
  type: row.type as Item["type"],
  title: row.title,
  url: row.url ?? undefined,
  favicon: row.favicon ?? undefined,
  intent: row.intent ?? undefined,
  scheduledDate: row.scheduled_date ?? undefined,
  completed: row.completed,
  completedAt: row.completed_at ?? undefined,
  screenshotIds: row.screenshot_ids?.length
    ? row.screenshot_ids
    : row.screenshot_id
      ? [row.screenshot_id]
      : undefined,
  sortOrder: row.sort_order,
  createdAt: new Date(row.created_at).getTime(),
  updatedAt: new Date(row.updated_at).getTime(),
})

export const rowToSpace = (row: SpaceRow): Space => ({
  id: row.id,
  name: row.name,
  color: row.color,
  icon: row.icon,
  isInbox: row.is_inbox,
  sortOrder: row.sort_order,
  createdAt: new Date(row.created_at).getTime(),
  updatedAt: new Date(row.updated_at).getTime(),
})

export const rowToUserPreferences = (row: ProfileRow): UserPreferences => ({
  name: row.name ?? undefined,
  theme: row.theme as UserPreferences["theme"],
})

export const itemToRow = (item: Item, userId: string): Omit<ItemRow, "created_at" | "updated_at"> => ({
  id: item.id,
  user_id: userId,
  space_id: item.spaceId,
  type: item.type,
  title: item.title,
  url: item.url ?? null,
  favicon: item.favicon ?? null,
  intent: item.intent ?? null,
  scheduled_date: item.scheduledDate ?? null,
  completed: item.completed,
  completed_at: item.completedAt ?? null,
  screenshot_id: item.screenshotIds?.[0] ?? null,
  screenshot_ids: item.screenshotIds?.length ? item.screenshotIds : null,
  sort_order: item.sortOrder,
})

export const spaceToRow = (space: Space, userId: string): Omit<SpaceRow, "created_at" | "updated_at"> => ({
  id: space.id,
  user_id: userId,
  name: space.name,
  color: space.color,
  icon: space.icon,
  is_inbox: space.isInbox,
  sort_order: space.sortOrder,
})

export type { ItemRow, SpaceRow, ProfileRow }
