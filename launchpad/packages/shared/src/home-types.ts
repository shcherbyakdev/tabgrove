export interface PinnedShortcut {
  id: string
  url: string
  title: string
  favicon?: string
  sortOrder: number
}

export interface HomePreferences {
  viewMode: "grid" | "list"
  historyPermissionGranted: boolean
  ctaDismissed: boolean
  itemsSavedCount: number
  installedAt: number
}

/** Stored in chrome.storage.local — not synced */
export interface LocalHomeState {
  hiddenHistoryDomains: string[]
}

export const DEFAULT_HOME_PREFERENCES: HomePreferences = {
  viewMode: "grid",
  historyPermissionGranted: false,
  ctaDismissed: false,
  itemsSavedCount: 0,
  installedAt: Date.now(),
}
