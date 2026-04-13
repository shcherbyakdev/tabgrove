# New Tab Home Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the default Today view with a Home dashboard that combines a shortcuts row, filterable items grid, and a prominent Today rail — preserving the "know what matters today" value prop.

**Architecture:** New `HomeView` component orchestrates `ShortcutsRow`, `ItemsGrid`, and `TodayRail`. Each view subscribes directly to the Zustand store (no prop threading through layout). Virtual scrolling via `@tanstack/react-virtual` for the grid. `chrome.history` via optional runtime permission.

**Tech Stack:** React 18, Zustand, @tanstack/react-virtual, chrome.history API, Tailwind CSS 4, Vitest

**Spec:** `docs/superpowers/specs/2026-04-13-newtab-home-redesign-design.md`

---

## File Structure

### New files

| File | Responsibility |
|------|---------------|
| `packages/shared/src/home-types.ts` | PinnedShortcut, HomePreferences, LocalHomeState types |
| `packages/shared/tests/home-utils.test.ts` | Tests for new home utilities |
| `apps/extension/components/home-view.tsx` | Home view orchestrator |
| `apps/extension/components/home-top-bar.tsx` | Greeting + CTA + avatar bar |
| `apps/extension/components/sign-in-cta.tsx` | Engagement-triggered CTA pill |
| `apps/extension/components/shortcuts-row.tsx` | Pinned favorites + recently visited |
| `apps/extension/components/today-rail.tsx` | 280px persistent today sidebar |
| `apps/extension/components/items-grid.tsx` | Virtual-scrolled grid/list with filter |
| `apps/extension/components/virtual-grid-row.tsx` | Single row of up to 3 cards |
| `apps/extension/hooks/use-history-shortcuts.ts` | chrome.history query + caching hook |
| `apps/extension/hooks/use-home-store.ts` | Direct store subscriptions for HomeView |
| `packages/shared/tests/store-home.test.ts` | Tests for new store actions |

### Modified files

| File | Changes |
|------|---------|
| `packages/shared/src/types.ts` | Add `'home'` to ViewType, export AuthStatus update |
| `packages/shared/src/store.ts` | New actions, fix reorderItems, authStatus default, activeView default |
| `packages/shared/src/constants.ts` | Add MAX_PINNED_SHORTCUTS, CTA thresholds |
| `packages/shared/src/utils.ts` | Add sortItemsByCreatedAt, formatRelativeTime |
| `packages/shared/src/index.ts` | Re-export new types |
| `apps/extension/entrypoints/newtab/main.tsx` | Break init waterfall, split subscriptions |
| `apps/extension/components/newtab-layout.tsx` | Add Home view routing, remove prop threading |
| `apps/extension/components/sidebar.tsx` | Add Home nav item |
| `apps/extension/wxt.config.ts` | Add optional_permissions: ["history"] |
| `packages/ui/src/components/item-card.tsx` | Memoize hostname, fix screenshot aspect-ratio |

---

## Task 1: Types & Constants

**Files:**
- Modify: `packages/shared/src/types.ts`
- Modify: `packages/shared/src/constants.ts`
- Create: `packages/shared/src/home-types.ts`

- [ ] **Step 1: Update ViewType and export AuthStatus from types.ts**

In `packages/shared/src/types.ts`, change line 48 and add AuthStatus:

```typescript
export type ViewType = "home" | "today" | "upcoming" | "library" | "settings"
```

- [ ] **Step 2: Create home-types.ts**

Create `packages/shared/src/home-types.ts`:

```typescript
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
```

- [ ] **Step 3: Update UserPreferences in types.ts**

In `packages/shared/src/types.ts`, update the UserPreferences interface:

```typescript
import type { PinnedShortcut, HomePreferences } from "./home-types"

export interface UserPreferences {
  name?: string
  theme: "light" | "dark" | "system"
  pinnedShortcuts?: PinnedShortcut[]
  home?: HomePreferences
}
```

Note: fields are optional (`?`) for backwards compatibility — existing users have no `pinnedShortcuts` or `home` stored yet.

- [ ] **Step 4: Add constants**

In `packages/shared/src/constants.ts`, add after line 6:

```typescript
export const MAX_PINNED_SHORTCUTS = 8
export const MAX_HIDDEN_HISTORY_DOMAINS = 100
export const CTA_ITEMS_THRESHOLD = 5
export const CTA_DAYS_THRESHOLD = 3
```

- [ ] **Step 5: Update shared package index**

In `packages/shared/src/index.ts`, add re-exports:

```typescript
export type { PinnedShortcut, HomePreferences, LocalHomeState } from "./home-types"
export { DEFAULT_HOME_PREFERENCES } from "./home-types"
```

Also verify that `AuthStatus` is already re-exported from the store. Check `index.ts` — if `AuthStatus` is not re-exported, add:
```typescript
export type { AuthStatus } from "./store"
```

- [ ] **Step 6: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: PASS (no errors)

- [ ] **Step 7: Commit**

```bash
git add packages/shared/src/types.ts packages/shared/src/home-types.ts packages/shared/src/constants.ts packages/shared/src/index.ts
git commit -m "feat: add home view types, constants, and updated ViewType"
```

---

## Task 2: Store Updates

**Files:**
- Modify: `packages/shared/src/store.ts`
- Create: `packages/shared/tests/store-home.test.ts`
- Modify: `packages/shared/tests/store.test.ts`

- [ ] **Step 1: Write tests for new store actions**

Create `packages/shared/tests/store-home.test.ts`:

```typescript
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
    // updatedAt should remain unchanged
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd launchpad && pnpm test -- packages/shared/tests/store-home.test.ts`
Expected: FAIL — `addPinnedShortcut`, `removePinnedShortcut`, `setViewMode` don't exist yet; `activeView` defaults to `"today"`; `authStatus` defaults to `"signed_out"`.

- [ ] **Step 3: Update store — AuthStatus, activeView default, LaunchpadState interface**

In `packages/shared/src/store.ts`:

Change line 28:
```typescript
type AuthStatus = "signed_out" | "restoring" | "signing_in" | "signed_in" | "error"
```

Change the `LaunchpadState` interface (line 31-65), update `activeView` type and add new actions:
```typescript
  activeView: "home" | "today" | "upcoming" | "library" | "settings"
```

Update `setView` signature:
```typescript
  setView(view: "home" | "today" | "upcoming" | "library" | "settings"): void
```

