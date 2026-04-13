# New Tab Home Redesign — Design Spec

**Date:** 2026-04-13
**Phase:** MVP-2
**Status:** Approved

## Overview

Redesign the new tab page into a "Home" view that preserves the core value prop — **"Open a tab. Know what matters today."** — while adding dashboard context around it. The Today rail is the visual anchor and primary focus. The items grid and shortcuts row provide supporting navigation without displacing daily clarity.

The Home view combines: a prominent today rail (always visible, never collapsed), a shortcuts row (pinned favorites + recently visited sites), and a filterable items grid sorted by creation date.

## Layout

```
┌──────┬──────────────────────────────────┬──────────────┐
│      │  Top bar: Greeting + Avatar      │              │
│      ├──────────────────────────────────┤    Today     │
│ Side │  Shortcuts row                   │    Rail      │
│ bar  │  [Pinned ···|··· Recent] [+Pin]  │   (280px)    │
│      ├──────────────────────────────────┤              │
│ icon │  Space filter tabs [Grid/List]   │  Progress    │
│ rail │  ┌────────┐ ┌────────┐ ┌──────┐ │  Active      │
│      │  │ Card 1 │ │ Card 2 │ │Card 3│ │  items       │
│      │  └────────┘ └────────┘ └──────┘ │  ------      │
│      │  ┌────────┐ ┌────────┐ ┌──────┐ │  Completed   │
│      │  │ Card 4 │ │ Card 5 │ │Card 6│ │  items       │
│      │  └────────┘ └────────┘ └──────┘ │              │
└──────┴──────────────────────────────────┴──────────────┘
```

**Sidebar:** Existing collapsible icon rail (collapsed by default, expands on hover). Navigation items: Home (new default), Today, Upcoming, Library, Settings.

**Top bar:** Greeting ("Good morning, Andrii") on the left. User avatar on the right. Sign-in CTA appears only after engagement (5+ items saved or day 3 of use) — not on first visit.

**Shortcuts row:** Pinned favorites on the left, thin vertical divider, recently visited sites (from `chrome.history`) on the right. "+" button at end to pin a new URL.

**Items grid:** 3-column card grid (default) or compact list view. Filterable by space tabs. Sorted by `createdAt` descending (most recently saved first). Virtual-scrolled via `@tanstack/react-virtual`.

**Today rail (visual anchor):** 280px wide right sidebar — always visible, never collapses. Shows today's scheduled + overdue items with progress summary, active items as mini-cards, completed below a divider. This is the primary focus area that delivers the "know what matters today" promise.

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

All items sorted by `createdAt` descending (most recently saved first). This avoids the "activity feed" problem where opening or editing an item pushes it to the top — items stay where the user expects them. Completed items are included but sorted to the bottom with reduced opacity.

Note: `reorderItems()` (used by DnD in Today/Library views) must NOT update `updatedAt`, as this would corrupt the Home grid's sort order. DnD should only mutate `sortOrder`.

### Virtual scrolling

- `@tanstack/react-virtual` for rendering only visible cards + buffer
- Grid mode: each virtual row = flex container holding up to 3 cards. Last row may have 1-2 cards (flex with gap, no stretch). Pre-group items into rows of 3 before passing `count` to virtualizer. Recompute grouping on filter change (resets scroll position).
- Use `measureElement` for dynamic row heights (screenshot cards ~220px, text-only cards ~160px) rather than fixed `estimateSize`.
- List mode: each virtual row = single list item, `estimateSize` ~48px
- Initial render: ~18-24 cards (fills 2-3 viewport rows)
- Screenshot lazy loading via existing `IntersectionObserver` — unchanged

## Today Rail (Visual Anchor)

The today rail is the primary focus area — it delivers the core value prop. It is always visible at 280px wide and never collapses or hides behind a badge.

### Content

- Items where `scheduledDate === today` OR `isOverdue(item)` — reuses existing `filterTodayItems()` utility
- Active (uncompleted) items at top as mini-cards with full detail (title, space badge, type icon)
- Completed items below a "Completed" divider with reduced opacity + strikethrough
- Progress summary at top: "2 remaining · 3 done" with visual progress bar
- Date displayed: "Apr 13"
- Overdue items highlighted with a subtle warning accent

### Interactions

- Checkbox toggles completion directly
- Click item title → opens URL (links) or enters inline edit (tasks/notes)
- Space badge on each item for context
- Completion exit animation (reuses existing `translate-x-full` pattern)
- "See all →" link at bottom navigates to full Today view via sidebar

### Empty state

"Nothing scheduled for today — add items from the popup and set a date." Includes a brief hint about scheduling to drive first-item activation. For returning users: "All clear for today!" with a checkmark illustration.

### Responsive behavior

The rail stays visible at all viewport widths. On narrower screens (below 1024px), the items grid drops to 2 columns to accommodate the rail. The rail width remains 280px — it does not shrink or collapse.

