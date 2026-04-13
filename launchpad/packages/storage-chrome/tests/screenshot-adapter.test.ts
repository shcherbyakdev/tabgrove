import { describe, it, expect, beforeEach, vi } from "vitest"
import { ChromeScreenshotStorage } from "../src/screenshot-adapter"

// Mock chrome.storage.local
const mockStorage = new Map<string, unknown>()
const chromeStorageLocal = {
  get: vi.fn(async (keys: string[] | null) => {
    if (keys === null) {
      const result: Record<string, unknown> = {}
      for (const [key, value] of mockStorage) {
        result[key] = value
      }
      return result
    }
    const result: Record<string, unknown> = {}
    for (const key of keys) {
      if (mockStorage.has(key)) result[key] = mockStorage.get(key)
    }
    return result
  }),
  set: vi.fn(async (items: Record<string, unknown>) => {
    for (const [key, value] of Object.entries(items)) {
      mockStorage.set(key, value)
    }
  }),
  remove: vi.fn(async (keys: string[]) => {
    for (const key of keys) mockStorage.delete(key)
  }),
}

vi.stubGlobal("chrome", {
  storage: { local: chromeStorageLocal },
})

describe("ChromeScreenshotStorage", () => {
  let storage: ChromeScreenshotStorage

  beforeEach(() => {
    mockStorage.clear()
    vi.clearAllMocks()
    storage = new ChromeScreenshotStorage()
  })

  it("saves and retrieves a screenshot", async () => {
    await storage.save("abc", "data:image/jpeg;base64,/9j/4AAQ...")
    const result = await storage.get("abc")
    expect(result).toBe("data:image/jpeg;base64,/9j/4AAQ...")
  })

  it("returns null for missing screenshot", async () => {
    const result = await storage.get("nonexistent")
    expect(result).toBeNull()
  })

  it("deletes a screenshot", async () => {
    await storage.save("abc", "data:image/jpeg;base64,test")
    await storage.delete("abc")
    const result = await storage.get("abc")
    expect(result).toBeNull()
  })

  it("reports usage count", async () => {
    await storage.save("a", "data:image/jpeg;base64,aaaa")
    await storage.save("b", "data:image/jpeg;base64,bbbb")
    const usage = await storage.getUsage()
    expect(usage.count).toBe(2)
  })

  it("enforces max count", async () => {
    // ChromeScreenshotStorage still uses its own internal limit
    for (let i = 0; i < 30; i++) {
      await storage.save(`id-${i}`, `data:image/jpeg;base64,${i}`)
    }
    await expect(storage.save("overflow", "data:image/jpeg;base64,x")).rejects.toThrow(/limit/)
  })

  it("removes orphan screenshots", async () => {
    await storage.save("keep-1", "data:image/jpeg;base64,keep")
    await storage.save("orphan-1", "data:image/jpeg;base64,orphan")
    await storage.save("orphan-2", "data:image/jpeg;base64,orphan2")
    const removed = await storage.removeOrphans(new Set(["keep-1"]))
    expect(removed).toBe(2)
    expect(await storage.get("keep-1")).toBe("data:image/jpeg;base64,keep")
    expect(await storage.get("orphan-1")).toBeNull()
  })
})
