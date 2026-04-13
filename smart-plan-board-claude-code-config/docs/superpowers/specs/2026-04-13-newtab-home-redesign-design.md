# New Tab Home Redesign — Design Spec

**Date:** 2026-04-13
**Phase:** MVP-2
**Status:** Approved

## Overview

Redesign the new tab page from a task-focused Today view into a browser dashboard — the "Home" view. The primary job shifts from "what's on my to-do list?" to "where do I go next?" with today's tasks as ambient context.

The Home view combines: a shortcuts row (pinned favorites + recently visited sites), a filterable items grid sorted by recency, and a persistent today rail.

## Layout

```
┌──────┬──────────────────────────────────────────┬──────────┐
│      │  Top bar: Greeting + Sign-in CTA + Avatar │          │
│      ├──────────────────────────────────────────┤          │
│ Side │  Shortcuts row                            │          │
│ bar  │  [Pinned ···|··· Recently visited] [+Pin] │  Today   │
│      ├──────────────────────────────────────────┤  Rail    │
│ icon │  Space filter tabs    [Grid/List toggle]  │          │
│ rail │  ┌────────┐ ┌────────┐ ┌────────┐        │  Active  │
│      │  │ Card 1 │ │ Card 2 │ │ Card 3 │        │  items   │
│      │  └────────┘ └────────┘ └────────┘        │  ------  │
│      │  ┌────────┐ ┌────────┐ ┌────────┐        │  Done    │
│      │  │ Card 4 │ │ Card 5 │ │ Card 6 │        │  items   │
│      │  └────────┘ └────────┘ └────────┘        │          │
└──────┴──────────────────────────────────────────┴──────────┘
```

**Sidebar:** Existing collapsible icon rail (collapsed by default, expands on hover). Navigation items: Home (new default), Today, Upcoming, Library, Settings.

**Top bar:** Greeting ("Good morning, Andrii") on the left. Sign-in CTA pill (gradient, rounded) + user avatar on the right.

**Shortcuts row:** Pinned favorites on the left, thin vertical divider, recently visited sites (from `chrome.history`) on the right. "+" button at end to pin a new URL.

**Items grid:** 3-column card grid (default) or compact list view. Filterable by space tabs. Sorted by recency (`updatedAt ?? createdAt` descending). Virtual-scrolled via `@tanstack/react-virtual`.

**Today rail:** Right sidebar showing today's scheduled + overdue items with progress summary. Active items as mini-cards, completed below a divider.

## Shortcuts Row

### Merged row (pinned first, then recent)

Pinned favorites sit on the left with a subtle pin badge (visible on hover). A thin vertical divider separates them from auto-populated recently visited sites.

**Pinned favorites:**
- User-curated. Stored in `UserPreferences.pinnedShortcuts`.
- Max 8 pinned items.
- Drag-reorderable.
- "+" button to add a custom URL.
- Right-click or hover X to unpin.

**Recently visited:**
- Sourced from `chrome.history` API (runtime optional permission).
- Top sites by visit frequency, deduplicated by domain.
- Excludes: pinned domains (no duplicates), `chrome://` URLs, extension pages.
- Hover shows pin icon to promote to favorites.
- Right-click or hover X to hide domain (stored in `hiddenHistoryDomains`).

**Permission flow:**
- `chrome.history` declared as `optional_permissions` in manifest.
- If not granted: shortcuts row shows only pinned items. A subtle "Show recently visited" button triggers `chrome.permissions.request()`.
- If granted: recently visited sites auto-populate on each new tab open.
- History data is read-only, never synced to Supabase — stays entirely local.

**Display:** Each shortcut is a 44x44px rounded square with favicon + domain label below. Click opens URL in current tab.

## Items Grid

### Card variants

**Link with screenshot:**
- Screenshot as hero image (fixed `aspect-ratio: 16/10` to prevent layout shift)
- Title, favicon + hostname, intent text (if present), space badge, relative timestamp

**Link without screenshot:**
- Larger favicon (28x28), hostname
- Title, description/intent, space badge, relative timestamp

**Task:**
- Checkbox directly on card (toggleable)
- Title, description/intent, space badge, due date or relative timestamp

