# Unified Item Management Design

## Goal

Bring full item management (delete, inline edit, reorder, completion animation, clear all completed) to all views — Library space detail, Upcoming, and Today — via a unified `ItemCard` and consolidated prop threading.

## Problem

Today view has rich item management. Library space detail and Upcoming views only support toggle-complete and open-URL. The store already supports deleteItem, updateItem, reorderItems, and clearCompleted — the UI just doesn't expose them. Users cannot delete bad captures, fix typos, or reorder items in spaces.

## Completion Gating Rule

**Items with `scheduledDate` are actionable — show the checkbox. Items without a date are reference/bookmarks — no checkbox.**

This means:
- **Today view** — all items have dates (required by `filterTodayItems`), so all show checkboxes. No change.
- **Library space detail** — items without dates are bookmarks (no checkbox). Items with dates show checkbox.
- **Upcoming view** — all items have dates, so all show checkboxes. No change.
- **CompletedSection** — only shows items that were completed (which had dates). No change.

**Implementation in ItemCard:** The checkbox renders only when `item.scheduledDate` is defined OR `item.completed` is true (to allow un-completing previously completed items).

**Edge case — date removed from completed item:** Keep `completed: true`, hide the checkbox. The item stays dimmed (`opacity-50` existing styling) as a reference. User can delete it if unwanted.

## Architecture

### Layer 1: ItemActions Interface

Consolidate individual item callback props into a single object to reduce prop drilling.

```typescript
interface ItemActions {
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onDeleteItem: (id: string) => void
  onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
  onReorder: (orderedIds: string[]) => void
  onClearCompleted: (spaceId?: string) => void
}
```

Built once in `main.tsx` via `useMemo`, passed as a single `itemActions` prop through `NewtabLayout` to all content views. Each view destructures only what it needs.

### Layer 2: Store Change — Scoped clearCompleted

```typescript
async clearCompleted(spaceId?: string) {
  // If spaceId provided, only delete completed items in that space
  // If omitted, delete all completed items (backward compatible)
}
```

This lets the Library space detail view's "Clear all" button only affect items in the current space, while Today view's "Clear all" continues to clear globally.

### Layer 3: ItemCard Enhancements

The shared `ItemCard` component in `@launchpad/ui` gains two new optional capabilities:

#### Delete Button
- Appears on hover, right side of the metadata row (same idiom as drag handle)
- Trash2 icon, 14px, `text-text-muted hover:text-danger`
- Gated by optional `onDelete?: (id: string) => void` prop — when absent, no icon renders
- Confirmation: `window.confirm("Delete this item?")` before calling `onDelete`

#### Inline Title Edit
- Click the title text → becomes a controlled `<input>` field
- Enter or blur → saves via `onUpdateItem(id, { title })`
- Escape → cancels edit, restores original text
- Empty title → cancels (don't allow blank titles)
- Gated by optional `onUpdateItem` prop — when absent, title is not clickable

#### Inline Intent Edit
- Same pattern as title: click intent text → input → Enter/blur to save
- Gated by same `onUpdateItem` prop

### Layer 4: Library Space Detail View

Currently a plain `div` list with no drag, no animation, and a static completed section. Upgraded to:

#### Active Items
- Replace plain `div` map with `SortableItemList` component (reuse existing)
- Pass `space` prop so each item resolves to the correct space
- Pass `leavingIds` for completion animation (same pattern as Today view)
- Pass `onDeleteItem` and `onUpdateItem` via ItemCard props

#### Completed Section
- Replace inline completed rendering with existing `CompletedSection` component
- Pass `onClearCompleted={() => clearCompleted(selectedSpace.id)}` to scope deletion to the current space

#### Progress Header
- Show "X active · Y done" in the space header (already partially there — line 48 shows `spaceItems.length items`)

### Layer 5: Upcoming View

Gets basic item actions only — no reorder (items sorted by date), no completed section.

- ItemCard receives `onDelete` and `onUpdateItem` props
- No `SortableItemList` — keep the existing date-grouped layout
- No `CompletedSection` — upcoming items are by definition not done yet

### Layer 6: Today View

Already has most features. Gains:
- Delete button on ItemCard (via `onDelete` prop)
- Inline edit on ItemCard (via `onUpdateItem` prop)

## Component Reuse Matrix

| Component | Today | Library Space | Upcoming |
|-----------|-------|---------------|----------|
| SortableItemList | Yes | Yes (new) | No |
| CompletedSection | Yes | Yes (new) | No |
| ItemCard w/ delete | Yes (new) | Yes (new) | Yes (new) |
| ItemCard w/ edit | Yes (new) | Yes (new) | Yes (new) |
| Completion animation | Yes | Yes (new) | No |

## New Props on ItemCard

```typescript
interface ItemCardProps {
  item: Item
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen?: (url: string) => void
  showDragHandle?: boolean
  dragListeners?: Record<string, Function>
  onUpdateDate?: (id: string, date: string | undefined) => void
  // NEW:
  onDelete?: (id: string) => void
  onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent">>) => void
}
```

## Files Affected

| File | Change |
|------|--------|
| `packages/shared/src/store.ts` | Scope `clearCompleted(spaceId?)` |
| `packages/shared/tests/store.test.ts` | Test scoped clearCompleted |
| `packages/ui/src/components/item-card.tsx` | Add delete button, inline edit |
| `apps/extension/components/newtab-layout.tsx` | Replace individual props with `itemActions` |
| `apps/extension/components/today-view.tsx` | Adapt to `itemActions`, pass delete/edit to ItemCard |
| `apps/extension/components/library-view.tsx` | Use SortableItemList, CompletedSection, pass all actions |
| `apps/extension/components/upcoming-view.tsx` | Pass delete/edit to ItemCard |
| `apps/extension/components/completed-section.tsx` | Accept optional `spaceId` for scoped clear |
| `apps/extension/entrypoints/newtab/main.tsx` | Build `itemActions` object with useMemo |

## What We're NOT Building

- Edit modal (inline only)
- Move item between spaces
- Bulk select/delete
- Item type change (link → task → note)
- Drag-to-reorder in Upcoming (date-sorted, not user-ordered)
