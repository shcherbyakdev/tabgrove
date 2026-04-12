# Unified Item Management Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bring delete, inline edit, completion gating, reorder, and clear-all-completed to all views via a unified ItemCard and consistent prop threading.

**Architecture:** (1) Scope `clearCompleted` by spaceId in the store, (2) enhance ItemCard with completion gating, delete button, and inline edit, (3) forward new props through SortableItemList and CompletedSection, (4) wire new store actions through NewtabLayout to all views, (5) upgrade Library space detail to use SortableItemList + CompletedSection + animation.

**Tech Stack:** TypeScript, React 18, Zustand, Vitest, Tailwind CSS 4, @dnd-kit, Lucide React

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `packages/shared/src/store.ts` | Modify | Scope `clearCompleted(spaceId?)` |
| `packages/shared/tests/store.test.ts` | Modify | Test scoped clearCompleted |
| `packages/ui/src/components/item-card.tsx` | Modify | Completion gating, delete button, inline edit |
| `apps/extension/components/sortable-item-list.tsx` | Modify | Forward onDelete, onUpdateItem props |
| `apps/extension/components/completed-section.tsx` | Modify | Accept spaceId for scoped clear, forward new props |
| `apps/extension/components/newtab-layout.tsx` | Modify | Add onDeleteItem, onUpdateItem to props |
| `apps/extension/entrypoints/newtab/main.tsx` | Modify | Extract deleteItem, updateItem from store |
| `apps/extension/components/library-view.tsx` | Modify | Full upgrade: SortableItemList, CompletedSection, animation |
| `apps/extension/components/today-view.tsx` | Modify | Pass onDelete, onUpdateItem |
| `apps/extension/components/upcoming-view.tsx` | Modify | Pass onDelete, onUpdateItem |

---

### Task 1: Scope clearCompleted by spaceId

**Files:**
- Modify: `packages/shared/src/store.ts:54,320-335`
- Test: `packages/shared/tests/store.test.ts`

- [ ] **Step 1: Write the failing test**

Add to `packages/shared/tests/store.test.ts` at end of describe block:

```typescript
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/shared && npx vitest run tests/store.test.ts`
Expected: FAIL — `clearCompleted` does not accept arguments

- [ ] **Step 3: Update interface and implementation**

In `packages/shared/src/store.ts`, change the interface (line 54):

```typescript
clearCompleted(spaceId?: string): Promise<void>
```

Change the implementation (lines 320-335):

```typescript
async clearCompleted(spaceId?: string) {
  if (locked.current) return
  const previousItems = get().items
  const completed = previousItems.filter(
    (item) => item.completed && (spaceId ? item.spaceId === spaceId : true)
  )
  if (completed.length === 0) return

  const remaining = previousItems.filter(
    (item) => !(item.completed && (spaceId ? item.spaceId === spaceId : true))
  )
  set({ items: remaining })
  await trackWrite(async () => {
    try {
      await adapterRef.current.setItems(remaining)
    } catch {
      set({ items: previousItems })
    }
  })
},
```

- [ ] **Step 4: Run tests**

Run: `cd packages/shared && npx vitest run tests/store.test.ts`
Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/shared/src/store.ts packages/shared/tests/store.test.ts
git commit -m "feat: scope clearCompleted by spaceId"
```

---

### Task 2: ItemCard — completion gating

**Files:**
- Modify: `packages/ui/src/components/item-card.tsx:63-75`

The checkbox should only render when the item has a `scheduledDate` OR is already `completed`. Items without a date are reference/bookmarks — no checkbox.

- [ ] **Step 1: Gate the checkbox**

In `packages/ui/src/components/item-card.tsx`, replace the checkbox button block (lines 63-75):

```typescript
      {(item.scheduledDate || item.completed) && (
        <button
          onClick={() => onToggleComplete(item.id)}
          className="mt-0.5 shrink-0 transition-all duration-150"
          aria-label={item.completed ? "Mark incomplete" : "Mark complete"}
        >
          {item.completed ? (
            <div className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-success">
              <Check size={11} strokeWidth={3} className="text-bg" />
            </div>
          ) : (
            <Circle size={18} strokeWidth={1.5} className="text-text-muted hover:text-accent" />
          )}
        </button>
      )}