## Sign-in CTA

The CTA is **not shown to new users immediately**. It appears after engagement: 5+ items saved or 3+ days since install. This avoids an aggressive upsell feel before the user has seen value.

### States

**Not yet triggered:**
- No CTA visible. Top bar shows greeting + empty avatar placeholder (or settings gear).

**Signed out (triggered after engagement threshold):**
- Gradient pill in top bar: sync icon + "Sync your items" + "Sign in" button
- Click triggers Google OAuth via existing `signIn()` flow
- Dashboard works fully without sign-in (chrome.storage only)
- User can dismiss the CTA (sets a `ctaDismissed` flag in preferences)

**Restoring session (on page load for existing signed-in users):**
- `authStatus: 'restoring'` — CTA is suppressed, avatar area shows a small spinner
- Prevents flash of "Sign in" before session resolves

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
2. Top bar: greeting (no sign-in CTA yet — appears after engagement threshold)
3. Shortcuts row: "Show recently visited sites" button (triggers history permission). Once pinned items exist, those show immediately.
4. Items grid: centered empty state — "Save your first link, task, or note" + explanation of the popup + small illustration
5. Today rail: "Schedule your first item to see it here" — actively guides the user toward scheduling, which is the retention hook. Includes a brief visual hint showing how to set a date in the popup.

### Activation hook

The first-time experience emphasizes scheduling over saving. A user who saves an item and sets a date will see it in the today rail tomorrow — creating a reason to return. The today rail empty state reinforces this: "Set a date on any item and it shows up here on that day."

### Progressive population

- First item saved via popup → grid shows 1 card, empty state disappears
- First item with a date → today rail populates (if scheduled for today) or upcoming shows a preview
- History permission granted → shortcuts row populates
- First shortcut pinned → appears left of divider
- 5+ items saved or day 3 → sign-in CTA appears
- Sign-in → CTA becomes avatar, screenshots unlock, sync begins

### Filtered empty state

When a space filter has no items: "No items in [Space name]" with prompt to save items to this space from the popup.

## Performance Requirements

### Critical path optimization

1. **Break init waterfall:** Call `setReady(true)` immediately after `hydrate()`. Run `archiveOldItems()`, `refreshStorageUsage()`, and `restoreSession()` in the background. Auth renders with a `'restoring'` state (not `'signed_out'`) to prevent CTA flash — the `SignInCta` component suppresses itself during restore and shows a small spinner in the avatar area.

2. **Split store subscriptions:** `NewTab` component currently subscribes to 15+ store slices. Split into focused components:
   - `SyncStatusBar` → subscribes to `authStatus`, `syncStatus`, `lastSyncedAt`
   - `StorageWarning` → subscribes to `storageUsage`
   - `HomeView` → subscribes directly to store (not via props from `NewtabLayout`) for `items`, `spaces`, `activeView`
   - Memoize all callbacks with `useCallback`
   - This also solves the prop-threading problem: `NewtabLayout` currently relays 18+ props. `HomeView` and other views should subscribe to the store directly rather than receiving props through the layout boundary.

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
  historyPermissionGranted: boolean;
  ctaDismissed: boolean;              // user dismissed the sign-in CTA
  itemsSavedCount: number;            // tracks engagement for CTA trigger
  installedAt: number;                // timestamp for day-3 CTA trigger
}

// Stored separately in chrome.storage.local (not synced, not in UserPreferences)
interface LocalHomeState {
  hiddenHistoryDomains: string[];     // max 100 entries, capped
}
```

### Updated types

```typescript
// ViewType — add "home" as the new default
// IMPORTANT: update BOTH types.ts AND the inline type in store.ts (activeView)
type ViewType = 'home' | 'today' | 'upcoming' | 'library' | 'settings';

// AuthStatus — add "restoring" state
type AuthStatus = 'signed_out' | 'restoring' | 'signing_in' | 'signed_in' | 'error';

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
- `authStatus` initial value changes from `'signed_out'` to `'restoring'` (resolves after `restoreSession()`)
- New actions: `addPinnedShortcut()`, `removePinnedShortcut()`, `reorderPinnedShortcuts()`, `setViewMode()`, `hideHistoryDomain()`
- New selector: items sorted by `createdAt` descending
- Fix: `reorderItems()` must NOT set `updatedAt` — only mutate `sortOrder`

### Manifest changes

```json
{
  "optional_permissions": ["history"]
}
```

### Storage impact

- `PinnedShortcuts`: ~50 bytes/shortcut × 8 max = ~400 bytes in chrome.storage.sync. Negligible.
- `HomePreferences`: ~150 bytes in chrome.storage.sync. Negligible.
- `LocalHomeState` (including `hiddenHistoryDomains`): stored in `chrome.storage.local` — does not count toward 100KB sync limit. Capped at 100 entries.
- History data: read-only from API, cached in React state only, never persisted.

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
