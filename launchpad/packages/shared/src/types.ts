import type { PinnedShortcut, HomePreferences } from "./home-types"

export type ItemType = "link" | "task" | "note"

export interface Item {
  id: string
  spaceId: string
  type: ItemType
  title: string
  url?: string
  favicon?: string
  intent?: string
  scheduledDate?: string
  completed: boolean
  completedAt?: number
  sortOrder: number
  screenshotIds?: string[]
  createdAt: number
  updatedAt?: number
}

export interface Space {
  id: string
  name: string
  color: string
  icon: string
  isInbox: boolean
  sortOrder: number
  createdAt: number
  updatedAt?: number
}

export interface UserPreferences {
  name?: string
  theme: "light" | "dark" | "system"
  pinnedShortcuts?: PinnedShortcut[]
  home?: HomePreferences
}

export interface StorageUsage {
  bytes?: number
  itemCount?: number
  limit?: number
}

export interface LaunchpadData {
  items: Item[]
  spaces: Space[]
  user: UserPreferences
}

export type ViewType = "home" | "today" | "upcoming" | "library" | "settings"