**Note:**
- Note icon, title
- Extended text preview (2-3 lines), space badge, relative timestamp

### Card interactions

- Click card → opens URL in current tab (links) or opens inline edit for title/intent (tasks/notes)
- Hover → subtle elevation + action icons (delete, edit date; links also show "pin to shortcuts")
- Task checkbox → toggleable directly from card
- Space badge click → activates that space filter

### Filtering

- Space tabs above the grid: "All" (default) + one tab per user space
- Active tab is highlighted with accent color
- Filter is instant (in-memory array filter)
- Scroll position saved per filter — switching back restores position

### Grid/List toggle

- Toggle button in the filter bar (grid icon / list icon)
- Grid: 3-column cards with full detail
- List: Single-column compact rows — favicon + title + space badge + age
- Preference persisted in `HomePreferences.viewMode`

### Item ordering

All items sorted by `updatedAt ?? createdAt` descending (most recent first). Completed items are included but sorted to the bottom with reduced opacity.

### Virtual scrolling

- `@tanstack/react-virtual` for rendering only visible cards + buffer
- Grid mode: each virtual row = flex container holding 3 cards, `estimateSize` ~220px
- List mode: each virtual row = single list item, `estimateSize` ~48px
- Initial render: ~18-24 cards (fills 2-3 viewport rows)
- Screenshot lazy loading via existing `IntersectionObserver` — unchanged

## Today Rail

### Content

- Items where `scheduledDate === today` OR `isOverdue(item)` — reuses existing `filterTodayItems()` utility
- Active (uncompleted) items at top as mini-cards
- Completed items below a "Completed" divider with reduced opacity + strikethrough
- Progress summary at top: "2 remaining · 3 done"
- Date displayed: "Apr 13"

### Interactions

- Checkbox toggles completion directly
- Click item title → opens URL (links) or enters inline edit (tasks/notes)
- Space badge on each item for context
- Completion exit animation (reuses existing `translate-x-full` pattern)
- "See all →" link at bottom navigates to full Today view via sidebar

### Empty state

"Nothing scheduled for today" — no CTA. Items get scheduled from the popup or the grid's date picker.

### Responsive behavior

Below 1200px viewport width: rail collapses into a floating badge at top-right — "Today (2)" — that expands on click as a dropdown panel.

## Sign-in CTA

### States

**Signed out (default for new users):**
- Gradient pill in top bar: sync icon + "Sync your items" + "Sign in" button
- Click triggers Google OAuth via existing `signIn()` flow
- Dashboard works fully without sign-in (chrome.storage only)

**Signing in:**
- Pill shows spinner + "Signing in..."

**Signed in:**
- CTA disappears. Replaced by user avatar (from Google) + first name.
- Click avatar → dropdown: email, sync status badge, "Sign out"

**Auth error:**
- Pill turns amber: "Sync issue → Retry"
- Click retries `restoreSession()`

## Empty States & First-Time Experience

### Brand new user (no items, not signed in)

1. Sidebar: icon rail with Home active
2. Top bar: greeting + sign-in CTA pill
3. Shortcuts row: "Show recently visited sites" button (triggers history permission). Once pinned items exist, those show immediately.
4. Items grid: centered empty state — "Save your first item" + explanation of the popup + small illustration
5. Today rail: "Nothing scheduled for today"

### Progressive population

- First item saved via popup → grid shows 1 card, empty state disappears
- History permission granted → shortcuts row populates
- First shortcut pinned → appears left of divider
- Sign-in → CTA becomes avatar, screenshots unlock, sync begins

### Filtered empty state

When a space filter has no items: "No items in [Space name]" with prompt to save items to this space from the popup.

## Performance Requirements

### Critical path optimization

1. **Break init waterfall:** Call `setReady(true)` immediately after `hydrate()`. Run `archiveOldItems()`, `refreshStorageUsage()`, and `restoreSession()` in the background. Auth renders progressively — show "signed out" immediately, update when session resolves.

2. **Split store subscriptions:** `NewTab` component currently subscribes to 15+ store slices. Split into focused components:
   - `SyncStatusBar` → subscribes to `authStatus`, `syncStatus`, `lastSyncedAt`
   - `StorageWarning` → subscribes to `storageUsage`
   - `HomeView` → subscribes to `items`, `spaces`, `activeView`
   - Memoize all callbacks with `useCallback`