Add new action signatures in the interface:
```typescript
  addPinnedShortcut(input: { url: string; title: string; favicon?: string }): Promise<void>
  removePinnedShortcut(id: string): Promise<void>
  reorderPinnedShortcuts(orderedIds: string[]): Promise<void>
  setViewMode(mode: "grid" | "list"): Promise<void>
```

Change defaults (lines 86, 89):
```typescript
    activeView: "home",
    // ...
    authStatus: "restoring",
```

- [ ] **Step 4: Fix reorderItems — remove updatedAt mutation**

In `packages/shared/src/store.ts`, line 200-217, change the map callback:

```typescript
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
          await adapterRef.current.setItems(items)
        } catch {
          set({ items: previousItems })
        }
      })
    },
```

Note: removed `updatedAt: now` — reorder only mutates `sortOrder`.

- [ ] **Step 5: Add pinned shortcuts actions**

After the `setUser` action in store.ts, add:

```typescript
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
```

**IMPORTANT: Add these imports at the TOP of store.ts BEFORE implementing the actions:**
```typescript
import type { PinnedShortcut } from "./home-types"
import { DEFAULT_HOME_PREFERENCES } from "./home-types"
import { MAX_PINNED_SHORTCUTS } from "./constants"
```

- [ ] **Step 6: Update exports**

In `packages/shared/src/store.ts`, update the export line at the bottom:

```typescript
export type { LaunchpadState, AddItemInput, AddSpaceInput, AuthStatus, SyncStatus }
```

No change needed — AuthStatus is already exported.

- [ ] **Step 7: Run tests**

Run: `cd launchpad && pnpm test -- packages/shared/tests/store-home.test.ts`
Expected: PASS

- [ ] **Step 8: Run existing store tests to verify no regressions**

Run: `cd launchpad && pnpm test -- packages/shared/tests/store.test.ts`
Expected: PASS. The `reorderItems` test on line 128-135 checks sort order only — it doesn't assert on `updatedAt`, so this should still pass.

- [ ] **Step 9: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: PASS

- [ ] **Step 10: Commit**

```bash
git add packages/shared/src/store.ts packages/shared/src/home-types.ts packages/shared/tests/store-home.test.ts
git commit -m "feat: add Home store actions — pinned shortcuts, viewMode, auth restoring state"
```

---

## Task 3: Utility Functions

**Files:**
- Modify: `packages/shared/src/utils.ts`
- Modify: `packages/shared/tests/home-utils.test.ts`

- [ ] **Step 1: Write tests for new utilities**

Create `packages/shared/tests/home-utils.test.ts`:

```typescript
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

  it("returns days for timestamps less than 30d ago", () => {
    const now = Date.now()
    expect(formatRelativeTime(now - 5 * 86_400_000)).toBe("5d ago")
  })

  it("returns 7d at exactly 7 days boundary", () => {
    const now = Date.now()
    expect(formatRelativeTime(now - 7 * 86_400_000)).toBe("1w ago")
  })

  it("returns weeks for timestamps more than 7d ago", () => {
    const now = Date.now()
    expect(formatRelativeTime(now - 14 * 86_400_000)).toBe("2w ago")
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd launchpad && pnpm test -- packages/shared/tests/home-utils.test.ts`
Expected: FAIL — functions don't exist yet.

- [ ] **Step 3: Implement utilities**

Add to the bottom of `packages/shared/src/utils.ts`:

```typescript
export const sortItemsByCreatedAt = (items: Item[]): Item[] =>
  [...items].sort((a, b) => {
    // Completed items go to the bottom
    if (a.completed !== b.completed) return a.completed ? 1 : -1
    // Then sort by createdAt descending
    return b.createdAt - a.createdAt
  })

export const formatRelativeTime = (timestamp: number): string => {
  const diff = Date.now() - timestamp
  const seconds = Math.floor(diff / 1000)
  if (seconds < 60) return "just now"
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  const weeks = Math.floor(days / 7)
  return `${weeks}w ago`
}
```

- [ ] **Step 4: Run tests**

Run: `cd launchpad && pnpm test -- packages/shared/tests/home-utils.test.ts`
Expected: PASS

- [ ] **Step 5: Update shared index exports**

In `packages/shared/src/index.ts`, add:

```typescript
export { sortItemsByCreatedAt, formatRelativeTime } from "./utils"
```

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/utils.ts packages/shared/tests/home-utils.test.ts packages/shared/src/index.ts
git commit -m "feat: add sortItemsByCreatedAt and formatRelativeTime utilities"
```

---

## Task 4: Performance — Init Waterfall Fix

**Files:**
- Modify: `apps/extension/entrypoints/newtab/main.tsx`

- [ ] **Step 1: Break init sequence**

Replace the `useEffect` init block in `main.tsx` (lines 36-55):

```typescript
  useEffect(() => {
    const init = async () => {
      // Critical path: hydrate and show UI immediately
      await store.getState().hydrate()
      setReady(true)

      // Background tasks — non-blocking
      store.getState().archiveOldItems()
      store.getState().refreshStorageUsage()
      restoreSession(store)

      // One-time cleanup: remove legacy local screenshots
      chrome.storage.local.get(null).then((all) => {
        const legacyKeys = Object.keys(all).filter((k) => k.startsWith(SCREENSHOT_STORAGE_KEY_PREFIX))
        if (legacyKeys.length > 0) {
          chrome.storage.local.remove(legacyKeys)
          console.log(`[Launchpad] Cleaned up ${legacyKeys.length} legacy local screenshots`)
        }
      })
    }
    init()
  }, [])
```

Key change: `setReady(true)` moves right after `hydrate()`. `archiveOldItems`, `refreshStorageUsage`, and `restoreSession` fire in the background (no `await`).

- [ ] **Step 2: Verify auth state flow**

Since `authStatus` now defaults to `"restoring"` (from Task 2), the SignInCta component will render in a loading state until `restoreSession` resolves and calls `setAuthState({ authStatus: "signed_in" })` or `setAuthState({ authStatus: "signed_out" })`. No CTA flash.

Check `apps/extension/lib/auth.ts` — confirm that `restoreSession` sets `authStatus` on both success and failure paths. If it only sets on success, add a fallback:

After `restoreSession(store)`, add a timeout fallback:

```typescript
      // Fallback: if restoreSession hasn't resolved auth in 5s, assume signed out
      restoreSession(store).catch(() => {
        store.getState().setAuthState({ authStatus: "signed_out" })
      })