```

- [ ] **Step 2: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass

- [ ] **Step 3: Commit**

```bash
git add packages/ui/src/components/item-card.tsx
git commit -m "feat: gate checkbox on scheduledDate or completed state"
```

---

### Task 3: ItemCard — delete button

**Files:**
- Modify: `packages/ui/src/components/item-card.tsx`

Add an optional `onDelete` prop. When provided, show a Trash2 icon on hover at the right side of the metadata row.

- [ ] **Step 1: Add Trash2 import and onDelete prop**

In `packages/ui/src/components/item-card.tsx`, update the import:

```typescript
import { Check, Circle, ExternalLink, GripVertical, Trash2 } from "lucide-react"
```

Add to `ItemCardProps` interface after `onUpdateDate`:

```typescript
onDelete?: (id: string) => void
```

Add `onDelete` to the destructured props.

- [ ] **Step 2: Add delete button in the metadata row**

In the metadata `<div>` (the one with `className="mt-1.5 flex items-center gap-2"`), add a delete button as the last child, after the date section closing `)}`:

```typescript
          {onDelete && (
            <button
              onClick={() => {
                if (window.confirm("Delete this item?")) {
                  onDelete(item.id)
                }
              }}
              className="ml-auto text-text-muted opacity-0 transition-all duration-150 hover:text-danger group-hover:opacity-100"
              aria-label="Delete item"
            >
              <Trash2 size={14} />
            </button>
          )}
```

- [ ] **Step 3: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass

- [ ] **Step 4: Commit**

```bash
git add packages/ui/src/components/item-card.tsx
git commit -m "feat: add delete button to ItemCard"
```

---

### Task 4: ItemCard — inline title and intent editing

**Files:**
- Modify: `packages/ui/src/components/item-card.tsx`

Add optional `onUpdateItem` prop. When provided, clicking the title or intent text turns it into an input. Enter/blur saves, Escape cancels.

- [ ] **Step 1: Add onUpdateItem prop and editing state**

Add to `ItemCardProps` interface:

```typescript
onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent">>) => void
```

Add `onUpdateItem` to destructured props.

Add state variables after the existing `useState` calls:

```typescript
const [editingTitle, setEditingTitle] = useState(false)
const [editTitle, setEditTitle] = useState(item.title)
const [editingIntent, setEditingIntent] = useState(false)
const [editIntent, setEditIntent] = useState(item.intent ?? "")
```

- [ ] **Step 2: Replace title rendering with editable version**

Replace the title `<p>` element (line 78-80):

```typescript
        {editingTitle && onUpdateItem ? (
          <input
            autoFocus
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onBlur={() => {
              if (editTitle.trim() && editTitle.trim() !== item.title) {
                onUpdateItem(item.id, { title: editTitle.trim() })
              } else {
                setEditTitle(item.title)
              }
              setEditingTitle(false)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur()
              } else if (e.key === "Escape") {
                setEditTitle(item.title)
                setEditingTitle(false)
              }
            }}
            className="w-full rounded bg-elevated px-1.5 py-0.5 text-sm font-medium text-text outline-none ring-1 ring-accent"
          />
        ) : (
          <p
            className={`text-sm font-medium ${item.completed ? "line-through text-text-muted" : "text-text"} ${onUpdateItem && !item.completed ? "cursor-text hover:bg-elevated/50 rounded px-0.5 -mx-0.5" : ""}`}
            onClick={() => {
              if (onUpdateItem && !item.completed) {
                setEditTitle(item.title)
                setEditingTitle(true)
              }
            }}
          >
            {item.title}
          </p>
        )}
