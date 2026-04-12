# Task Lifecycle Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add clear-all-completed, progress counter, auto-purge consolidation, and completion animation to improve the daily task lifecycle.

**Architecture:** Five changes: (1) new `clearCompleted` store action, (2) progress counter in greeting subtitle, (3) "Clear all" button in CompletedSection, (4) consolidate duplicate auto-purge into newtab init + reduce retention to 7 days, (5) CSS-only completion animation using a `leavingIds` set to delay item removal.

**Tech Stack:** TypeScript, React 18, Zustand, Vitest, Tailwind CSS 4, WXT

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `packages/shared/src/store.ts` | Modify | Add `clearCompleted()` action |
| `packages/shared/src/constants.ts` | Modify | Change `ARCHIVE_AFTER_DAYS` from 30 to 7 |
| `packages/shared/src/utils.ts` | Modify | Add `countTodayProgress()` helper |
| `packages/shared/tests/store.test.ts` | Modify | Add tests for `clearCompleted` |
| `packages/shared/tests/utils.test.ts` | Modify | Add test for `countTodayProgress` |
| `apps/extension/components/greeting.tsx` | Modify | Show "3/5 done" progress counter |
| `apps/extension/components/completed-section.tsx` | Modify | Add "Clear all" button |
| `apps/extension/components/today-view.tsx` | Modify | Wire up `clearCompleted`, add completion animation |
| `apps/extension/entrypoints/newtab/main.tsx` | Modify | Call `archiveOldItems()` on init |
| `apps/extension/entrypoints/background.ts` | Modify | Remove duplicate cleanup code |

---

### Task 1: Add `clearCompleted` store action

**Files:**
- Test: `packages/shared/tests/store.test.ts`
- Modify: `packages/shared/src/store.ts:42-57` (state interface)
- Modify: `packages/shared/src/store.ts:297-318` (near archiveOldItems)

- [ ] **Step 1: Write the failing test**

Add to `packages/shared/tests/store.test.ts` at the end of the describe block:

```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run tests/store.test.ts`
Expected: FAIL — `clearCompleted` is not a function

- [ ] **Step 3: Add `clearCompleted` to the store interface**

In `packages/shared/src/store.ts`, add to the `LaunchpadState` interface after `archiveOldItems():`:

```typescript
clearCompleted(): Promise<void>
```

- [ ] **Step 4: Implement `clearCompleted`**

In `packages/shared/src/store.ts`, add after the `archiveOldItems` implementation (after line 318):

```typescript
async clearCompleted() {
  if (locked.current) return
  const previousItems = get().items
  const completed = previousItems.filter((item) => item.completed)
  if (completed.length === 0) return

  const remaining = previousItems.filter((item) => !item.completed)
  set({ items: remaining })
  await trackWrite(async () => {
    try {
      for (const item of completed) {
        await adapterRef.current.deleteItem(item.id)
      }
    } catch {
      set({ items: previousItems })
    }
  })
},
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd packages/shared && npx vitest run tests/store.test.ts`
Expected: All 13 tests PASS

- [ ] **Step 6: Commit**

```bash
git add packages/shared/src/store.ts packages/shared/tests/store.test.ts
git commit -m "feat: add clearCompleted store action"
```

---

### Task 2: Add `countTodayProgress` utility

**Files:**
- Test: `packages/shared/tests/utils.test.ts`
- Modify: `packages/shared/src/utils.ts`

- [ ] **Step 1: Write the failing test**

Add to `packages/shared/tests/utils.test.ts` inside the `describe("filtering")` block:

```typescript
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
```

Also add `countTodayProgress` to the import at the top of the file:

```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run tests/utils.test.ts`
Expected: FAIL — `countTodayProgress` is not exported

- [ ] **Step 3: Implement `countTodayProgress`**

Add to `packages/shared/src/utils.ts` after `filterTodayItems`:

```typescript
export const countTodayProgress = (
  items: Item[]
): { active: number; completed: number; total: number } => {
  const todayISO = getTodayISO()
  const scheduled = items.filter(
    (item) =>
      item.scheduledDate && (item.scheduledDate === todayISO || item.scheduledDate < todayISO)
  )
  const active = scheduled.filter((i) => !i.completed).length
  const completed = scheduled.filter((i) => i.completed).length
  return { active, completed, total: active + completed }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd packages/shared && npx vitest run tests/utils.test.ts`
