import type { UserPreferences, Space } from "./types"

export const MAX_SPACES = 20
export const ARCHIVE_AFTER_DAYS = 7
export const STORAGE_WARNING_BYTES = 81_920 // 80KB
export const STORAGE_LIMIT_BYTES = 102_400 // 100KB
export const MAX_PINNED_SHORTCUTS = 8
export const LOCAL_MAX_ITEMS = 100   // chrome.storage.sync safe (100KB / ~500 bytes per item, 50% headroom)
export const SYNCED_MAX_ITEMS = 500  // Supabase — generous for free, leaves room for Pro later
export const MAX_HIDDEN_HISTORY_DOMAINS = 100
export const CTA_ITEMS_THRESHOLD = 5
export const CTA_DAYS_THRESHOLD = 3

export const DEFAULT_USER: UserPreferences = {
  theme: "system",
}

export const INBOX_SPACE: Omit<Space, "id" | "createdAt"> = {
  name: "Inbox",
  color: "#6B7280",
  icon: "inbox",
  isInbox: true,
  sortOrder: 0,
}

export const SPACE_COLORS = [
  "#EF4444",
  "#F97316",
  "#EAB308",
  "#22C55E",
  "#06B6D4",
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
] as const

export const SPACE_ICONS = [
  "briefcase",
  "home",
  "rocket",
  "heart",
  "book",
  "code",
  "music",
  "camera",
  "globe",
  "star",
] as const