```

- [ ] **Step 3: Replace intent rendering with editable version**

Replace the intent `<p>` element (lines 93-95):

```typescript
        {item.intent && !editingIntent && (
          <p
            className={`mt-1 text-xs text-text-muted ${onUpdateItem && !item.completed ? "cursor-text hover:bg-elevated/50 rounded px-0.5 -mx-0.5" : ""}`}
            onClick={() => {
              if (onUpdateItem && !item.completed) {
                setEditIntent(item.intent ?? "")
                setEditingIntent(true)
              }
            }}
          >
            {item.intent}
          </p>
        )}
        {editingIntent && onUpdateItem && (
          <input
            autoFocus
            value={editIntent}
            onChange={(e) => setEditIntent(e.target.value)}
            onBlur={() => {
              if (editIntent.trim() !== (item.intent ?? "")) {
                onUpdateItem(item.id, { intent: editIntent.trim() || undefined })
              }
              setEditingIntent(false)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur()
              } else if (e.key === "Escape") {
                setEditIntent(item.intent ?? "")
                setEditingIntent(false)
              }
            }}
            className="mt-1 w-full rounded bg-elevated px-1.5 py-0.5 text-xs text-text-muted outline-none ring-1 ring-accent"
            placeholder="Add a note..."
          />
        )}
```

- [ ] **Step 4: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass

- [ ] **Step 5: Commit**

```bash
git add packages/ui/src/components/item-card.tsx
git commit -m "feat: add inline title and intent editing to ItemCard"
```

---

### Task 5: Forward new props through SortableItemList and CompletedSection

**Files:**
- Modify: `apps/extension/components/sortable-item-list.tsx`
- Modify: `apps/extension/components/completed-section.tsx`

- [ ] **Step 1: Update SortableItemList**

In `apps/extension/components/sortable-item-list.tsx`, add to `SortableItemProps` interface:

```typescript
onDelete?: (id: string) => void
onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent">>) => void
```

Add to the `SortableItem` destructured props and pass to `ItemCard`:

```typescript
<ItemCard
  item={item}
  space={space}
  onToggleComplete={onToggleComplete}
  onOpen={onOpen}
  showDragHandle
  dragListeners={listeners}
  onDelete={onDelete}
  onUpdateItem={onUpdateItem}
/>
```

Add to `SortableItemListProps` interface:

```typescript
onDelete?: (id: string) => void
onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent">>) => void
```

Add to `SortableItemList` destructured props and pass to each `SortableItem`:

```typescript
<SortableItem
  key={item.id}
  item={item}
  space={space}
  onToggleComplete={onToggleComplete}
  onOpen={onOpen}
  isLeaving={leavingIds?.has(item.id)}
  onDelete={onDelete}
  onUpdateItem={onUpdateItem}
/>
```

- [ ] **Step 2: Update CompletedSection**

In `apps/extension/components/completed-section.tsx`, add to `CompletedSectionProps`:

```typescript
spaceId?: string
onDelete?: (id: string) => void
onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent">>) => void
```

Update the completed items filter to scope by spaceId when provided:

```typescript
const completedItems = items.filter(
  (i) => i.completed && (spaceId ? i.spaceId === spaceId : true)
)
```

Update the `onClearCompleted` call to pass spaceId:

```typescript
onClick={() => {
  if (window.confirm(`Clear ${completedItems.length} completed item${completedItems.length !== 1 ? "s" : ""}?`)) {
    onClearCompleted()
  }
}}
```

Pass new props to each `ItemCard`:

```typescript
<ItemCard
  key={item.id}
  item={item}
  space={spaces.find((s) => s.id === item.spaceId)}
  onToggleComplete={onToggleComplete}
  onOpen={onOpen}
  onDelete={onDelete}
  onUpdateItem={onUpdateItem}
/>
```

- [ ] **Step 3: Add Item type import to both files**

Both files need the `Item` type for the `onUpdateItem` signature. Add to imports if not present:

```typescript
import type { Item, Space } from "@launchpad/shared"
```

(Both already import `Item` so this is likely already done.)

- [ ] **Step 4: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass (new props are optional, so existing callers don't need changes yet)

- [ ] **Step 5: Commit**

```bash
git add apps/extension/components/sortable-item-list.tsx apps/extension/components/completed-section.tsx
git commit -m "feat: forward onDelete, onUpdateItem through SortableItemList and CompletedSection"
```

---

### Task 6: Wire deleteItem and updateItem through NewtabLayout

**Files:**
- Modify: `apps/extension/entrypoints/newtab/main.tsx`
- Modify: `apps/extension/components/newtab-layout.tsx`

- [ ] **Step 1: Extract store actions in main.tsx**

In `apps/extension/entrypoints/newtab/main.tsx`, add after the existing `useStore` hooks (around line 29):

```typescript
const deleteItem = useStore(store, (s) => s.deleteItem)
const updateItem = useStore(store, (s) => s.updateItem)
```

Add to `<NewtabLayout>` JSX:

```typescript
onDeleteItem={deleteItem}
onUpdateItem={updateItem}
```

- [ ] **Step 2: Add props to NewtabLayout**

In `apps/extension/components/newtab-layout.tsx`, add to `NewtabLayoutProps` interface:

```typescript
onDeleteItem: (id: string) => void
onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
```

Add to destructured props. Then pass to all three content views:

TodayView:
```typescript
<TodayView
  items={items}
  spaces={spaces}
  userName={userName}
  onToggleComplete={onToggleComplete}
  onOpen={onOpen}
  onReorder={onReorder}
  onClearCompleted={onClearCompleted}
  onDeleteItem={onDeleteItem}
  onUpdateItem={onUpdateItem}
