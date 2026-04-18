import { describe, it, expect, beforeEach, vi } from "vitest"
import { createTabgroveStore } from "../src/store"
import type { StorageAdapter, Item, Space, UserPreferences } from "../src"
import { DEFAULT_USER } from "../src/constants"
import type { ScreenshotStorage } from "../src/screenshot"

const createMockScreenshotStorage = (): ScreenshotStorage => ({
  save: vi.fn(async () => {}),
  get: vi.fn(async () => null),
  delete: vi.fn(async () => {}),
  getUsage: vi.fn(async () => ({ count: 0, estimatedBytes: 0 })),
})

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

describe("TabgroveStore", () => {
  let store: ReturnType<typeof createTabgroveStore>
  let adapter: StorageAdapter

  beforeEach(async () => {
    adapter = createMockAdapter()
    store = createTabgroveStore(adapter)
    await store.getState().hydrate()
  })

  it("starts with Inbox space after hydration", () => {
    const state = store.getState()
    expect(state.items).toEqual([])
    expect(state.spaces).toHaveLength(1)
    expect(state.spaces[0].isInbox).toBe(true)
  })

  it("adds an item", async () => {
    const result = await store.getState().addItem({
      type: "task",
      title: "Test task",
      spaceId: "inbox",
      scheduledDate: "2026-04-12",
    })
    expect(result).toEqual({ ok: true })
    expect(store.getState().items).toHaveLength(1)
    expect(store.getState().items[0].title).toBe("Test task")
    expect(store.getState().items[0].completed).toBe(false)
    expect(adapter.upsertItem).toHaveBeenCalled()
  })

  it("rejects addItem when local limit (100) is reached for signed-out users", async () => {
    const spaceId = store.getState().spaces[0].id
    // signed_out is the default after hydrate (authStatus starts as "restoring", hydrate doesn't change it)
    // Force signed_out to test local limit
    store.getState().setAuthState({ authStatus: "signed_out" })

    // Fill up to the local limit
    for (let i = 0; i < 100; i++) {
      await store.getState().addItem({ type: "task", title: `Item ${i}`, spaceId })
    }
    expect(store.getState().items).toHaveLength(100)

    // 101st should be rejected
    const result = await store.getState().addItem({ type: "task", title: "Over limit", spaceId })
    expect(result).toEqual({ ok: false, reason: "item_limit" })
    expect(store.getState().items).toHaveLength(100)
  })

  it("rejects addSpace with invalid (non-hex) color", async () => {
    const before = store.getState().spaces.length
    await store.getState().addSpace({
      name: "Bad",
      color: "red; background-image: url(x)",
      icon: "star",
    })
    expect(store.getState().spaces.length).toBe(before)
    await store.getState().addSpace({ name: "Also bad", color: "#abc", icon: "star" })
    expect(store.getState().spaces.length).toBe(before)
  })

  it("accepts addSpace with valid 6-digit hex color", async () => {
    const before = store.getState().spaces.length
    await store.getState().addSpace({ name: "Good", color: "#3B82F6", icon: "star" })
    expect(store.getState().spaces.length).toBe(before + 1)
  })

  it("allows up to 500 items when signed in", async () => {
    // Sign in to get the synced limit
    store.getState().setAuthState({ authStatus: "signed_in" })
    const spaceId = store.getState().spaces[0].id

    // Add more than the local limit (100) — signed-in users get 500
    for (let i = 0; i < 105; i++) {
      const result = await store.getState().addItem({ type: "task", title: `Item ${i}`, spaceId })
      expect(result).toEqual({ ok: true })
    }
    expect(store.getState().items).toHaveLength(105)
  })

  it("completes an item", async () => {
    await store.getState().addItem({
      type: "task",
      title: "Test",
      spaceId: "inbox",
    })
    const id = store.getState().items[0].id
    await store.getState().toggleComplete(id)
    expect(store.getState().items[0].completed).toBe(true)
    expect(store.getState().items[0].completedAt).toBeDefined()
  })

  it("uncompletes an item", async () => {
    await store.getState().addItem({
      type: "task",
      title: "Test",
      spaceId: "inbox",
    })
    const id = store.getState().items[0].id
    await store.getState().toggleComplete(id)
    await store.getState().toggleComplete(id)
    expect(store.getState().items[0].completed).toBe(false)
    expect(store.getState().items[0].completedAt).toBeUndefined()
  })

  it("deletes an item", async () => {
    await store.getState().addItem({
      type: "task",
      title: "Test",
      spaceId: "inbox",
    })
    const id = store.getState().items[0].id
    await store.getState().deleteItem(id)
    expect(store.getState().items).toHaveLength(0)
  })

  it("adds a space", async () => {
    await store.getState().addSpace({
      name: "Work",
      color: "#3B82F6",
      icon: "briefcase",
    })
    // 1 Inbox (auto-created) + 1 Work
    expect(store.getState().spaces).toHaveLength(2)
    const work = store.getState().spaces.find((s) => s.name === "Work")
    expect(work).toBeDefined()
    expect(work!.isInbox).toBe(false)
    expect(adapter.upsertSpace).toHaveBeenCalled()
  })

  it("deletes a space and moves items to inbox", async () => {
    // Create inbox first
    store.setState({
      spaces: [
        { id: "inbox-id", name: "Inbox", color: "#6B7280", icon: "inbox", isInbox: true, sortOrder: 0, createdAt: Date.now() },
      ],
    })
    await store.getState().addSpace({
      name: "Work",
      color: "#3B82F6",
      icon: "briefcase",
    })
    const spaceId = store.getState().spaces.find(s => !s.isInbox)!.id
    await store.getState().addItem({
      type: "task",
      title: "Work task",
      spaceId,
    })

    await store.getState().deleteSpace(spaceId)
    expect(store.getState().spaces.find((s) => s.id === spaceId)).toBeUndefined()
    expect(store.getState().items[0].spaceId).toBe("inbox-id")
  })

  it("updates sort order", async () => {
    await store.getState().addItem({ type: "task", title: "A", spaceId: "inbox" })
    await store.getState().addItem({ type: "task", title: "B", spaceId: "inbox" })
    const ids = store.getState().items.map((i) => i.id)
    await store.getState().reorderItems([ids[1], ids[0]])
    expect(store.getState().items.find((i) => i.id === ids[1])!.sortOrder).toBe(0)
    expect(store.getState().items.find((i) => i.id === ids[0])!.sortOrder).toBe(1)
  })

  it("updates an item", async () => {
    await store.getState().addItem({ type: "task", title: "Old", spaceId: "inbox" })
    const id = store.getState().items[0].id
    await store.getState().updateItem(id, { title: "New", scheduledDate: "2026-04-15" })
    expect(store.getState().items[0].title).toBe("New")
    expect(store.getState().items[0].scheduledDate).toBe("2026-04-15")
  })

  it("archives completed items older than 7 days", async () => {
    await store.getState().addItem({ type: "task", title: "Old", spaceId: "inbox" })
    const id = store.getState().items[0].id
    await store.getState().toggleComplete(id)
    store.setState((s) => ({
      items: s.items.map((i) =>
        i.id === id
          ? { ...i, completedAt: Date.now() - 8 * 24 * 60 * 60 * 1000 }
          : i
      ),
    }))
    await store.getState().archiveOldItems()
    expect(store.getState().items).toHaveLength(0)
  })

  it("keeps recently completed items", async () => {
    await store.getState().addItem({ type: "task", title: "Recent", spaceId: "inbox" })
    const id = store.getState().items[0].id
    await store.getState().toggleComplete(id)
    await store.getState().archiveOldItems()
    expect(store.getState().items).toHaveLength(1)
  })

  it("clears all completed items", async () => {
    await store.getState().addItem({ type: "task", title: "Done", spaceId: "inbox" })
    await store.getState().addItem({ type: "task", title: "Active", spaceId: "inbox" })
    const doneId = store.getState().items[0].id
    await store.getState().toggleComplete(doneId)
    await store.getState().clearCompleted()
    expect(store.getState().items).toHaveLength(1)
    expect(store.getState().items[0].title).toBe("Active")
  })

  it("clearCompleted is a no-op when nothing is completed", async () => {
    await store.getState().addItem({ type: "task", title: "Active", spaceId: "inbox" })
    await store.getState().clearCompleted()
    expect(store.getState().items).toHaveLength(1)
  })

  it("clears completed items scoped to a space", async () => {
    await store.getState().addItem({ type: "task", title: "Space A done", spaceId: "a" })
    await store.getState().addItem({ type: "task", title: "Space B done", spaceId: "b" })
    await store.getState().addItem({ type: "task", title: "Space A active", spaceId: "a" })
    const idA = store.getState().items[0].id
    const idB = store.getState().items[1].id
    await store.getState().toggleComplete(idA)
    await store.getState().toggleComplete(idB)
    await store.getState().clearCompleted("a")
    expect(store.getState().items).toHaveLength(2)
    expect(store.getState().items.find((i) => i.id === idA)).toBeUndefined()
    expect(store.getState().items.find((i) => i.id === idB)).toBeDefined()
  })
})

