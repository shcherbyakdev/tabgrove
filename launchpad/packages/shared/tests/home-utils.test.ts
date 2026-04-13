import { describe, it, expect, vi, afterEach } from "vitest"
import { sortItemsByCreatedAt, formatRelativeTime } from "../src/utils"
import type { Item } from "../src/types"

const makeItem = (overrides: Partial<Item> = {}): Item => ({
  id: crypto.randomUUID(),
  spaceId: "space-1",
  type: "task",
  title: "Test",
  completed: false,
  sortOrder: 0,
  createdAt: Date.now(),
  ...overrides,
})

describe("sortItemsByCreatedAt", () => {
  it("sorts items by createdAt descending (newest first)", () => {
    const old = makeItem({ title: "Old", createdAt: 1000 })
    const mid = makeItem({ title: "Mid", createdAt: 2000 })
    const recent = makeItem({ title: "Recent", createdAt: 3000 })
    const sorted = sortItemsByCreatedAt([old, recent, mid])
    expect(sorted.map((i) => i.title)).toEqual(["Recent", "Mid", "Old"])
  })

  it("puts completed items at the bottom", () => {
    const active = makeItem({ title: "Active", createdAt: 1000 })
    const completedRecent = makeItem({ title: "Done", createdAt: 3000, completed: true })
    const sorted = sortItemsByCreatedAt([completedRecent, active])
    expect(sorted.map((i) => i.title)).toEqual(["Active", "Done"])
  })

  it("returns empty array for empty input", () => {
    expect(sortItemsByCreatedAt([])).toEqual([])
  })
})

describe("formatRelativeTime", () => {
  afterEach(() => vi.useRealTimers())

  it("returns 'just now' for timestamps less than 60s ago", () => {
    const now = Date.now()
    expect(formatRelativeTime(now - 30_000)).toBe("just now")
  })

  it("returns minutes for timestamps less than 1h ago", () => {
    const now = Date.now()
    expect(formatRelativeTime(now - 5 * 60_000)).toBe("5m ago")
  })

  it("returns hours for timestamps less than 24h ago", () => {
    const now = Date.now()
    expect(formatRelativeTime(now - 3 * 3_600_000)).toBe("3h ago")
  })

  it("returns days for timestamps less than 7d ago", () => {
    const now = Date.now()
    expect(formatRelativeTime(now - 5 * 86_400_000)).toBe("5d ago")
  })

  it("returns 1w at exactly 7 days boundary", () => {
    const now = Date.now()
    expect(formatRelativeTime(now - 7 * 86_400_000)).toBe("1w ago")
  })

  it("returns weeks for timestamps more than 7d ago", () => {
    const now = Date.now()
    expect(formatRelativeTime(now - 14 * 86_400_000)).toBe("2w ago")
  })
})