/>
```

LibraryView:
```typescript
<LibraryView
  items={items}
  spaces={spaces}
  onToggleComplete={onToggleComplete}
  onOpen={onOpen}
  onAddSpace={onAddSpace}
  onUpdateSpace={onUpdateSpace}
  onDeleteSpace={onDeleteSpace}
  onReorder={onReorder}
  onClearCompleted={onClearCompleted}
  onDeleteItem={onDeleteItem}
  onUpdateItem={onUpdateItem}
/>
```

UpcomingView:
```typescript
<UpcomingView
  items={items}
  spaces={spaces}
  onToggleComplete={onToggleComplete}
  onOpen={onOpen}
  onDeleteItem={onDeleteItem}
  onUpdateItem={onUpdateItem}
/>
```

- [ ] **Step 3: Update view prop interfaces (just the types, don't wire yet)**

Add to `TodayViewProps` in `today-view.tsx`:
```typescript
onDeleteItem: (id: string) => void
onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
```

Add to `LibraryViewProps` in `library-view.tsx`:
```typescript
onReorder: (orderedIds: string[]) => void
onClearCompleted: (spaceId?: string) => void
onDeleteItem: (id: string) => void
onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
```

Add to `UpcomingViewProps` in `upcoming-view.tsx`:
```typescript
onDeleteItem: (id: string) => void
onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
```

Add the new props to each view's destructured parameters (but don't use them yet — that's the next tasks).

- [ ] **Step 4: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass

- [ ] **Step 5: Commit**

```bash
git add apps/extension/entrypoints/newtab/main.tsx apps/extension/components/newtab-layout.tsx apps/extension/components/today-view.tsx apps/extension/components/library-view.tsx apps/extension/components/upcoming-view.tsx
git commit -m "feat: wire deleteItem and updateItem through NewtabLayout to all views"
```

---

### Task 7: Upgrade Library space detail view

**Files:**
- Modify: `apps/extension/components/library-view.tsx`

This is the largest task. The Library space detail view (when a space is selected) currently uses a plain `div` list for active items and a static completed section. Replace with `SortableItemList` + `CompletedSection` + completion animation.

- [ ] **Step 1: Add imports**

In `apps/extension/components/library-view.tsx`, add imports:

```typescript
import { useState, useCallback, useRef, useEffect } from "react"
import { SortableItemList } from "./sortable-item-list"
import { CompletedSection } from "./completed-section"
```

(Replace the existing `import { useState } from "react"` with the expanded version.)

- [ ] **Step 2: Add animation state to the space detail section**

Inside the `if (selectedSpace)` block, before the `return`, add the animation state (same pattern as TodayView):

```typescript
const [leavingIds, setLeavingIds] = useState<Set<string>>(new Set())
const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

useEffect(() => {
  return () => { timersRef.current.forEach(clearTimeout) }
}, [])

