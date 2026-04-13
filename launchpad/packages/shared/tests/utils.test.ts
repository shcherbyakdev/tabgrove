import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import {
  getGreeting,
  getTodayISO,
  isOverdue,
  isToday,
  isUpcoming,
  daysOverdue,
  groupItemsBySpace,
  groupItemsByDay,
  filterTodayItems,
  filterUpcomingItems,
  countTodayProgress,
} from "../src/utils"
import type { Item, Space } from "../src/types"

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

describe("getGreeting", () => {
  afterEach(() => vi.useRealTimers())

  it("returns morning greeting before noon", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T09:00:00"))
    expect(getGreeting("Andrii")).toBe("Good morning, Andrii")
  })

  it("returns afternoon greeting", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T14:00:00"))
    expect(getGreeting("Andrii")).toBe("Good afternoon, Andrii")
  })

  it("returns evening greeting", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T20:00:00"))
    expect(getGreeting("Andrii")).toBe("Good evening, Andrii")
  })

  it("omits name when not provided", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T09:00:00"))
    expect(getGreeting()).toBe("Good morning")
  })
})

describe("date utilities", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T12:00:00"))
  })
  afterEach(() => vi.useRealTimers())

  it("getTodayISO returns today in ISO format", () => {
    expect(getTodayISO()).toBe("2026-04-12")
  })

  it("isToday returns true for today's date", () => {
    expect(isToday("2026-04-12")).toBe(true)
    expect(isToday("2026-04-11")).toBe(false)
  })

  it("isOverdue returns true for past dates", () => {
    expect(isOverdue("2026-04-11")).toBe(true)
    expect(isOverdue("2026-04-12")).toBe(false)
    expect(isOverdue("2026-04-13")).toBe(false)
  })

  it("isUpcoming returns true for any future date", () => {
    expect(isUpcoming("2026-04-12")).toBe(false)
    expect(isUpcoming("2026-04-13")).toBe(true)
    expect(isUpcoming("2026-04-19")).toBe(true)
    expect(isUpcoming("2026-04-20")).toBe(true)
    expect(isUpcoming("2026-12-31")).toBe(true)
  })

  it("daysOverdue returns correct count", () => {
    expect(daysOverdue("2026-04-10")).toBe(2)
    expect(daysOverdue("2026-04-12")).toBe(0)
  })
})

describe("filtering", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-04-12T12:00:00"))
  })
  afterEach(() => vi.useRealTimers())

  it("filterTodayItems includes today and overdue, excludes completed", () => {
    const items = [
      makeItem({ scheduledDate: "2026-04-12" }),
      makeItem({ scheduledDate: "2026-04-10" }),
      makeItem({ scheduledDate: "2026-04-12", completed: true }),
      makeItem({ scheduledDate: "2026-04-15" }),
      makeItem({}),
    ]
    const result = filterTodayItems(items)
    expect(result).toHaveLength(2)
  })

  it("countTodayProgress returns active and completed counts", () => {
    const items = [
      makeItem({ scheduledDate: "2026-04-12" }),
      makeItem({ scheduledDate: "2026-04-12", completed: true, completedAt: Date.now() }),
      makeItem({ scheduledDate: "2026-04-10" }),
      makeItem({ scheduledDate: "2026-04-12", completed: true, completedAt: Date.now() }),
      makeItem({ scheduledDate: "2026-04-15" }),
      makeItem({}),
    ]
    const result = countTodayProgress(items)
    expect(result).toEqual({ active: 2, completed: 2, total: 4 })
  })

  it("filterUpcomingItems includes all future dates, excludes completed", () => {
    const items = [
      makeItem({ scheduledDate: "2026-04-13" }),
      makeItem({ scheduledDate: "2026-04-19" }),
      makeItem({ scheduledDate: "2026-04-20" }),
      makeItem({ scheduledDate: "2026-12-31" }),
      makeItem({ scheduledDate: "2026-04-13", completed: true }),
    ]
    const result = filterUpcomingItems(items)
    expect(result).toHaveLength(4)
  })
})

describe("grouping", () => {
  it("groupItemsBySpace groups correctly", () => {
    const items = [
      makeItem({ spaceId: "a" }),
      makeItem({ spaceId: "b" }),
      makeItem({ spaceId: "a" }),
    ]
    const spaces: Space[] = [
      { id: "a", name: "Work", color: "#000", icon: "briefcase", isInbox: false, sortOrder: 0, createdAt: 0 },
      { id: "b", name: "Home", color: "#000", icon: "home", isInbox: false, sortOrder: 1, createdAt: 0 },
    ]
    const groups = groupItemsBySpace(items, spaces)
    expect(groups).toHaveLength(2)
    expect(groups[0].items).toHaveLength(2)
    expect(groups[1].items).toHaveLength(1)
  })

  it("groupItemsByDay groups by scheduledDate", () => {
    const items = [
      makeItem({ scheduledDate: "2026-04-13" }),
      makeItem({ scheduledDate: "2026-04-13" }),
      makeItem({ scheduledDate: "2026-04-15" }),
    ]
    const groups = groupItemsByDay(items)
    expect(groups).toHaveLength(2)
    expect(groups[0].date).toBe("2026-04-13")
    expect(groups[0].items).toHaveLength(2)
  })
})