```

- [ ] **Step 3: Test manually**

Run: `cd launchpad && pnpm dev`
Open the extension new tab. Verify:
- UI appears immediately after hydration (no waiting for auth)
- If signed in: avatar appears after a brief delay
- If signed out: no CTA flash (CTA is engagement-gated, won't show yet)

- [ ] **Step 4: Commit**

```bash
git add apps/extension/entrypoints/newtab/main.tsx
git commit -m "perf: break init waterfall — show UI after hydrate, background auth restore"
```

---

## Task 5: Manifest & Sidebar Updates

**Files:**
- Modify: `apps/extension/wxt.config.ts`
- Modify: `apps/extension/components/sidebar.tsx`

- [ ] **Step 1: Add optional_permissions**

In `apps/extension/wxt.config.ts`, add `optional_permissions` inside the `manifest` object (after the `permissions` line):

```typescript
    permissions: ["storage", "identity", "activeTab", "contextMenus", "scripting"],
    optional_permissions: ["history"],
```

- [ ] **Step 2: Add Home nav item to sidebar**

In `apps/extension/components/sidebar.tsx`, update the `viewItems` array (line 14-18). Add Home as the first item:

```typescript
  const viewItems: { view: ViewType; label: string; icon: typeof Home }[] = [
    { view: "home", label: "Home", icon: Home },
    { view: "today", label: "Today", icon: Zap },
    { view: "upcoming", label: "Upcoming", icon: CalendarDays },
    { view: "library", label: "Library", icon: Library },
  ]
```

Add the `Home` import from lucide-react:

```typescript
import { Zap, CalendarDays, Library, Settings, ChevronLeft, ChevronRight, Columns3, Home } from "lucide-react"
```

Also update the `SidebarProps` interface and `onViewChange` type to accept the new ViewType:

```typescript
import type { ViewType } from "@launchpad/shared"
```

- [ ] **Step 3: Run dev server and verify sidebar**

Run: `cd launchpad && pnpm dev`
Verify: Home icon appears as first sidebar item. Clicking it sets `activeView` to `"home"`. The view won't render yet (no HomeView component), but the sidebar navigation should work.

- [ ] **Step 4: Commit**

```bash
git add apps/extension/wxt.config.ts apps/extension/components/sidebar.tsx
git commit -m "feat: add Home nav to sidebar + optional history permission in manifest"
```

---

## Task 6: HomeTopBar Component

**Files:**
- Create: `apps/extension/components/home-top-bar.tsx`

- [ ] **Step 1: Create HomeTopBar**

Create `apps/extension/components/home-top-bar.tsx`:

```typescript
import { useStore } from "zustand"
import { getGreeting } from "@launchpad/shared"
import { SignInCta } from "./sign-in-cta"

interface HomeTopBarProps {
  store: ReturnType<typeof import("@launchpad/shared").createLaunchpadStore>
  onSignIn: () => void
  onSignOut: () => void
}