describe("screenshot cleanup", () => {
  it("deletes all screenshots when item is deleted", async () => {
    const ssStorage = createMockScreenshotStorage()
    const adapter = createMockAdapter()
    const store = createTabgroveStore(adapter, { screenshotStorage: ssStorage })
    await store.getState().hydrate()

    await store.getState().addItem({
      type: "link",
      title: "Test link",
      spaceId: store.getState().spaces[0].id,
      screenshotIds: ["ss-1", "ss-2", "ss-3"],
    })
    const id = store.getState().items[0].id

    await store.getState().deleteItem(id)

    expect(ssStorage.delete).toHaveBeenCalledTimes(3)
    expect(ssStorage.delete).toHaveBeenCalledWith("ss-1")
    expect(ssStorage.delete).toHaveBeenCalledWith("ss-2")
    expect(ssStorage.delete).toHaveBeenCalledWith("ss-3")
  })

  it("deletes orphaned screenshots on updateItem", async () => {
    const ssStorage = createMockScreenshotStorage()
    const adapter = createMockAdapter()
    const store = createTabgroveStore(adapter, { screenshotStorage: ssStorage })
    await store.getState().hydrate()

    await store.getState().addItem({
      type: "link",
      title: "Test link",
      spaceId: store.getState().spaces[0].id,
      screenshotIds: ["ss-1", "ss-2", "ss-3"],
    })
    const id = store.getState().items[0].id

    await store.getState().updateItem(id, { screenshotIds: ["ss-1", "ss-3"] })

    expect(ssStorage.delete).toHaveBeenCalledTimes(1)
    expect(ssStorage.delete).toHaveBeenCalledWith("ss-2")
  })
})