3. **Wrap views in `React.memo`:** Each view derives its own filtered subset internally rather than receiving the raw items array. This lets memo's reference-equality check work.

4. **Debounce `onChanged` hydrations:** 100-200ms debounce on `onChanged`-triggered hydrations. Check `locked` flag before re-hydrating to avoid overwriting optimistic state during DnD.

### Render optimization

5. **Pre-compute hostname:** Derive `hostname` from URL once when item is created/updated, or `useMemo` inside `ItemCard`. Remove the IIFE that runs `new URL()` on every render.

6. **Screenshot layout shift:** Set explicit `aspect-ratio: 16/10` on screenshot containers. Show skeleton placeholder before image resolves.

7. **Bundle analysis:** Verify tree-shaking of lucide-react and chunk splitting between entrypoints with `rollup-plugin-visualizer`. Ensure `@dnd-kit` and `@tanstack/react-virtual` aren't duplicated across popup/newtab bundles.

8. **History API:** Query `chrome.history.search()` asynchronously after first paint. Cache results in local state (not storage) — they refresh on every new tab open anyway. Limit to 20 results, deduplicate by domain.

## Data Model Changes

### New types

```typescript
interface PinnedShortcut {
  id: string;           // crypto.randomUUID()
  url: string;
  title: string;        // domain label
  favicon?: string;
  sortOrder: number;
}

interface HomePreferences {
  viewMode: 'grid' | 'list';
  hiddenHistoryDomains: string[];
  historyPermissionGranted: boolean;
}
```

### Updated types

```typescript
// ViewType — add "home" as the new default
type ViewType = 'home' | 'today' | 'upcoming' | 'library' | 'settings';

// UserPreferences — extend
interface UserPreferences {
  name?: string;
  theme: 'light' | 'dark' | 'system';
  pinnedShortcuts: PinnedShortcut[];   // new
  home: HomePreferences;               // new
}
```

### Store changes

- `activeView` default changes from `'today'` to `'home'`
- New actions: `addPinnedShortcut()`, `removePinnedShortcut()`, `reorderPinnedShortcuts()`, `setViewMode()`, `hideHistoryDomain()`
- New selector: items sorted by `updatedAt ?? createdAt` descending

### Manifest changes

```json
{
  "optional_permissions": ["history"]
}
```

### Storage impact

- `PinnedShortcuts`: ~50 bytes/shortcut × 8 max = ~400 bytes. Negligible.
- `HomePreferences`: ~100 bytes. Negligible.
- `hiddenHistoryDomains`: stored locally, not synced.
- History data: read-only from API, never stored.

## New Components

| Component | Location | Purpose |
|---|---|---|
| `HomeView` | `extension/components/home-view.tsx` | Orchestrates shortcuts row, items grid, today rail |
| `ShortcutsRow` | `extension/components/shortcuts-row.tsx` | Pinned + recently visited merged row |
| `ItemsGrid` | `extension/components/items-grid.tsx` | Virtual-scrolled grid/list with space filter tabs |
| `VirtualGridRow` | `extension/components/virtual-grid-row.tsx` | Single row of 3 cards for virtual scroll |
| `TodayRail` | `extension/components/today-rail.tsx` | Right sidebar with today's items summary |
| `SignInCta` | `extension/components/sign-in-cta.tsx` | CTA pill with state transitions |
| `HomeTopBar` | `extension/components/home-top-bar.tsx` | Greeting + CTA + avatar bar |

## Existing Components Reused

- `Sidebar` — add "Home" icon as first/default item
- `ItemCard` (from `@launchpad/ui`) — used inside grid cards with performance fixes applied
- `CompletedSection` — reused in today rail
- `SpaceBadge` — reused on cards and in today rail
- `EmptyState` (from `@launchpad/ui`) — reused for grid/rail empty states

## Out of Scope

- Search/filter by text (future enhancement)
- Drag-reorder within the items grid (items are sorted by recency, not manual order)
- Custom shortcuts row ordering beyond pinned sort (recently visited is auto-sorted by frequency)
- Keyboard navigation / shortcuts (future enhancement)
