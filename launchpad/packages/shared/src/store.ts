import { createStore } from "zustand/vanilla"
import type { Item, Space, UserPreferences, ItemType } from "./types"
import type { StorageAdapter } from "./storage"
import { MAX_SPACES, ARCHIVE_AFTER_DAYS } from "./constants"

interface AddItemInput {
  type: ItemType
  title: string
  spaceId: string
  url?: string
  favicon?: string
  intent?: string
  scheduledDate?: string
}

interface AddSpaceInput {
  name: string
  color: string
  icon: string
}

interface LaunchpadState {
  items: Item[]
  spaces: Space[]
  user: UserPreferences
  storageUsage: number
  activeView: "today" | "upcoming" | "library"
  selectedSpaceId: string | null

  hydrate(): Promise<void>
  addItem(input: AddItemInput): Promise<void>
  updateItem(id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>): Promise<void>
  deleteItem(id: string): Promise<void>
  toggleComplete(id: string): Promise<void>
  reorderItems(orderedIds: string[]): Promise<void>
  addSpace(input: AddSpaceInput): Promise<void>
  updateSpace(id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>): Promise<void>
  deleteSpace(id: string): Promise<void>
  setView(view: "today" | "upcoming" | "library"): void
  setSelectedSpace(spaceId: string | null): void
  setUser(user: Partial<UserPreferences>): Promise<void>
  archiveOldItems(): Promise<void>
  refreshStorageUsage(): Promise<void>
}

export const createLaunchpadStore = (adapter: StorageAdapter) => {
  const store = createStore<LaunchpadState>((set, get) => ({
    items: [],
    spaces: [],
    user: { theme: "system" },
    storageUsage: 0,
    activeView: "today",
    selectedSpaceId: null,

    async hydrate() {
      const [items, spaces, user, storageUsage] = await Promise.all([
        adapter.getItems(),
        adapter.getSpaces(),
        adapter.getUser(),
        adapter.getStorageUsage(),
      ])
      set({ items, spaces, user, storageUsage })
    },

    async addItem(input) {
      const item: Item = {
        id: crypto.randomUUID(),
        spaceId: input.spaceId,
        type: input.type,
        title: input.title,
        url: input.url,
        favicon: input.favicon,
        intent: input.intent,
        scheduledDate: input.scheduledDate,
        completed: false,
        sortOrder: get().items.length,
        createdAt: Date.now(),
      }
      const items = [...get().items, item]
      set({ items })
      await adapter.setItems(items)
    },

    async updateItem(id, updates) {
      const items = get().items.map((item) =>
        item.id === id ? { ...item, ...updates } : item
      )
      set({ items })
      await adapter.setItems(items)
    },

    async deleteItem(id) {
      const items = get().items.filter((item) => item.id !== id)
      set({ items })
      await adapter.setItems(items)
    },

    async toggleComplete(id) {
      const items = get().items.map((item) =>
        item.id === id
          ? {
              ...item,
              completed: !item.completed,
              completedAt: !item.completed ? Date.now() : undefined,
            }
          : item
      )
      set({ items })
      await adapter.setItems(items)
    },

    async reorderItems(orderedIds) {
      const items = get().items.map((item) => {
        const newIndex = orderedIds.indexOf(item.id)
        return newIndex !== -1 ? { ...item, sortOrder: newIndex } : item
      })
      set({ items })
      await adapter.setItems(items)
    },

    async addSpace(input) {
      const nonInbox = get().spaces.filter((s) => !s.isInbox)
      if (nonInbox.length >= MAX_SPACES) return

      const space: Space = {
        id: crypto.randomUUID(),
        name: input.name,
        color: input.color,
        icon: input.icon,
        isInbox: false,
        createdAt: Date.now(),
      }
      const spaces = [...get().spaces, space]
      set({ spaces })
      await adapter.setSpaces(spaces)
    },

    async updateSpace(id, updates) {
      const spaces = get().spaces.map((space) =>
        space.id === id ? { ...space, ...updates } : space
      )
      set({ spaces })
      await adapter.setSpaces(spaces)
    },

    async deleteSpace(id) {
      const space = get().spaces.find((s) => s.id === id)
      if (!space || space.isInbox) return

      const inbox = get().spaces.find((s) => s.isInbox)
      if (!inbox) return

      const items = get().items.map((item) =>
        item.spaceId === id ? { ...item, spaceId: inbox.id } : item
      )
      const spaces = get().spaces.filter((s) => s.id !== id)

      set({ items, spaces })
      await Promise.all([adapter.setItems(items), adapter.setSpaces(spaces)])
    },

    setView(view) {
      set({ activeView: view })
    },

    setSelectedSpace(spaceId) {
      set({ selectedSpaceId: spaceId })
    },

    async setUser(updates) {
      const user = { ...get().user, ...updates }
      set({ user })
      await adapter.setUser(user)
    },

    async archiveOldItems() {
      const cutoff = Date.now() - ARCHIVE_AFTER_DAYS * 24 * 60 * 60 * 1000
      const items = get().items.filter(
        (item) => !(item.completed && item.completedAt && item.completedAt < cutoff)
      )
      if (items.length !== get().items.length) {
        set({ items })
        await adapter.setItems(items)
      }
    },

    async refreshStorageUsage() {
      const storageUsage = await adapter.getStorageUsage()
      set({ storageUsage })
    },
  }))

  return store
}

export type { LaunchpadState, AddItemInput, AddSpaceInput }
