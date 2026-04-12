import { describe, it, expect, beforeEach, vi } from "vitest"
import { ChromeStorageAdapter } from "../src/index"
import type { Item, Space, UserPreferences } from "@launchpad/shared"

const mockStorage: Record<string, unknown> = {}

const chromeMock = {
  storage: {
    sync: {
      get: vi.fn((keys: string[]) =>
        Promise.resolve(
          Object.fromEntries(keys.map((k) => [k, mockStorage[k]]))
        )
      ),
      set: vi.fn((data: Record<string, unknown>) => {
        Object.assign(mockStorage, data)
        return Promise.resolve()
      }),
      getBytesInUse: vi.fn(() => Promise.resolve(256)),
    },
    onChanged: {
      addListener: vi.fn(),
      removeListener: vi.fn(),
    },
  },
}

vi.stubGlobal("chrome", chromeMock)

describe("ChromeStorageAdapter", () => {
  let adapter: ChromeStorageAdapter

  beforeEach(() => {
    Object.keys(mockStorage).forEach((k) => delete mockStorage[k])
    vi.clearAllMocks()
    adapter = new ChromeStorageAdapter()
  })

  it("returns empty arrays when storage is empty", async () => {
    const items = await adapter.getItems()
    expect(items).toEqual([])
  })

  it("persists and retrieves items", async () => {
    const item: Item = {
      id: "test-id",
      spaceId: "space-1",
      type: "task",
      title: "Test task",
      completed: false,
      sortOrder: 0,
      createdAt: Date.now(),
    }
    await adapter.setItems([item])
    const items = await adapter.getItems()
    expect(items).toEqual([item])
  })

  it("persists and retrieves spaces", async () => {
    const space: Space = {
      id: "space-1",
      name: "Work",
      color: "#3B82F6",
      icon: "briefcase",
      isInbox: false,
      sortOrder: 1,
      createdAt: Date.now(),
    }
    await adapter.setSpaces([space])
    const spaces = await adapter.getSpaces()
    expect(spaces).toEqual([space])
  })

  it("persists and retrieves user preferences", async () => {
    const user: UserPreferences = { name: "Andrii", theme: "dark" }
    await adapter.setUser(user)
    const result = await adapter.getUser()
    expect(result).toEqual(user)
  })

  it("returns storage usage in bytes", async () => {
    const usage = await adapter.getStorageUsage()
    expect(usage.bytes).toBe(256)
    expect(usage.limit).toBeDefined()
  })

  it("registers and unregisters change listener", () => {
    const callback = vi.fn()
    const unsubscribe = adapter.onChanged(callback)
    expect(chromeMock.storage.onChanged.addListener).toHaveBeenCalled()
    unsubscribe()
    expect(chromeMock.storage.onChanged.removeListener).toHaveBeenCalled()
  })
})
