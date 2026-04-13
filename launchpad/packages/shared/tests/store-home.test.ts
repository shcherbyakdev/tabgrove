import { describe, it, expect, beforeEach, vi } from "vitest"
import { createLaunchpadStore } from "../src/store"
import type { StorageAdapter, Item, Space, UserPreferences } from "../src"
import { DEFAULT_USER } from "../src/constants"

const createMockAdapter = (): StorageAdapter => {
  let items: Item[] = []
  let spaces: Space[] = []
  let user: UserPreferences = { ...DEFAULT_USER }

  return {
    getItems: vi.fn(async () => items),
    setItems: vi.fn(async (i: Item[]) => { items = i }),
    getSpaces: vi.fn(async () => spaces),
    setSpaces: vi.fn(async (s: Space[]) => { spaces = s }),
    getUser: vi.fn(async () => user),
    setUser: vi.fn(async (u: UserPreferences) => { user = u }),
    getStorageUsage: vi.fn(async () => ({})),
    upsertItem: vi.fn(async (item: Item) => { items = [...items.filter((i) => i.id !== item.id), item] }),
    deleteItem: vi.fn(async (id: string) => { items = items.filter((i) => i.id !== id) }),
    upsertSpace: vi.fn(async (space: Space) => { spaces = [...spaces.filter((s) => s.id !== space.id), space] }),
    deleteSpace: vi.fn(async (id: string) => { spaces = spaces.filter((s) => s.id !== id) }),
    onChanged: vi.fn(() => () => {}),
  }
}

describe("LaunchpadStore — Home features", () => {
  let store: ReturnType<typeof createLaunchpadStore>
  let adapter: StorageAdapter

  beforeEach(async () => {
    adapter = createMockAdapter()
    store = createLaunchpadStore(adapter)
    await store.getState().hydrate()
  })

  it("defaults activeView to home", () => {
    expect(store.getState().activeView).toBe("home")
  })

  it("defaults authStatus to restoring", () => {
    expect(store.getState().authStatus).toBe("restoring")
  })

  it("setView accepts home", () => {
    store.getState().setView("home")
    expect(store.getState().activeView).toBe("home")
  })

  it("reorderItems does NOT update updatedAt", async () => {
    await store.getState().addItem({ type: "task", title: "A", spaceId: "inbox" })
    await store.getState().addItem({ type: "task", title: "B", spaceId: "inbox" })
    const ids = store.getState().items.map((i) => i.id)
    const beforeTimestamps = store.getState().items.map((i) => i.updatedAt)
    await store.getState().reorderItems([ids[1], ids[0]])
    const afterTimestamps = store.getState().items.map((i) => i.updatedAt)
    expect(afterTimestamps).toEqual(beforeTimestamps)
  })

  it("adds a pinned shortcut", async () => {
    await store.getState().addPinnedShortcut({ url: "https://github.com", title: "GitHub" })
    const shortcuts = store.getState().user.pinnedShortcuts ?? []
    expect(shortcuts).toHaveLength(1)
    expect(shortcuts[0].url).toBe("https://github.com")
    expect(shortcuts[0].title).toBe("GitHub")
    expect(adapter.setUser).toHaveBeenCalled()
  })

  it("removes a pinned shortcut", async () => {
    await store.getState().addPinnedShortcut({ url: "https://github.com", title: "GitHub" })
    const id = (store.getState().user.pinnedShortcuts ?? [])[0].id
    await store.getState().removePinnedShortcut(id)
    expect(store.getState().user.pinnedShortcuts ?? []).toHaveLength(0)
  })

  it("respects MAX_PINNED_SHORTCUTS", async () => {
    for (let i = 0; i < 9; i++) {
      await store.getState().addPinnedShortcut({ url: `https://site${i}.com`, title: `Site ${i}` })
    }
    expect((store.getState().user.pinnedShortcuts ?? []).length).toBeLessThanOrEqual(8)
  })

  it("reorders pinned shortcuts", async () => {
    await store.getState().addPinnedShortcut({ url: "https://a.com", title: "A" })
    await store.getState().addPinnedShortcut({ url: "https://b.com", title: "B" })
    const shortcuts = store.getState().user.pinnedShortcuts ?? []
    const ids = shortcuts.map((s) => s.id)
    await store.getState().reorderPinnedShortcuts([ids[1], ids[0]])
    const reordered = store.getState().user.pinnedShortcuts ?? []
    expect(reordered[0].title).toBe("B")
    expect(reordered[1].title).toBe("A")
    expect(reordered[0].sortOrder).toBe(0)
    expect(reordered[1].sortOrder).toBe(1)
  })

  it("sets view mode", async () => {
    await store.getState().setViewMode("list")
    expect(store.getState().user.home?.viewMode).toBe("list")
  })
})
