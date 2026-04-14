import { createStore } from "zustand/vanilla"
import type { Item, Space, UserPreferences, ItemType, StorageUsage, ViewType } from "./types"
import type { StorageAdapter } from "./storage"
import type { ScreenshotStorage } from "./screenshot"
import type { PinnedShortcut } from "./home-types"
import { DEFAULT_HOME_PREFERENCES } from "./home-types"
import { MAX_SPACES, ARCHIVE_AFTER_DAYS, MAX_PINNED_SHORTCUTS, FREE_TIER_MAX_ITEMS, INBOX_SPACE } from "./constants"

interface AddItemInput {
  type: ItemType
  title: string
  spaceId: string
  url?: string
  favicon?: string
  intent?: string
  scheduledDate?: string
  screenshotIds?: string[]
}

interface StoreOptions {
  screenshotStorage?: ScreenshotStorage
}

interface AddSpaceInput {
  name: string
  color: string
  icon: string
}

type AuthStatus = "signed_out" | "restoring" | "signing_in" | "signed_in" | "error"
type SyncStatus = "idle" | "syncing" | "offline" | "error"
type ActionResult = { ok: true } | { ok: false; reason: "item_limit" }

// Space.color is applied as an inline style `backgroundColor`. A non-hex
// value passed via the API could land in the DOM and trigger CSS injection
// in edge cases. Restrict to 6-digit hex so the stored value can never be
// anything but a pure color literal.
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/
const isValidHexColor = (c: string): boolean => HEX_COLOR_RE.test(c)

interface LaunchpadState {
  items: Item[]
  spaces: Space[]
  user: UserPreferences
  storageUsage: StorageUsage
  activeView: ViewType
  selectedSpaceId: string | null

  // Auth/sync runtime state (not persisted)
  authStatus: AuthStatus
  syncStatus: SyncStatus
  lastSyncedAt?: number
  userId?: string
  userEmail?: string
  userAvatar?: string
  userTier: "free" | "paid"

  // Increments when something requests the Library search input to focus
  // (e.g., "/" keyboard shortcut). LibraryView watches this nonce.
  searchFocusNonce: number