Expected: All 14 tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/utils.ts packages/shared/tests/utils.test.ts
git commit -m "feat: add countTodayProgress utility"
```

---

### Task 3: Progress counter in greeting

**Files:**
- Modify: `apps/extension/components/greeting.tsx`

- [ ] **Step 1: Update greeting to show progress**

Replace the entire content of `apps/extension/components/greeting.tsx`:

```typescript
import { getGreeting, countTodayProgress } from "@launchpad/shared"
import type { Item } from "@launchpad/shared"

interface GreetingProps {
  name?: string
  items: Item[]
}

export const Greeting = ({ name, items }: GreetingProps) => {
  const { active, completed, total } = countTodayProgress(items)

  const subtitle =
    total === 0
      ? "Nothing planned for today"
      : completed === total
        ? `All ${total} item${total !== 1 ? "s" : ""} done today`
        : `${completed}/${total} done today`

  return (
    <div className="mb-8">
      <h1 className="font-display text-3xl font-bold tracking-tight text-text">{getGreeting(name)}</h1>
      <p className="mt-2 text-sm text-text-muted">{subtitle}</p>
    </div>
  )
}
```

- [ ] **Step 2: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass

- [ ] **Step 3: Commit**

```bash
git add apps/extension/components/greeting.tsx
git commit -m "feat: show progress counter in greeting"
```

---

### Task 4: "Clear all" button in CompletedSection

**Files:**
- Modify: `apps/extension/components/completed-section.tsx`
- Modify: `apps/extension/components/today-view.tsx`
- Modify: `apps/extension/entrypoints/newtab/main.tsx`

- [ ] **Step 1: Add `onClearCompleted` prop to CompletedSection**

Replace the entire content of `apps/extension/components/completed-section.tsx`:

```typescript
import { useState } from "react"
import type { Item, Space } from "@launchpad/shared"
import { ItemCard } from "@launchpad/ui"
import { ChevronRight, ChevronDown, CheckCircle2, Trash2 } from "lucide-react"

interface CompletedSectionProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onClearCompleted: () => void
}

