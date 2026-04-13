import { describe, it, expect, beforeEach, vi } from "vitest"
import { createLaunchpadStore } from "../src/store"
import type { StorageAdapter, Item, Space, UserPreferences, ScreenshotStorage } from "../src"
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

const createMockScreenshotStorage = (): ScreenshotStorage => ({
  save: vi.fn(async () => {}),
  get: vi.fn(async () => null),
  delete: vi.fn(async () => {}),
  getUsage: vi.fn(async () => ({ count: 0, estimatedBytes: 0 })),
})

describe("Store screenshot cleanup", () => {
  let adapter: StorageAdapter
  let screenshotStorage: ScreenshotStorage
  let store: ReturnType<typeof createLaunchpadStore>

  beforeEach(async () => {
    adapter = createMockAdapter()
    screenshotStorage = createMockScreenshotStorage()
    store = createLaunchpadStore(adapter, { screenshotStorage })
    await store.getState().hydrate()
  })

  it("deletes screenshot when deleting item with screenshotIds", async () => {
    await store.getState().addItem({
      type: "link",
      title: "With screenshot",
      spaceId: "inbox",
      screenshotIds: ["shot-1"],
    })
    const id = store.getState().items[0].id
    await store.getState().deleteItem(id)
    expect(screenshotStorage.delete).toHaveBeenCalledWith("shot-1")
  })

  it("does NOT call screenshot delete when item has no screenshotIds", async () => {
    await store.getState().addItem({
      type: "task",
      title: "No screenshot",
      spaceId: "inbox",
    })
    const id = store.getState().items[0].id
    await store.getState().deleteItem(id)
    expect(screenshotStorage.delete).not.toHaveBeenCalled()
  })

  it("deletes screenshots when clearing completed items", async () => {
    await store.getState().addItem({
      type: "link",
      title: "Done with shot",
      spaceId: "inbox",
      screenshotIds: ["shot-2"],
    })
    const id = store.getState().items[0].id
    await store.getState().toggleComplete(id)
    await store.getState().clearCompleted()
    expect(screenshotStorage.delete).toHaveBeenCalledWith("shot-2")
  })

  it("deletes screenshots when archiving old items", async () => {
    await store.getState().addItem({
      type: "link",
      title: "Old with shot",
      spaceId: "inbox",
      screenshotIds: ["shot-3"],
    })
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
    expect(screenshotStorage.delete).toHaveBeenCalledWith("shot-3")
  })

  it("works without screenshotStorage (backward compatible)", async () => {
    const storeNoScreenshot = createLaunchpadStore(adapter)
    await storeNoScreenshot.getState().hydrate()
    await storeNoScreenshot.getState().addItem({
      type: "link",
      title: "Test",
      spaceId: "inbox",
    })
    const id = storeNoScreenshot.getState().items[0].id
    await storeNoScreenshot.getState().deleteItem(id)
    expect(storeNoScreenshot.getState().items).toHaveLength(0)
  })
})