const handleToggleComplete = useCallback(
  (id: string) => {
    const existing = timersRef.current.get(id)
    if (existing) {
      clearTimeout(existing)
      timersRef.current.delete(id)
      setLeavingIds((prev) => {
        const next = new Set(prev)
        next.delete(id)
        return next
      })
      return
    }

    const item = items.find((i) => i.id === id)
    if (!item) return

    if (!item.completed) {
      setLeavingIds((prev) => new Set(prev).add(id))
      const timer = setTimeout(() => {
        timersRef.current.delete(id)
        setLeavingIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        onToggleComplete(id)
      }, 300)
      timersRef.current.set(id, timer)
    } else {
      onToggleComplete(id)
    }
  },
  [items, onToggleComplete]
)
```

- [ ] **Step 3: Replace the active items rendering**

Replace the active items `<div className="space-y-2">` block with `SortableItemList`:

```typescript
<SortableItemList
  items={spaceItems}
  space={selectedSpace}
  leavingIds={leavingIds}
  onToggleComplete={handleToggleComplete}
  onOpen={onOpen}
  onReorder={onReorder}
  onDelete={onDeleteItem}
  onUpdateItem={onUpdateItem}
/>
```

- [ ] **Step 4: Replace the completed items section**

Replace the inline completed items rendering (the `{completedItems.length > 0 && ...}` block) with `CompletedSection`:

```typescript
<CompletedSection
  items={items}
  spaces={spaces}
  spaceId={selectedSpace.id}
  onToggleComplete={handleToggleComplete}
  onOpen={onOpen}
  onClearCompleted={() => onClearCompleted(selectedSpace.id)}
  onDelete={onDeleteItem}
  onUpdateItem={onUpdateItem}
/>
```

- [ ] **Step 5: Update the space header to show progress**

Update the item count in the space header to show active vs done:

```typescript
<span className="font-mono text-sm text-text-muted">
  {spaceItems.length} active{completedItems.length > 0 ? ` · ${completedItems.length} done` : ""}
</span>
```

(Keep `completedItems` as a computed variable for the header count even though `CompletedSection` does its own filtering.)

- [ ] **Step 6: Run typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All packages pass

- [ ] **Step 7: Commit**

```bash
git add apps/extension/components/library-view.tsx
git commit -m "feat: upgrade Library space detail with reorder, animation, clear all"
```

---

### Task 8: Wire delete and edit in Today and Upcoming views

**Files:**
- Modify: `apps/extension/components/today-view.tsx`
- Modify: `apps/extension/components/upcoming-view.tsx`

- [ ] **Step 1: Today view — pass onDelete and onUpdateItem**

In `apps/extension/components/today-view.tsx`, pass to `SortableItemList`:

```typescript
<SortableItemList
  items={todayItems}
  leavingIds={leavingIds}
  onToggleComplete={handleToggleComplete}
  onOpen={onOpen}
  onReorder={onReorder}
  onDelete={onDeleteItem}
  onUpdateItem={onUpdateItem}
/>
```

Pass to `CompletedSection`:

```typescript
<CompletedSection
  items={items}
  spaces={spaces}
  onToggleComplete={handleToggleComplete}
  onOpen={onOpen}
  onClearCompleted={onClearCompleted}
  onDelete={onDeleteItem}
  onUpdateItem={onUpdateItem}
/>
```

- [ ] **Step 2: Upcoming view — pass onDelete and onUpdateItem to each ItemCard**

In `apps/extension/components/upcoming-view.tsx`, update each `ItemCard`:

```typescript
<ItemCard
  key={item.id}
  item={item}
  space={spaces.find((s) => s.id === item.spaceId)}
  onToggleComplete={onToggleComplete}
  onOpen={onOpen}
  onDelete={onDeleteItem}
  onUpdateItem={onUpdateItem}
/>
```

- [ ] **Step 3: Run typecheck and tests**

Run: `cd launchpad && pnpm typecheck`
Run: `cd packages/shared && npx vitest run --passWithNoTests`
Expected: All pass

- [ ] **Step 4: Commit**

```bash
git add apps/extension/components/today-view.tsx apps/extension/components/upcoming-view.tsx
git commit -m "feat: wire delete and edit to Today and Upcoming views"
```

---

### Task 9: Final verification

- [ ] **Step 1: Run full typecheck**

Run: `cd launchpad && pnpm typecheck`
Expected: All 5 packages pass

- [ ] **Step 2: Run all tests**

Run: `cd packages/shared && npx vitest run --passWithNoTests`
Expected: All tests pass (including the new scoped clearCompleted test)

- [ ] **Step 3: Verify git status is clean**

Run: `git status`
Expected: Nothing to commit, working tree clean