export const CompletedSection = ({ items, spaces, onToggleComplete, onOpen, onClearCompleted }: CompletedSectionProps) => {
  const [expanded, setExpanded] = useState(false)
  const completedItems = items.filter((i) => i.completed)

  if (completedItems.length === 0) return null

  return (
    <div className="mt-8 border-t border-border pt-6">
      <div className="flex items-center justify-between">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 text-sm font-medium text-text-muted transition-colors duration-150 hover:text-text-secondary"
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <CheckCircle2 size={14} className="text-success" />
          <span>Completed ({completedItems.length})</span>
        </button>
        {expanded && (
          <button
            onClick={onClearCompleted}
            className="flex items-center gap-1.5 text-xs text-text-muted transition-colors duration-150 hover:text-danger"
          >
            <Trash2 size={12} />
            Clear all
          </button>
        )}
      </div>
      {expanded && (
        <div className="mt-4 space-y-2">
          {completedItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              space={spaces.find((s) => s.id === item.spaceId)}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
            />
          ))}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Wire `clearCompleted` through today-view.tsx**

In `apps/extension/components/today-view.tsx`, add `onClearCompleted` to props and pass it through:

Add to the `TodayViewProps` interface:
```typescript
onClearCompleted: () => void
```

Update the destructured props:
```typescript
export const TodayView = ({ items, spaces, userName, onToggleComplete, onOpen, onReorder, onClearCompleted }: TodayViewProps) => {
```

Pass to CompletedSection:
```typescript
<CompletedSection items={items} spaces={spaces} onToggleComplete={onToggleComplete} onOpen={onOpen} onClearCompleted={onClearCompleted} />
```

- [ ] **Step 3: Wire `clearCompleted` from newtab main.tsx**

In `apps/extension/entrypoints/newtab/main.tsx`, add after `const reorderItems = useStore(store, (s) => s.reorderItems)`:

```typescript
const clearCompleted = useStore(store, (s) => s.clearCompleted)
```

Then find where `<NewtabLayout>` is rendered. The `onClearCompleted` prop needs to be passed through `NewtabLayout` down to `TodayView`. Check what props `NewtabLayout` accepts and add `onClearCompleted` at each level.

- [ ] **Step 4: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass. If `NewtabLayout` doesn't accept `onClearCompleted` yet, add it to its props interface and pass it to `TodayView`.

- [ ] **Step 5: Commit**

```bash
git add apps/extension/components/completed-section.tsx apps/extension/components/today-view.tsx apps/extension/entrypoints/newtab/main.tsx
git commit -m "feat: add clear-all-completed button"
```

Note: You may also need to modify `apps/extension/components/newtab-layout.tsx` to thread the prop through. Check the component and add the prop if needed.

---

### Task 5: Consolidate auto-purge and reduce retention to 7 days

**Files:**
- Modify: `packages/shared/src/constants.ts:4`
- Modify: `apps/extension/entrypoints/background.ts:23-32`
- Modify: `apps/extension/entrypoints/newtab/main.tsx:31-38`
- Modify: `packages/shared/tests/store.test.ts:145-158`

- [ ] **Step 1: Update the existing archive test to use 7 days**

In `packages/shared/tests/store.test.ts`, change the existing archive test (around line 145):

```typescript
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
```

- [ ] **Step 2: Change ARCHIVE_AFTER_DAYS to 7**

In `packages/shared/src/constants.ts`, change line 4:

```typescript
export const ARCHIVE_AFTER_DAYS = 7
```

- [ ] **Step 3: Run store tests to verify archive test still passes**

Run: `cd packages/shared && npx vitest run tests/store.test.ts`
Expected: All tests PASS (the archive test now uses 8-day-old items against 7-day retention)

- [ ] **Step 4: Remove duplicate cleanup from background.ts**

Replace `apps/extension/entrypoints/background.ts` entirely:

```typescript
import { INBOX_SPACE, DEFAULT_USER } from "@launchpad/shared"
import { chromeAdapter } from "../lib/auth"

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === "install") {
      const existingSpaces = await chromeAdapter.getSpaces()

      if (existingSpaces.length === 0) {
        const inbox = {
          id: crypto.randomUUID(),
          ...INBOX_SPACE,
          createdAt: Date.now(),
        }
        await chromeAdapter.setSpaces([inbox])
        await chromeAdapter.setUser({ ...DEFAULT_USER })
      }
    }
  })
})
```

- [ ] **Step 5: Add `archiveOldItems` call to newtab init**

In `apps/extension/entrypoints/newtab/main.tsx`, update the `init` function:

```typescript
useEffect(() => {
  const init = async () => {
    await store.getState().hydrate()
    await store.getState().archiveOldItems()
    await restoreSession(store)
    await store.getState().refreshStorageUsage()
    setReady(true)
  }
  init()
}, [])
```

- [ ] **Step 6: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass

- [ ] **Step 7: Commit**

```bash
git add packages/shared/src/constants.ts apps/extension/entrypoints/background.ts apps/extension/entrypoints/newtab/main.tsx packages/shared/tests/store.test.ts
git commit -m "fix: consolidate auto-purge, reduce retention to 7 days"
```

---

### Task 6: CSS completion animation

**Files:**
- Modify: `apps/extension/components/today-view.tsx`

This task adds a CSS-only slide-out animation when items are completed. The approach: track "leaving" item IDs in local state, apply a CSS transition class, then call the real `onToggleComplete` after the animation finishes.

- [ ] **Step 1: Add animated completion to TodayView**

In `apps/extension/components/today-view.tsx`, replace the entire file:

```typescript
import { useState, useCallback } from "react"
import type { Item, Space } from "@launchpad/shared"
import { filterTodayItems } from "@launchpad/shared"
import { EmptyState } from "@launchpad/ui"
import { Sun } from "lucide-react"
import { Greeting } from "./greeting"
import { CompletedSection } from "./completed-section"
import { SortableItemList } from "./sortable-item-list"

interface TodayViewProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
  onClearCompleted: () => void
}

export const TodayView = ({ items, spaces, userName, onToggleComplete, onOpen, onReorder, onClearCompleted }: TodayViewProps) => {
  const todayItems = filterTodayItems(items)
  const todayActiveItems = todayItems.sort((a, b) => a.sortOrder - b.sortOrder)
  const [leavingIds, setLeavingIds] = useState<Set<string>>(new Set())

  const handleToggleComplete = useCallback(
    (id: string) => {
      const item = items.find((i) => i.id === id)
      if (!item) return

      if (!item.completed) {
        // Completing: animate out, then toggle
        setLeavingIds((prev) => new Set(prev).add(id))
        setTimeout(() => {
          setLeavingIds((prev) => {
            const next = new Set(prev)
            next.delete(id)
            return next
          })
          onToggleComplete(id)
        }, 300)
      } else {
        // Uncompleting: toggle immediately
        onToggleComplete(id)
      }
    },
    [items, onToggleComplete]
  )

  return (
    <div className="flex flex-1 flex-col">
      <Greeting name={userName} items={items} />

      {todayActiveItems.length === 0 ? (
        <EmptyState
          icon={<Sun size={48} />}
          title="Nothing planned for today"
          description="Use Cmd+Shift+S to save items for today"
        />
      ) : (
        <SortableItemList
          items={todayActiveItems}
          leavingIds={leavingIds}
          onToggleComplete={handleToggleComplete}
          onOpen={onOpen}
          onReorder={onReorder}
        />
      )}

      <CompletedSection items={items} spaces={spaces} onToggleComplete={handleToggleComplete} onOpen={onOpen} onClearCompleted={onClearCompleted} />
    </div>
  )
}
```

- [ ] **Step 2: Update SortableItemList to accept `leavingIds`**

In `apps/extension/components/sortable-item-list.tsx`, add the `leavingIds` prop:

Add to `SortableItemProps` interface:
```typescript
isLeaving?: boolean
```

In the `SortableItem` component, add the class:
```typescript
<div
  ref={setNodeRef}
  style={style}
  {...attributes}
  className={`transition-all duration-300 ${isLeaving ? "translate-x-full opacity-0" : ""}`}
>
```

Add to `SortableItemListProps`:
```typescript
leavingIds?: Set<string>
```

Pass `isLeaving` to each `SortableItem`:
```typescript
<SortableItem
  key={item.id}
  item={item}
  space={space}
  onToggleComplete={onToggleComplete}
  onOpen={onOpen}
  isLeaving={leavingIds?.has(item.id)}
/>
```

- [ ] **Step 3: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass

- [ ] **Step 4: Commit**

```bash
git add apps/extension/components/today-view.tsx apps/extension/components/sortable-item-list.tsx
git commit -m "feat: add CSS completion slide-out animation"
```

---

### Task 7: Thread `onClearCompleted` through NewtabLayout

**Files:**
- Modify: `apps/extension/components/newtab-layout.tsx:11-32` (props interface)
- Modify: `apps/extension/components/newtab-layout.tsx:42-63` (destructured props)
- Modify: `apps/extension/components/newtab-layout.tsx:80-89` (TodayView render)
- Modify: `apps/extension/entrypoints/newtab/main.tsx`

- [ ] **Step 1: Add `onClearCompleted` to NewtabLayoutProps**

In `apps/extension/components/newtab-layout.tsx`, add to the `NewtabLayoutProps` interface after `onReorder`:

```typescript
onClearCompleted: () => void
```

- [ ] **Step 2: Destructure `onClearCompleted` in the component**

In the same file, add `onClearCompleted` to the destructured props (around line 42-63):

```typescript
export const NewtabLayout = ({
  items,
  spaces,
  userName,
  activeView,
  onViewChange,
  onToggleComplete,
  onOpen,
  onReorder,
  onClearCompleted,
  onAddSpace,
  ...
```

- [ ] **Step 3: Pass to TodayView**

In the same file, update the TodayView render (around line 80-89):

```typescript
{activeView === "today" && (
  <TodayView
    items={items}
    spaces={spaces}
    userName={userName}
    onToggleComplete={onToggleComplete}
    onOpen={onOpen}
    onReorder={onReorder}
    onClearCompleted={onClearCompleted}
  />
)}
```

- [ ] **Step 4: Wire from main.tsx**

In `apps/extension/entrypoints/newtab/main.tsx`, add after `const reorderItems`:

```typescript
const clearCompleted = useStore(store, (s) => s.clearCompleted)
```

Then add to the `<NewtabLayout>` JSX:

```typescript
onClearCompleted={clearCompleted}
```

- [ ] **Step 5: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass

- [ ] **Step 6: Run all shared tests**

Run: `cd packages/shared && npx vitest run --passWithNoTests`
Expected: All tests PASS

- [ ] **Step 7: Commit**

```bash
git add apps/extension/components/newtab-layout.tsx apps/extension/entrypoints/newtab/main.tsx
git commit -m "feat: wire clearCompleted through layout"
```