  hydrate(): Promise<void>
  addItem(input: AddItemInput): Promise<ActionResult>
  updateItem(id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type" | "screenshotIds">>): Promise<void>
  deleteItem(id: string): Promise<void>
  toggleComplete(id: string): Promise<void>
  reorderItems(orderedIds: string[]): Promise<void>
  addSpace(input: AddSpaceInput): Promise<void>
  updateSpace(id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>): Promise<void>
  deleteSpace(id: string): Promise<void>
  setView(view: ViewType): void
  setSelectedSpace(spaceId: string | null): void
  focusLibrarySearch(): void
  setUser(user: Partial<UserPreferences>): Promise<void>
  addPinnedShortcut(input: { url: string; title: string; favicon?: string }): Promise<void>
  removePinnedShortcut(id: string): Promise<void>
  reorderPinnedShortcuts(orderedIds: string[]): Promise<void>
  setViewMode(mode: "grid" | "list"): Promise<void>
  archiveOldItems(): Promise<void>
  clearCompleted(spaceId?: string): Promise<void>
  refreshStorageUsage(): Promise<void>
  getScreenshot(id: string): Promise<string | null>
  swapAdapter(newAdapter: StorageAdapter, newScreenshotStorage?: ScreenshotStorage | null): Promise<void>
  setAuthState(state: Partial<Pick<LaunchpadState, "authStatus" | "syncStatus" | "lastSyncedAt" | "userId" | "userEmail" | "userAvatar" | "userTier">>): void
}

export const createLaunchpadStore = (initialAdapter: StorageAdapter, options?: StoreOptions) => {
  const adapterRef = { current: initialAdapter }
  const screenshotStorageRef = { current: options?.screenshotStorage ?? null }
  const locked = { current: false }
  const pendingWrites: Set<Promise<void>> = new Set()
  let unsubscribeOnChanged: (() => void) | null = null
  let hydrateTimer: ReturnType<typeof setTimeout> | null = null

  /** Track an in-flight write so swapAdapter can drain before swapping */
  const trackWrite = (fn: () => Promise<void>): Promise<void> => {
    const p = fn().finally(() => pendingWrites.delete(p))
    pendingWrites.add(p)
    return p
  }

  const store = createStore<LaunchpadState>((set, get) => ({
    items: [],
    spaces: [],
    user: { theme: "system" },
    storageUsage: {},
    activeView: "home" as ViewType,
    selectedSpaceId: null,

    authStatus: "restoring" as AuthStatus,
    syncStatus: "idle",
    lastSyncedAt: undefined,
    userId: undefined,
    userEmail: undefined,
    userAvatar: undefined,
    userTier: "free" as "free" | "paid",
    searchFocusNonce: 0,

    async hydrate() {
      const [items, spaces, user, storageUsage] = await Promise.all([
        adapterRef.current.getItems(),
        adapterRef.current.getSpaces(),
        adapterRef.current.getUser(),
        adapterRef.current.getStorageUsage(),
      ])

      // Fetch tier if adapter supports it
      let userTier: "free" | "paid" = "free"
      if (adapterRef.current.getUserTier) {
        try {
          userTier = await adapterRef.current.getUserTier()
        } catch {
          // Default to free on error
        }
      }

      // Ensure Inbox exists — handles first-run and empty-adapter cases
      if (spaces.length === 0 || !spaces.some((s) => s.isInbox)) {
        const inbox: Space = {
          id: crypto.randomUUID(),
          ...INBOX_SPACE,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }
        spaces.push(inbox)
        try {
          await adapterRef.current.upsertSpace(inbox)
        } catch (err) {
          console.error("[Launchpad] Failed to create Inbox:", err)
        }
      }
      set({ items, spaces, user, storageUsage, userTier })
    },

    async addItem(input): Promise<ActionResult> {
      if (locked.current) return { ok: true }
      const tier = get().userTier
      const limit = tier === "paid" ? Infinity : FREE_TIER_MAX_ITEMS
      if (get().items.length >= limit) {
        return { ok: false, reason: "item_limit" }
      }

      const now = Date.now()
      const item: Item = {
        id: crypto.randomUUID(),
        spaceId: input.spaceId,
        type: input.type,
        title: input.title,
        url: input.url,
        favicon: input.favicon,
        intent: input.intent,
        scheduledDate: input.scheduledDate,
        screenshotIds: input.screenshotIds,
        completed: false,
        sortOrder: get().items.length,
        createdAt: now,
        updatedAt: now,
      }
      const previousItems = get().items
      set({ items: [...previousItems, item] })

      // Track server-side rejection (e.g., Postgres trigger enforcing free-tier
      // item limit) so we can return item_limit back to the caller even when
      // the client-side count check passed (stale userTier, concurrent popups).
      let serverLimitHit = false
      await trackWrite(async () => {
        try {
          await adapterRef.current.upsertItem(item)
        } catch (err) {
          const message = (err as Error)?.message ?? ""
          if (message.includes("item_limit_reached")) {
            serverLimitHit = true
          } else {
            console.error("[Launchpad] Failed to save item:", err)
          }
          set({ items: previousItems })
        }
      })
      if (serverLimitHit) {
        return { ok: false, reason: "item_limit" }
      }
      return { ok: true }
    },

    async updateItem(id, updates) {
      if (locked.current) return
      const previousItems = get().items
      const oldItem = previousItems.find((item) => item.id === id)
      const items = previousItems.map((item) =>
        item.id === id ? { ...item, ...updates, updatedAt: Date.now() } : item
      )
      const updatedItem = items.find((i) => i.id === id)
      set({ items })
      await trackWrite(async () => {
        try {
          if (updatedItem) await adapterRef.current.upsertItem(updatedItem)
          // Clean up orphaned screenshots — delete IDs present in old but absent in new
          if (screenshotStorageRef.current && oldItem?.screenshotIds?.length) {
            const newIds = new Set(updatedItem?.screenshotIds ?? [])
            for (const id of oldItem.screenshotIds) {
              if (!newIds.has(id)) {
                screenshotStorageRef.current.delete(id).catch(() => {})
              }
            }
          }
        } catch {
          set({ items: previousItems })
        }
      })
    },

    async deleteItem(id) {
      if (locked.current) return
      const previousItems = get().items
      const deletedItem = previousItems.find((item) => item.id === id)
      set({ items: previousItems.filter((item) => item.id !== id) })
      await trackWrite(async () => {
        try {
          await adapterRef.current.deleteItem(id)
          // Best-effort screenshot cleanup — don't block or rollback on failure
          if (screenshotStorageRef.current && deletedItem?.screenshotIds?.length) {
            for (const id of deletedItem.screenshotIds) {
              screenshotStorageRef.current.delete(id).catch(() => {})
            }
          }
        } catch {
          set({ items: previousItems })
        }
      })
    },

    async toggleComplete(id) {
      if (locked.current) return
      const previousItems = get().items
      const now = Date.now()
      const items = previousItems.map((item) =>
        item.id === id
          ? {
              ...item,
              completed: !item.completed,
              completedAt: !item.completed ? now : undefined,
              updatedAt: now,
            }
          : item
      )
      const updatedItem = items.find((i) => i.id === id)
      set({ items })
      await trackWrite(async () => {
        try {
          if (updatedItem) await adapterRef.current.upsertItem(updatedItem)
        } catch {
          set({ items: previousItems })
        }
      })
    },

    async reorderItems(orderedIds) {
      if (locked.current) return
      const previousItems = get().items
      const items = previousItems.map((item) => {
        const newIndex = orderedIds.indexOf(item.id)
        return newIndex !== -1 ? { ...item, sortOrder: newIndex } : item
      })
      set({ items })
      await trackWrite(async () => {
        try {
          // Batch write — avoids N round-trips for drag-and-drop
          await adapterRef.current.setItems(items)
        } catch {
          set({ items: previousItems })
        }
      })
    },

    async addSpace(input) {
      if (locked.current) return
      const nonInbox = get().spaces.filter((s) => !s.isInbox)
      if (nonInbox.length >= MAX_SPACES) return
      if (!isValidHexColor(input.color)) {
        console.warn("[Launchpad] Rejected space with invalid color:", input.color)
        return
      }

      const now = Date.now()
      const maxSortOrder = Math.max(0, ...get().spaces.map((s) => s.sortOrder ?? 0))
      const space: Space = {
        id: crypto.randomUUID(),
        name: input.name,
        color: input.color,
        icon: input.icon,
        isInbox: false,
        sortOrder: maxSortOrder + 1,
        createdAt: now,
        updatedAt: now,
      }
      const previousSpaces = get().spaces
      set({ spaces: [...previousSpaces, space] })
      await trackWrite(async () => {
        try {
          await adapterRef.current.upsertSpace(space)
        } catch (err) {
          console.error("[Launchpad] Failed to save space:", err)
          set({ spaces: previousSpaces })
        }
      })
    },

    async updateSpace(id, updates) {
      if (locked.current) return
      if (updates.color !== undefined && !isValidHexColor(updates.color)) {
        console.warn("[Launchpad] Rejected space update with invalid color:", updates.color)
        return
      }
      const previousSpaces = get().spaces
      const spaces = previousSpaces.map((space) =>
        space.id === id ? { ...space, ...updates, updatedAt: Date.now() } : space
      )
      const updatedSpace = spaces.find((s) => s.id === id)
      set({ spaces })
      await trackWrite(async () => {
        try {
          if (updatedSpace) await adapterRef.current.upsertSpace(updatedSpace)
        } catch {
          set({ spaces: previousSpaces })
        }
      })
    },

    async deleteSpace(id) {
      if (locked.current) return
      const space = get().spaces.find((s) => s.id === id)
      if (!space || space.isInbox) return

      const inbox = get().spaces.find((s) => s.isInbox)
      if (!inbox) return

      const previousItems = get().items
      const previousSpaces = get().spaces
      const now = Date.now()

      const items = previousItems.map((item) =>
        item.spaceId === id ? { ...item, spaceId: inbox.id, updatedAt: now } : item
      )
      const spaces = previousSpaces.filter((s) => s.id !== id)

      set({ items, spaces })
      await trackWrite(async () => {
        try {
          const reassigned = items.filter((item) => item.spaceId === inbox.id && previousItems.find((p) => p.id === item.id)?.spaceId === id)
          for (const item of reassigned) {
            await adapterRef.current.upsertItem(item)
          }
          await adapterRef.current.deleteSpace(id, inbox.id)
        } catch {
          set({ items: previousItems, spaces: previousSpaces })
        }
      })
    },

    setView(view) {
      set({ activeView: view })
    },

    setSelectedSpace(spaceId) {
      set({ selectedSpaceId: spaceId })
    },

    focusLibrarySearch() {
      set((s) => ({ searchFocusNonce: s.searchFocusNonce + 1 }))
    },

    async setUser(updates) {
      if (locked.current) return
      const previousUser = get().user
      const user = { ...previousUser, ...updates }
      set({ user })
      await trackWrite(async () => {
        try {
          await adapterRef.current.setUser(user)
        } catch {
          set({ user: previousUser })
        }
      })
    },

    async addPinnedShortcut(input) {
      const user = get().user
      const shortcuts = user.pinnedShortcuts ?? []
      if (shortcuts.length >= MAX_PINNED_SHORTCUTS) return
      const newShortcut: PinnedShortcut = {
        id: crypto.randomUUID(),
        url: input.url,
        title: input.title,
        favicon: input.favicon,
        sortOrder: shortcuts.length,
      }
      const updatedUser = { ...user, pinnedShortcuts: [...shortcuts, newShortcut] }
      set({ user: updatedUser })
      await trackWrite(async () => {
        try {
          await adapterRef.current.setUser(updatedUser)
        } catch {
          set({ user })
        }
      })
    },

    async removePinnedShortcut(id) {
      const user = get().user
      const shortcuts = user.pinnedShortcuts ?? []
      const updatedShortcuts = shortcuts
        .filter((s) => s.id !== id)
        .map((s, i) => ({ ...s, sortOrder: i }))
      const updatedUser = { ...user, pinnedShortcuts: updatedShortcuts }
      set({ user: updatedUser })
      await trackWrite(async () => {
        try {
          await adapterRef.current.setUser(updatedUser)
        } catch {
          set({ user })
        }
      })
    },

    async reorderPinnedShortcuts(orderedIds) {
      const user = get().user
      const shortcuts = user.pinnedShortcuts ?? []
      const reordered = orderedIds
        .map((id, i) => {
          const s = shortcuts.find((sc) => sc.id === id)
          return s ? { ...s, sortOrder: i } : null
        })
        .filter(Boolean) as PinnedShortcut[]
      const updatedUser = { ...user, pinnedShortcuts: reordered }
      set({ user: updatedUser })
      await trackWrite(async () => {
        try {
          await adapterRef.current.setUser(updatedUser)
        } catch {
          set({ user })
        }
      })
    },

    async setViewMode(mode) {
      const user = get().user
      const home = user.home ?? { ...DEFAULT_HOME_PREFERENCES }
      const updatedUser = { ...user, home: { ...home, viewMode: mode } }
      set({ user: updatedUser })
      await trackWrite(async () => {
        try {
          await adapterRef.current.setUser(updatedUser)
        } catch {
          set({ user })
        }
      })
    },

    async archiveOldItems() {
      if (locked.current) return
      const previousItems = get().items
      const cutoff = Date.now() - ARCHIVE_AFTER_DAYS * 24 * 60 * 60 * 1000
      const toArchive = previousItems.filter(
        (item) => item.completed && item.completedAt && item.completedAt < cutoff
      )
      if (toArchive.length === 0) return

      const remaining = previousItems.filter(
        (item) => !(item.completed && item.completedAt && item.completedAt < cutoff)
      )
      set({ items: remaining })
      await trackWrite(async () => {
        try {
          await adapterRef.current.setItems(remaining)
          // Best-effort screenshot cleanup
          if (screenshotStorageRef.current) {
            for (const item of toArchive) {
              for (const id of item.screenshotIds ?? []) {
                screenshotStorageRef.current.delete(id).catch(() => {})
              }
            }
          }
        } catch {
          set({ items: previousItems })
        }
      })
    },

    async clearCompleted(spaceId?: string) {
      if (locked.current) return
      const previousItems = get().items
      const completed = previousItems.filter(
        (item) => item.completed && (spaceId ? item.spaceId === spaceId : true)
      )
      if (completed.length === 0) return

      const remaining = previousItems.filter(
        (item) => !(item.completed && (spaceId ? item.spaceId === spaceId : true))
      )
      set({ items: remaining })
      await trackWrite(async () => {
        try {
          await adapterRef.current.setItems(remaining)
          // Best-effort screenshot cleanup
          if (screenshotStorageRef.current) {
            for (const item of completed) {
              for (const id of item.screenshotIds ?? []) {
                screenshotStorageRef.current.delete(id).catch(() => {})
              }
            }
          }
        } catch {
          set({ items: previousItems })
        }
      })
    },

    async refreshStorageUsage() {
      const storageUsage = await adapterRef.current.getStorageUsage()
      set({ storageUsage })
    },

    async swapAdapter(newAdapter, newScreenshotStorage?) {
      if (hydrateTimer) clearTimeout(hydrateTimer)
      locked.current = true

      // Drain all in-flight writes before swapping adapter
      if (pendingWrites.size > 0) {
        await Promise.allSettled([...pendingWrites])
      }

      try {
        if (unsubscribeOnChanged) {
          unsubscribeOnChanged()
          unsubscribeOnChanged = null
        }

        adapterRef.current = newAdapter
        if (newScreenshotStorage !== undefined) {
          screenshotStorageRef.current = newScreenshotStorage
        }

        await get().hydrate()

        // Realtime listener is nice-to-have — don't let it crash the swap
        try {
          unsubscribeOnChanged = newAdapter.onChanged(() => {
            if (locked.current) return
            if (pendingWrites.size > 0) {
              // Writes in flight — wait for them all to settle, then hydrate once
              Promise.allSettled([...pendingWrites]).then(() => get().hydrate())
              return
            }
            // Debounce to coalesce bursts of events (parity with the initial
            // listener; matters when external sources like Stripe webhooks
            // can fire multiple updates in quick succession)
            if (hydrateTimer) clearTimeout(hydrateTimer)
            hydrateTimer = setTimeout(() => get().hydrate(), 150)
          })
        } catch (err) {
          console.warn("[Launchpad] Failed to wire onChanged listener:", err)
        }
      } finally {
        locked.current = false
      }
    },

    async getScreenshot(id) {
      if (!screenshotStorageRef.current) return null
      try {
        return await screenshotStorageRef.current.get(id)
      } catch {
        return null
      }
    },

    setAuthState(state) {
      set(state)
    },
  }))

  // Wire up initial listener (debounced to prevent mid-DnD overwrites;
  // skip entirely when writes are in-flight to avoid clobbering optimistic state)
  unsubscribeOnChanged = initialAdapter.onChanged(() => {
    if (locked.current) return
    if (pendingWrites.size > 0) {
      // A write triggered this event — wait for all writes to settle, then hydrate
      Promise.allSettled([...pendingWrites]).then(() => store.getState().hydrate())
      return
    }
    if (hydrateTimer) clearTimeout(hydrateTimer)
    hydrateTimer = setTimeout(() => store.getState().hydrate(), 150)
  })

  return store
}

export type { LaunchpadState, AddItemInput, AddSpaceInput, AuthStatus, SyncStatus, ActionResult }