export const HomeTopBar = ({ store, onSignIn, onSignOut }: HomeTopBarProps) => {
  const userName = useStore(store, (s) => s.user.name)
  const authStatus = useStore(store, (s) => s.authStatus)
  const userAvatar = useStore(store, (s) => s.userAvatar)
  const userEmail = useStore(store, (s) => s.userEmail)

  return (
    <div className="flex items-center gap-3 border-b border-border px-6 py-3">
      <h1 className="text-base font-bold text-text">{getGreeting(userName)}</h1>
      <div className="flex-1" />
      <SignInCta
        store={store}
        authStatus={authStatus}
        userAvatar={userAvatar}
        userEmail={userEmail}
        userName={userName}
        onSignIn={onSignIn}
        onSignOut={onSignOut}
      />
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/components/home-top-bar.tsx
git commit -m "feat: add HomeTopBar component — greeting + CTA + avatar"
```

---

## Task 7: SignInCta Component

**Files:**
- Create: `apps/extension/components/sign-in-cta.tsx`

- [ ] **Step 1: Create SignInCta**

Create `apps/extension/components/sign-in-cta.tsx`:

```typescript
import { useState } from "react"
import { useStore } from "zustand"
import { Loader2, RefreshCw } from "lucide-react"
import { CTA_ITEMS_THRESHOLD, CTA_DAYS_THRESHOLD } from "@launchpad/shared"
import type { AuthStatus } from "@launchpad/shared"

interface SignInCtaProps {
  store: ReturnType<typeof import("@launchpad/shared").createLaunchpadStore>
  authStatus: AuthStatus
  userAvatar?: string
  userEmail?: string
  userName?: string
  onSignIn: () => void
  onSignOut: () => void
}

export const SignInCta = ({
  store,
  authStatus,
  userAvatar,
  userEmail,
  userName,
  onSignIn,
  onSignOut,
}: SignInCtaProps) => {
  const [showDropdown, setShowDropdown] = useState(false)
  const homePrefs = useStore(store, (s) => s.user.home)
  const itemCount = useStore(store, (s) => s.items.length)

  // Restoring — show spinner in avatar area
  if (authStatus === "restoring") {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface">
        <Loader2 className="h-4 w-4 animate-spin text-text-muted" />
      </div>
    )
  }

  // Signed in — show avatar + dropdown
  if (authStatus === "signed_in") {
    return (
      <div className="relative">
        <button
          onClick={() => setShowDropdown(!showDropdown)}
          className="flex items-center gap-2"
        >
          {userAvatar ? (
            <img src={userAvatar} alt="" className="h-8 w-8 rounded-full" />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-white text-xs font-bold">
              {(userName ?? userEmail ?? "U")[0].toUpperCase()}
            </div>
          )}
          {userName && <span className="text-sm font-medium text-text">{userName}</span>}
        </button>
        {showDropdown && (
          <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-border bg-surface p-3 shadow-lg z-50">
            {userEmail && <p className="mb-2 text-xs text-text-muted">{userEmail}</p>}
            <button
              onClick={() => { onSignOut(); setShowDropdown(false) }}
              className="w-full rounded-md px-3 py-1.5 text-left text-sm text-text hover:bg-elevated"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    )
  }

  // Error — retry button
  if (authStatus === "error") {
    return (
      <button
        onClick={onSignIn}
        className="flex items-center gap-2 rounded-full bg-warning-subtle px-4 py-1.5 text-sm font-semibold text-warning"
      >
        <RefreshCw className="h-3.5 w-3.5" />
        Sync issue — Retry
      </button>
    )
  }

  // Signing in — spinner pill
  if (authStatus === "signing_in") {
    return (
      <div className="flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-1.5 text-sm text-white">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Signing in...
      </div>
    )
  }

  // Signed out — check engagement threshold
  const ctaDismissed = homePrefs?.ctaDismissed ?? false
  if (ctaDismissed) {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-text-muted">
        <span className="text-sm">👤</span>
      </div>
    )
  }

  const installedAt = homePrefs?.installedAt ?? Date.now()
  const daysSinceInstall = Math.floor((Date.now() - installedAt) / 86_400_000)
  const meetsThreshold = itemCount >= CTA_ITEMS_THRESHOLD || daysSinceInstall >= CTA_DAYS_THRESHOLD

  if (!meetsThreshold) {
    return (
      <div className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-text-muted">
        <span className="text-sm">👤</span>
      </div>
    )
  }

  // Show CTA
  return (
    <button
      onClick={onSignIn}
      className="flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 px-4 py-1.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/30 transition-shadow hover:shadow-lg hover:shadow-indigo-500/40"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
      </svg>
      Sync your items
      <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-xs font-semibold">Sign in</span>
    </button>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/components/sign-in-cta.tsx
git commit -m "feat: add SignInCta component — engagement-gated with state transitions"
```

---

## Task 8: TodayRail Component

**Files:**
- Create: `apps/extension/components/today-rail.tsx`

- [ ] **Step 1: Create TodayRail**

Create `apps/extension/components/today-rail.tsx`:

```typescript
import { useStore } from "zustand"
import { filterTodayItems, countTodayProgress, getTodayISO } from "@launchpad/shared"
import { Check } from "lucide-react"

interface TodayRailProps {
  store: ReturnType<typeof import("@launchpad/shared").createLaunchpadStore>
  onOpen: (url: string) => void
}

export const TodayRail = ({ store, onOpen }: TodayRailProps) => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const setView = useStore(store, (s) => s.setView)

  const todayItems = filterTodayItems(items)
  const progress = countTodayProgress(items)
  const completedToday = items.filter(
    (i) => i.completed && i.scheduledDate && (i.scheduledDate === getTodayISO() || i.scheduledDate < getTodayISO())
  )

  const todayDate = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })

  const getSpaceName = (spaceId: string) => spaces.find((s) => s.id === spaceId)?.name ?? ""

  return (
    <div className="flex w-[280px] min-w-[280px] flex-col border-l border-border pl-5">
      {/* Header */}
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-sm font-bold text-text">Today</h2>
        <span className="text-xs text-text-muted">{todayDate}</span>
      </div>
      <p className="mb-4 text-xs text-text-muted">
        {progress.active} remaining · {progress.completed} done
      </p>

      {/* Progress bar */}
      {progress.total > 0 && (
        <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${(progress.completed / progress.total) * 100}%` }}
          />
        </div>
      )}

      {/* Active items */}
      {todayItems.length > 0 ? (
        <div className="flex flex-col gap-2">
          {todayItems.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-2 rounded-lg border border-border bg-bg p-2.5"
            >
              <button
                onClick={() => toggleComplete(item.id)}
                className="mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border-2 border-accent"
              />
              <div className="min-w-0 flex-1">
                <button
                  onClick={() => item.url ? onOpen(item.url) : undefined}
                  className="block truncate text-xs font-medium text-text text-left"
                >
                  {item.title}
                </button>
                {getSpaceName(item.spaceId) && (
                  <span className="text-[10px] text-text-muted">{getSpaceName(item.spaceId)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border p-4 text-center">
          <p className="text-xs text-text-muted">
            {progress.completed > 0
              ? "All clear for today!"
              : "Schedule your first item to see it here"}
          </p>
        </div>
      )}

      {/* Completed */}
      {completedToday.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs text-text-muted">Completed</p>
          <div className="flex flex-col gap-1.5">
            {completedToday.map((item) => (
              <div key={item.id} className="flex items-center gap-2 px-2.5 py-1 opacity-40">
                <div className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded bg-accent">
                  <Check className="h-2.5 w-2.5 text-white" />
                </div>
                <span className="truncate text-xs line-through">{item.title}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* See all link */}
      {progress.total > 0 && (
        <button
          onClick={() => setView("today")}
          className="mt-auto pt-4 text-xs font-medium text-accent hover:underline text-left"
        >
          See all →
        </button>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/components/today-rail.tsx
git commit -m "feat: add TodayRail component — 280px persistent today sidebar"
```

---

## Task 9: ShortcutsRow Component

**Files:**
- Create: `apps/extension/hooks/use-history-shortcuts.ts`
- Create: `apps/extension/components/shortcuts-row.tsx`

- [ ] **Step 1: Create useHistoryShortcuts hook**

Create `apps/extension/hooks/use-history-shortcuts.ts`:

```typescript
import { useEffect, useState } from "react"

interface HistoryShortcut {
  url: string
  title: string
  domain: string
  favicon: string
}

export const useHistoryShortcuts = (
  hasPermission: boolean,
  pinnedDomains: string[],
  hiddenDomains: string[]
): HistoryShortcut[] => {
  const [shortcuts, setShortcuts] = useState<HistoryShortcut[]>([])

  useEffect(() => {
    if (!hasPermission) {
      setShortcuts([])
      return
    }

    chrome.history.search(
      { text: "", maxResults: 100, startTime: Date.now() - 30 * 86_400_000 },
      (results) => {
        const domainMap = new Map<string, { url: string; title: string; visitCount: number }>()

        for (const entry of results) {
          if (!entry.url) continue
          try {
            const url = new URL(entry.url)
            if (url.protocol === "chrome:" || url.protocol === "chrome-extension:") continue
            const domain = url.hostname

            if (pinnedDomains.includes(domain) || hiddenDomains.includes(domain)) continue

            const existing = domainMap.get(domain)
            const visitCount = entry.visitCount ?? 0
            if (!existing || visitCount > existing.visitCount) {
              domainMap.set(domain, {
                url: entry.url,
                title: domain.replace(/^www\./, ""),
                visitCount,
              })
            }
          } catch {
            // Skip invalid URLs
          }
        }

        const sorted = Array.from(domainMap.entries())
          .sort(([, a], [, b]) => b.visitCount - a.visitCount)
          .slice(0, 8)
          .map(([domain, data]) => ({
            url: data.url,
            title: data.title,
            domain,
            favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
          }))

        setShortcuts(sorted)
      }
    )
  }, [hasPermission, pinnedDomains.join(","), hiddenDomains.join(",")])

  return shortcuts
}
```

- [ ] **Step 2: Create ShortcutsRow**

Create `apps/extension/components/shortcuts-row.tsx`:

```typescript
import { useState } from "react"
import { useStore } from "zustand"
import { Pin, X, Plus } from "lucide-react"
import { DEFAULT_HOME_PREFERENCES } from "@launchpad/shared"
import { useHistoryShortcuts } from "../hooks/use-history-shortcuts"

interface ShortcutsRowProps {
  store: ReturnType<typeof import("@launchpad/shared").createLaunchpadStore>
}

export const ShortcutsRow = ({ store }: ShortcutsRowProps) => {
  const pinnedShortcuts = useStore(store, (s) => s.user.pinnedShortcuts ?? [])
  const homePrefs = useStore(store, (s) => s.user.home)
  const addPinnedShortcut = useStore(store, (s) => s.addPinnedShortcut)
  const removePinnedShortcut = useStore(store, (s) => s.removePinnedShortcut)

  const hasPermission = homePrefs?.historyPermissionGranted ?? false
  const pinnedDomains = pinnedShortcuts.map((s) => {
    try { return new URL(s.url).hostname } catch { return "" }
  })

  // TODO: load hiddenDomains from chrome.storage.local in a future task
  const hiddenDomains: string[] = []

  const historyShortcuts = useHistoryShortcuts(hasPermission, pinnedDomains, hiddenDomains)

  const [showAddInput, setShowAddInput] = useState(false)
  const [addUrl, setAddUrl] = useState("")

  const requestHistoryPermission = async () => {
    const granted = await chrome.permissions.request({ permissions: ["history"] })
    if (granted) {
      const currentHome = store.getState().user.home ?? DEFAULT_HOME_PREFERENCES
      await store.getState().setUser({
        home: { ...currentHome, historyPermissionGranted: true },
      })
    }
  }

  const handleAddPin = async () => {
    if (!addUrl.trim()) return
    try {
      const url = addUrl.startsWith("http") ? addUrl : `https://${addUrl}`
      const domain = new URL(url).hostname.replace(/^www\./, "")
      await addPinnedShortcut({ url, title: domain })
      setAddUrl("")
      setShowAddInput(false)
    } catch {
      // Invalid URL
    }
  }

  const handlePinFromHistory = async (url: string, title: string) => {
    const favicon = `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`
    await addPinnedShortcut({ url, title, favicon })
  }

  return (
    <div>
      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted/40">
        Shortcuts
      </div>
      <div className="flex items-start gap-3">
        {/* Pinned shortcuts */}
        {pinnedShortcuts.map((shortcut) => (
          <ShortcutItem
            key={shortcut.id}
            url={shortcut.url}
            title={shortcut.title}
            favicon={shortcut.favicon ?? `https://www.google.com/s2/favicons?domain=${new URL(shortcut.url).hostname}&sz=64`}
            isPinned
            onRemove={() => removePinnedShortcut(shortcut.id)}
          />
        ))}

        {/* Divider */}
        {pinnedShortcuts.length > 0 && historyShortcuts.length > 0 && (
          <div className="mx-1 h-11 w-px flex-shrink-0 self-start bg-border" />
        )}

        {/* History shortcuts */}
        {historyShortcuts.map((shortcut) => (
          <ShortcutItem
            key={shortcut.domain}
            url={shortcut.url}
            title={shortcut.title}
            favicon={shortcut.favicon}
            onPin={() => handlePinFromHistory(shortcut.url, shortcut.title)}
          />
        ))}

        {/* Enable history button (if no permission) */}
        {!hasPermission && pinnedShortcuts.length === 0 && (
          <button
            onClick={requestHistoryPermission}
            className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-text-muted hover:border-accent hover:text-accent"
          >
            Show recently visited
          </button>
        )}

        {/* Add pin button */}
        {showAddInput ? (
          <div className="flex items-center gap-1">
            <input
              value={addUrl}
              onChange={(e) => setAddUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddPin()}
              placeholder="URL"
              className="w-28 rounded-lg border border-border bg-bg px-2 py-1.5 text-xs"
              autoFocus
            />
            <button onClick={handleAddPin} className="text-xs text-accent">Add</button>
            <button onClick={() => { setShowAddInput(false); setAddUrl("") }} className="text-xs text-text-muted">✕</button>
          </div>
        ) : (
          <button
            onClick={() => setShowAddInput(true)}
            className="flex w-15 flex-col items-center gap-1"
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-dashed border-border text-text-muted/40 hover:border-accent hover:text-accent">
              <Plus className="h-4 w-4" />
            </div>
            <span className="text-[10px] text-text-muted/40">Pin</span>
          </button>
        )}
      </div>
    </div>
  )
}

const ShortcutItem = ({
  url,
  title,
  favicon,
  isPinned,
  onRemove,
  onPin,
}: {
  url: string
  title: string
  favicon: string
  isPinned?: boolean
  onRemove?: () => void
  onPin?: () => void
}) => {
  const [hovered, setHovered] = useState(false)

  return (
    <div
      className="group relative flex w-15 flex-col items-center gap-1"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <a
        href={url}
        className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface border border-border hover:border-accent transition-colors"
      >
        <img src={favicon} alt="" className="h-5 w-5 rounded" loading="lazy" />
      </a>
      <span className="max-w-full truncate text-[10px] text-text-muted">{title}</span>

      {/* Hover actions */}
      {hovered && (
        <>
          {isPinned && onRemove && (
            <button
              onClick={(e) => { e.preventDefault(); onRemove() }}
              className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-white"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          )}
          {!isPinned && onPin && (
            <button
              onClick={(e) => { e.preventDefault(); onPin() }}
              className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-white"
            >
              <Pin className="h-2.5 w-2.5" />
            </button>
          )}
        </>
      )}

      {/* Pin indicator */}
      {isPinned && !hovered && (
        <div className="absolute -right-0.5 -top-0.5 text-[8px] opacity-40">📌</div>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Commit**

```bash
git add apps/extension/hooks/use-history-shortcuts.ts apps/extension/components/shortcuts-row.tsx
git commit -m "feat: add ShortcutsRow + useHistoryShortcuts — pinned favorites + history"
```

---

## Task 10: ItemsGrid + VirtualGridRow

**Files:**
- Create: `apps/extension/components/virtual-grid-row.tsx`
- Create: `apps/extension/components/items-grid.tsx`

- [ ] **Step 1: Install @tanstack/react-virtual**

Run: `cd launchpad && pnpm add @tanstack/react-virtual --filter @launchpad/extension`

- [ ] **Step 2: Create VirtualGridRow**

Create `apps/extension/components/virtual-grid-row.tsx`:

```typescript
import { ItemCardWithScreenshot } from "./item-card-with-screenshot"
import type { Item, Space } from "@launchpad/shared"

interface VirtualGridRowProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => Promise<void>
  onOpen: (url: string) => void
  onDeleteItem: (id: string) => Promise<void>
  onUpdateItem: (id: string, updates: Record<string, unknown>) => Promise<void>
  onSpaceFilter: (spaceId: string) => void
}

export const VirtualGridRow = ({
  items,
  spaces,
  onToggleComplete,
  onOpen,
  onDeleteItem,
  onUpdateItem,
  onSpaceFilter,
}: VirtualGridRowProps) => {
  return (
    <div className="flex gap-3">
      {items.map((item) => {
        const space = spaces.find((s) => s.id === item.spaceId)
        return (
          <div key={item.id} className="flex-1 min-w-0">
            <ItemCardWithScreenshot
              item={item}
              spaceName={space?.name}
              spaceColor={space?.color}
              onToggleComplete={() => onToggleComplete(item.id)}
              onOpen={item.url ? () => onOpen(item.url!) : undefined}
              onDelete={() => onDeleteItem(item.id)}
              onUpdate={(updates) => onUpdateItem(item.id, updates)}
              showDragHandle={false}
            />
          </div>
        )
      })}
      {/* Fill remaining slots to maintain grid alignment */}
      {Array.from({ length: 3 - items.length }).map((_, i) => (
        <div key={`empty-${i}`} className="flex-1 min-w-0" />
      ))}
    </div>
  )
}
```

- [ ] **Step 3: Create ItemsGrid**

Create `apps/extension/components/items-grid.tsx`:

```typescript
import { useState, useMemo, useRef, useCallback } from "react"
import { useStore } from "zustand"
import { useVirtualizer } from "@tanstack/react-virtual"
import { sortItemsByCreatedAt, formatRelativeTime } from "@launchpad/shared"
import { VirtualGridRow } from "./virtual-grid-row"
import { LayoutGrid, List } from "lucide-react"
import type { Item, Space } from "@launchpad/shared"

interface ItemsGridProps {
  store: ReturnType<typeof import("@launchpad/shared").createLaunchpadStore>
  onOpen: (url: string) => void
}

export const ItemsGrid = ({ store, onOpen }: ItemsGridProps) => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const viewMode = useStore(store, (s) => s.user.home?.viewMode ?? "grid")
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const deleteItem = useStore(store, (s) => s.deleteItem)
  const updateItem = useStore(store, (s) => s.updateItem)
  const setViewMode = useStore(store, (s) => s.setViewMode)

  const [activeSpace, setActiveSpace] = useState<string | null>(null)

  const filteredItems = useMemo(() => {
    const sorted = sortItemsByCreatedAt(items)
    if (!activeSpace) return sorted
    return sorted.filter((i) => i.spaceId === activeSpace)
  }, [items, activeSpace])

  // Group into rows of 3 for grid mode
  const rows = useMemo(() => {
    if (viewMode === "list") return filteredItems.map((item) => [item])
    const result: Item[][] = []
    for (let i = 0; i < filteredItems.length; i += 3) {
      result.push(filteredItems.slice(i, i + 3))
    }
    return result
  }, [filteredItems, viewMode])

  const parentRef = useRef<HTMLDivElement>(null)

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => (viewMode === "grid" ? 200 : 48),
    overscan: 3,
  })

  const handleSpaceFilter = useCallback((spaceId: string) => {
    setActiveSpace(spaceId)
  }, [])

  // Unique spaces that have items
  const spaceFilters = useMemo(() => {
    const ids = new Set(items.map((i) => i.spaceId))
    return spaces.filter((s) => ids.has(s.id))
  }, [items, spaces])

  return (
    <div className="flex flex-1 flex-col min-w-0">
      {/* Filter bar */}
      <div className="mb-3 flex items-center gap-2">
        <button
          onClick={() => setActiveSpace(null)}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            !activeSpace ? "bg-accent text-white" : "bg-surface text-text-muted hover:text-text"
          }`}
        >
          All
        </button>
        {spaceFilters.map((space) => (
          <button
            key={space.id}
            onClick={() => setActiveSpace(activeSpace === space.id ? null : space.id)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeSpace === space.id ? "bg-accent text-white" : "bg-surface text-text-muted hover:text-text"
            }`}
          >
            {space.name}
          </button>
        ))}
        <div className="flex-1" />
        {/* Grid/List toggle */}
        <div className="flex gap-0.5 rounded-md bg-surface p-0.5">
          <button
            onClick={() => setViewMode("grid")}
            className={`flex h-6 w-6 items-center justify-center rounded ${viewMode === "grid" ? "bg-elevated" : "opacity-40"}`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={`flex h-6 w-6 items-center justify-center rounded ${viewMode === "list" ? "bg-elevated" : "opacity-40"}`}
          >
            <List className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Virtual scroll container */}
      {filteredItems.length === 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="text-center">
            <p className="text-sm font-medium text-text-muted">
              {activeSpace
                ? `No items in ${spaceFilters.find((s) => s.id === activeSpace)?.name ?? "this space"}`
                : "Save your first item"}
            </p>
            <p className="mt-1 text-xs text-text-muted/60">
              Use the popup (click the extension icon) to save links, tasks, and notes
            </p>
          </div>
        </div>
      ) : (
        <div ref={parentRef} className="flex-1 overflow-auto">
          <div
            style={{
              height: `${virtualizer.getTotalSize()}px`,
              width: "100%",
              position: "relative",
            }}
          >
            {virtualizer.getVirtualItems().map((virtualRow) => (
              <div
                key={virtualRow.key}
                ref={virtualizer.measureElement}
                data-index={virtualRow.index}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                className="pb-3"
              >
                {viewMode === "grid" ? (
                  <VirtualGridRow
                    items={rows[virtualRow.index]}
                    spaces={spaces}
                    onToggleComplete={toggleComplete}
                    onOpen={onOpen}
                    onDeleteItem={deleteItem}
                    onUpdateItem={updateItem}
                    onSpaceFilter={handleSpaceFilter}
                  />
                ) : (
                  <ListRow
                    item={rows[virtualRow.index][0]}
                    spaces={spaces}
                    onToggleComplete={toggleComplete}
                    onOpen={onOpen}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const ListRow = ({
  item,
  spaces,
  onToggleComplete,
  onOpen,
}: {
  item: Item
  spaces: Space[]
  onToggleComplete: (id: string) => Promise<void>
  onOpen: (url: string) => void
}) => {
  const space = spaces.find((s: { id: string }) => s.id === item.spaceId)
  const hostname = useMemo(() => {
    if (!item.url) return null
    try { return new URL(item.url).hostname.replace(/^www\./, "") } catch { return item.url }
  }, [item.url])

  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-bg px-3 py-2 hover:border-accent/30 transition-colors">
      {item.type === "task" ? (
        <button
          onClick={() => onToggleComplete(item.id)}
          className={`flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border-2 ${
            item.completed ? "border-accent bg-accent" : "border-accent"
          }`}
        />
      ) : (
        <img
          src={item.favicon ?? `https://www.google.com/s2/favicons?domain=${hostname}&sz=32`}
          alt=""
          className="h-4 w-4 flex-shrink-0 rounded"
        />
      )}
      <button
        onClick={() => item.url ? onOpen(item.url) : undefined}
        className={`flex-1 truncate text-left text-xs font-medium ${item.completed ? "text-text-muted line-through" : "text-text"}`}
      >
        {item.title}
      </button>
      {space && (
        <span
          className="rounded px-1.5 py-0.5 text-[9px] font-medium"
          style={{ backgroundColor: `${space.color}20`, color: space.color }}
        >
          {space.name}
        </span>
      )}
      <span className="text-[10px] text-text-muted/40">
        {formatRelativeTime(item.createdAt)}
      </span>
    </div>
  )
}
```

- [ ] **Step 4: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/extension/components/virtual-grid-row.tsx apps/extension/components/items-grid.tsx
git commit -m "feat: add ItemsGrid + VirtualGridRow — virtual-scrolled grid/list with space filter"
```

---

## Task 10b: Wrap Existing Views in React.memo

**Files:**
- Modify: `apps/extension/components/today-view.tsx`
- Modify: `apps/extension/components/upcoming-view.tsx`
- Modify: `apps/extension/components/library-view.tsx`

- [ ] **Step 1: Wrap each view component**

In each view file, wrap the export with `React.memo`. Rename the inner function (e.g., `const TodayViewInner = (...)`) and export the memoized version:

`today-view.tsx`:
```typescript
import { memo } from "react"
// ... existing component code, renamed to TodayViewInner
export const TodayView = memo(TodayViewInner)
```

Apply the same pattern to `upcoming-view.tsx` (`UpcomingViewInner`) and `library-view.tsx` (`LibraryViewInner`).

- [ ] **Step 2: Run typecheck and test**

Run: `cd launchpad && pnpm typecheck && pnpm test`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add apps/extension/components/today-view.tsx apps/extension/components/upcoming-view.tsx apps/extension/components/library-view.tsx
git commit -m "perf: wrap TodayView, UpcomingView, LibraryView in React.memo"
```

---

## Task 11: HomeView Orchestrator

**Files:**
- Create: `apps/extension/components/home-view.tsx`

- [ ] **Step 1: Create HomeView**

Create `apps/extension/components/home-view.tsx`:

```typescript
import { HomeTopBar } from "./home-top-bar"
import { ShortcutsRow } from "./shortcuts-row"
import { ItemsGrid } from "./items-grid"
import { TodayRail } from "./today-rail"
import { ScreenshotContext } from "../lib/screenshot-context"
import { useStore } from "zustand"

interface HomeViewProps {
  store: ReturnType<typeof import("@launchpad/shared").createLaunchpadStore>
  onOpen: (url: string) => void
  onSignIn: () => void
  onSignOut: () => void
}

export const HomeView = ({ store, onOpen, onSignIn, onSignOut }: HomeViewProps) => {
  const getScreenshot = useStore(store, (s) => s.getScreenshot)

  return (
    <ScreenshotContext.Provider value={getScreenshot}>
      <div className="flex h-full flex-col">
        <HomeTopBar store={store} onSignIn={onSignIn} onSignOut={onSignOut} />

        <div className="flex flex-1 overflow-hidden p-6 gap-6">
          <div className="flex flex-1 flex-col min-w-0 gap-4">
            <ShortcutsRow store={store} />
            <ItemsGrid store={store} onOpen={onOpen} />
          </div>
          <TodayRail store={store} onOpen={onOpen} />
        </div>
      </div>
    </ScreenshotContext.Provider>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add apps/extension/components/home-view.tsx
git commit -m "feat: add HomeView — orchestrates shortcuts, grid, and today rail"
```

---

## Task 12: Integrate HomeView into Layout + Refactor main.tsx

**Files:**
- Modify: `apps/extension/components/newtab-layout.tsx`
- Modify: `apps/extension/entrypoints/newtab/main.tsx`

- [ ] **Step 1: Add Home view routing to NewtabLayout**

In `apps/extension/components/newtab-layout.tsx`, add the import:

```typescript
import { HomeView } from "./home-view"
```

In the view routing section (around line 86-137), add the Home view case before the existing views:

```typescript
        {activeView === "home" && (
          <HomeView
            store={store}
            onOpen={onOpen}
            onSignIn={onSignIn}
            onSignOut={onSignOut}
          />
        )}
```

The `NewtabLayout` component already has `onOpen`, `onSignIn`, `onSignOut` as props. Only `store` is new — add it to the `NewtabLayoutProps` interface:

```typescript
  store: ReturnType<typeof import("@launchpad/shared").createLaunchpadStore>
```

The existing `onOpen`, `onSignIn`, `onSignOut` props are already passed through from `main.tsx` — do NOT add them again.

- [ ] **Step 2: Pass store to NewtabLayout in main.tsx**

In `apps/extension/entrypoints/newtab/main.tsx`, add `store` to the `NewtabLayout` props:

```typescript
        <NewtabLayout
          store={store}
          onOpen={handleOpen}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          // ... existing props unchanged for now
          items={items}
          spaces={spaces}
          // ... etc
        />
```

Note: Existing views (Today, Upcoming, Library, Settings) still receive their props through `NewtabLayout`. The HomeView subscribes directly to the store. This is intentional — migrating other views to direct store access is a future cleanup, not part of this plan.

- [ ] **Step 3: Test manually**

Run: `cd launchpad && pnpm dev`
Open the new tab. Verify:
- Home view is the default (sidebar Home icon is active)
- Top bar shows greeting
- Shortcuts row shows "Show recently visited" or pinned shortcuts
- Items grid shows saved items (or empty state)
- Today rail shows today's items (or empty state)
- Sidebar navigation still works: clicking Today/Upcoming/Library/Settings switches views

- [ ] **Step 4: Commit**

```bash
git add apps/extension/components/newtab-layout.tsx apps/extension/entrypoints/newtab/main.tsx
git commit -m "feat: integrate HomeView into layout — default view with full dashboard"
```

---

## Task 13: ItemCard Performance Fixes

**Files:**
- Modify: `packages/ui/src/components/item-card.tsx`

- [ ] **Step 1: Memoize hostname extraction**

In `packages/ui/src/components/item-card.tsx`, add `useMemo` import and replace the hostname IIFE (around line 145):

Add at the top of the component function:

```typescript
  const hostname = useMemo(() => {
    if (!item.url) return null
    try { return new URL(item.url).hostname.replace(/^www\./, "") } catch { return item.url }
  }, [item.url])
```

Then replace the IIFE in the JSX with `{hostname}`.

- [ ] **Step 2: Fix screenshot layout shift**

In the screenshot image section (around line 150-164), add `aspect-ratio` to the container:

```typescript
{screenshotUrl && (
  <div className="aspect-[16/10] w-full overflow-hidden rounded">
    <img
      src={screenshotUrl}
      alt=""
      className="h-full w-full object-cover"
      loading="lazy"
    />
  </div>
)}
```

Replace the existing `h-auto w-full max-h-32` with the fixed aspect ratio container.

- [ ] **Step 3: Run typecheck and test**

Run: `cd launchpad && pnpm typecheck && pnpm test`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add packages/ui/src/components/item-card.tsx
git commit -m "perf: memoize hostname + fix screenshot layout shift in ItemCard"
```

---

## Task 14: Store onChanged Debounce

**Files:**
- Modify: `packages/shared/src/store.ts`

- [ ] **Step 1: Add debounced hydration on onChanged**

In `packages/shared/src/store.ts`, replace line 428:

```typescript
  // Wire up initial listener (debounced to prevent mid-DnD overwrites)
  let hydrateTimer: ReturnType<typeof setTimeout> | null = null
  unsubscribeOnChanged = initialAdapter.onChanged(() => {
    if (locked.current) return
    if (hydrateTimer) clearTimeout(hydrateTimer)
    hydrateTimer = setTimeout(() => store.getState().hydrate(), 150)
  })
```

This debounces at 150ms and skips hydration entirely when `locked` is true (during DnD).

- [ ] **Step 2: Run tests**

Run: `cd launchpad && pnpm test`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add packages/shared/src/store.ts
git commit -m "perf: debounce onChanged hydrations + skip during DnD lock"
```

---

## Task 15: Responsive Grid Columns

**Files:**
- Modify: `apps/extension/components/items-grid.tsx`

- [ ] **Step 1: Add responsive column count**

In `apps/extension/components/items-grid.tsx`, the grid currently always uses 3 columns. Add responsive behavior:

Add a hook at the top of the `ItemsGrid` component:

```typescript
  const [columns, setColumns] = useState(3)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const observer = new ResizeObserver((entries) => {
      const width = entries[0].contentRect.width
      // Today rail is 280px + 24px gap, so main area is narrower
      setColumns(width < 500 ? 2 : 3)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
```

Update the rows grouping to use `columns`:

```typescript
  const rows = useMemo(() => {
    if (viewMode === "list") return filteredItems.map((item) => [item])
    const result: Item[][] = []
    for (let i = 0; i < filteredItems.length; i += columns) {
      result.push(filteredItems.slice(i, i + columns))
    }
    return result
  }, [filteredItems, viewMode, columns])
```

Update `VirtualGridRow` to handle variable column count (update the empty slot fill):

```typescript
      {Array.from({ length: columns - items.length }).map((_, i) => (
        <div key={`empty-${i}`} className="flex-1 min-w-0" />
      ))}
```

Wrap the grid area with `ref={containerRef}`.

- [ ] **Step 2: Test at different viewport widths**

Run: `cd launchpad && pnpm dev`
Resize browser. Verify:
- Full width (1400px+): 3 columns + 280px rail
- Narrower (1024-1200px): 2 columns + 280px rail
- Today rail stays at 280px always

- [ ] **Step 3: Commit**

```bash
git add apps/extension/components/items-grid.tsx apps/extension/components/virtual-grid-row.tsx
git commit -m "feat: responsive grid columns based on container width"
```

---

## Task 16: Final Integration Test

- [ ] **Step 1: Run full test suite**

Run: `cd launchpad && pnpm test`
Expected: All tests PASS

- [ ] **Step 2: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: No errors

- [ ] **Step 3: Run lint**

Run: `cd launchpad && pnpm lint`
Expected: PASS (or only pre-existing warnings)

- [ ] **Step 4: Manual smoke test**

Run: `cd launchpad && pnpm dev`

Test checklist:
- [ ] Home view loads as default
- [ ] Greeting shows correct time-of-day
- [ ] Shortcuts row: "Show recently visited" button works (if history permission not yet granted)
- [ ] Shortcuts row: "Pin" button adds a custom URL
- [ ] Pinned shortcuts persist across page reloads
- [ ] Items grid shows saved items sorted by creation date
- [ ] Space filter tabs work (All, plus user spaces)
- [ ] Grid/list toggle works and persists preference
- [ ] Today rail shows today's scheduled items
- [ ] Today rail checkboxes toggle completion
- [ ] Today rail "See all" navigates to Today view
- [ ] Sidebar: all views still work (Today, Upcoming, Library, Settings)
- [ ] Sign-in CTA does NOT appear for new users (engagement threshold)
- [ ] Auth: if previously signed in, session restores without CTA flash
- [ ] Items added via popup appear in the grid on next new tab
- [ ] Screenshots display with correct aspect ratio (no layout shift)

- [ ] **Step 5: Build production**

Run: `cd launchpad && pnpm build`
Expected: Build succeeds with no errors

- [ ] **Step 6: Commit any final fixes**

```bash
git add -A
git commit -m "chore: final integration fixes for Home view"
```
