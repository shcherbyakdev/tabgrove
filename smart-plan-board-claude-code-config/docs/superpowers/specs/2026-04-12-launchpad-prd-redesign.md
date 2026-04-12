# Launchpad PRD Redesign — Design Spec

> Brainstormed 2026-04-12. Captures all decisions from the product brainstorm session.

## Vision Change

**Old:** "Save with purpose. Start with clarity." — A smart bookmark manager that connects bookmarks to tasks to work sessions.

**New:** "Open a tab. Know what matters today." — A daily command center that organizes tasks, links, and notes across life areas and auto-surfaces the right items on the right day.

**Why the change:** The original framing centered on bookmarks — a passive storage metaphor. The real value is daily clarity: open a new tab and immediately know what to focus on, across all areas of your life (work, home, side projects). Nothing falls through the cracks.

## Key Decisions

| Decision | Old PRD | New PRD | Reasoning |
|----------|---------|---------|-----------|
| Product identity | Smart bookmark manager | Daily command center | User's core need is "don't miss duties," not "save links better" |
| Item types | Links only (URL required) | Links + tasks + notes (URL optional) | "Pay bills" and "schedule a call" have no URL |
| Organization | "Projects" (max 3) | "Spaces" (5-8 limit) | Life areas are permanent, not temporary. 3 is too few for work + home + startup + etc. |
| Scheduling | 3 buckets (Today/This Week/Someday) | Actual dates with auto-surfacing | Date-based scheduling prevents missed duties — items appear automatically on the right day |
| Sessions | P1 feature (snapshot + launcher) | Cut from MVP entirely | User didn't need tab-group restore. Sessions can be v2 if demand exists. |
| Scope | 6 features, 4 weeks | MVP-1 (8 features, 4 weeks) + MVP-2 (5 features, 3 weeks) | Bigger product vision requires two-phase approach |

## Target User

Knowledge worker who juggles multiple life areas and uses their browser as their workspace. They tab-hoard, forget what they saved and why, and occasionally miss duties because things slip between tools.

## Core Value Proposition

Unlike bookmark managers (passive storage) or full task apps (complex overhead), Launchpad sits exactly where you already start your work — the new tab — and shows you only what matters today, organized by the areas of your life.

**What makes it different:**
- Lives in the new tab — zero-friction daily review
- Date-based auto-surfacing — set once, shows up on the right day
- Spaces = life areas, not just work projects
- Captures both links and plain tasks — one tool instead of two
- Intent field — you always remember why you saved something

## Feature List

### MVP-1 ("Daily Clarity" — 4 weeks)

| # | Feature | Priority | Description |
|---|---------|----------|-------------|
| F1 | Quick capture popup | P0 | Cmd+Shift+S opens popup. Auto-fills URL/title from active tab. Fields: title, URL (optional), intent, space, date. Enter submits, Esc closes. |
| F2 | Today view (new tab) | P0 | Replaces new tab. Greeting, items due today + overdue, grouped by space. Click opens link, checkbox completes. |
| F3 | Spaces | P0 | Max 8 life areas with name, color, icon. Inbox is default, can't be deleted, doesn't count against limit. |
| F4 | Date-based scheduling | P0 | Items have an optional date. Today/Tomorrow/Pick date selector in popup. Items auto-appear in Today on their date. |
| F5 | Overdue rollover | P0 | Past-date uncompleted items appear in Today with a warning indicator. They never silently disappear. |
| F6 | Upcoming view | P1 | Shows items scheduled for the next 7 days, grouped by day. Accessible from newtab alongside Today. |
| F6b | Library view | P1 | Browse all items grouped by space — the "folder" view for reference material, inspiration, and everything saved. |
| F7 | Drag-and-drop ordering | P1 | Reorder items within Today view to control the sequence you tackle things. Persisted per day. |
| F8 | Space management | P1 | Create, edit, delete spaces. Deleting a space moves items to Inbox. |

### MVP-2 ("Never Forget" — 3 weeks)

| # | Feature | Priority | Description |
|---|---------|----------|-------------|
| F9 | Quick notes | P1 | Rapid text capture — just type and save. No title/space required, defaults to Inbox + today. |
| F10 | Recurring items | P2 | Daily/weekly/monthly patterns. Generates a new instance on each occurrence date. |
| F11 | Chrome notifications | P2 | Optional time-based reminder for any item. Chrome notification fires at the set time. |
| F12 | Data export | P2 | One-click JSON download of all data. Accessible from a minimal settings view. |
| F13 | Onboarding & polish | P2 | First-run setup (name, initial spaces), empty states, keyboard shortcuts, loading states. |

### Out of Scope (v2+)

- Web dashboard
- Focus timer / Pomodoro
- Analytics / insights
- Team collaboration
- Mobile app
- Third-party integrations (Notion, Linear)
- AI features
- Sessions (save/restore tab groups)

## Data Model

```typescript
interface LaunchpadData {
  items: Item[];
  spaces: Space[];
  user: UserPreferences;
}

interface Item {
  id: string;
  spaceId: string;
  type: 'link' | 'task' | 'note';
  title: string;
  url?: string;                    // required for 'link', absent for 'task'/'note'
  favicon?: string;                // auto-captured for links
  intent?: string;                 // "Why am I saving this?"
  scheduledDate?: string;          // ISO date "2026-04-15", null = Someday
  completed: boolean;
  completedAt?: number;
  sortOrder: number;               // drag-and-drop position within Today
  recurrence?: RecurrenceRule;     // MVP-2
  reminderTime?: string;           // MVP-2, ISO time "09:00"
  createdAt: number;
}

interface Space {
  id: string;
  name: string;
  color: string;
  icon: string;
  isInbox: boolean;                // true for the default space
  createdAt: number;
}

interface UserPreferences {
  name?: string;                   // for greeting
  theme: 'light' | 'dark' | 'system';
}

// MVP-2
interface RecurrenceRule {
  pattern: 'daily' | 'weekly' | 'monthly';
  interval: number;               // every N days/weeks/months
  dayOfWeek?: number;              // 0-6 for weekly
  dayOfMonth?: number;             // 1-31 for monthly
  nextOccurrence: string;          // ISO date, pre-computed
}
```

### Storage Budget (100KB cap)

- ~200 bytes per item -> ~400 items before hitting the limit
- Completed items older than 30 days: auto-archived (excluded from sync, available via export)
- Favicon stored as URL string, not data URI — fetched at render time

## Information Architecture

### Popup (Quick Capture)

```
+------------------------------+
| # Launchpad                  |
+------------------------------+
| Type: * Link  * Task  * Note |
+------------------------------+
| [Page title auto-filled...  ]|  <- editable, pre-filled for links
| [favicon] example.com        |  <- shown only for links
+------------------------------+
| What's this for? (optional)  |
| +---------------------------+|
| | Research for startup...   ||
| +---------------------------+|
+------------------------------+
| Space:  [Work v]             |
| When:   [Today] [Tomorrow]   |
|         [Pick date] [Someday]|
+------------------------------+
|          [ Save ]            |
+------------------------------+
```

- **Link** (default when page has URL): auto-fills title, URL, favicon
- **Task**: title only, no URL. Intent optional.
- **Note**: just text, defaults to Inbox + today. Fastest path.
- Type auto-detects: if triggered on a real page -> Link. User can switch.

### New Tab — Today View (Primary)

- **Left sidebar**: view switcher (Today / Upcoming / Library) + space list
- **Main area**: items grouped by space, overdue pinned at top
- **Overdue items**: red indicator, show how many days overdue
- **Completed items**: collapsed section at bottom, expandable
- **Item interactions**: click opens link (for link type), checkbox completes, drag to reorder
- **Someday items**: not shown in Today or Upcoming — accessible via Library view or by clicking a space in the sidebar

### New Tab — Library View

- All items grouped by space, regardless of date or status
- Each space section shows item count
- Items show type indicator and status (scheduled date, someday, completed)
- Clicking a space in sidebar filters to that single space
- Same item interactions as Today view (click to open, checkbox to complete)

### New Tab — Upcoming View

- Grouped by day, only shows days with items
- Next 7 days visible
- Clicking an item allows inline edit of date/space

## Phase Breakdown

### MVP-1 — "Daily Clarity" (4 weeks)

**Week 1: Foundation**
- Monorepo scaffold (Turborepo + pnpm + WXT + React + TS + Tailwind 4)
- WXT entrypoints: popup, newtab override, background
- Cmd+Shift+S keyboard shortcut registration
- packages/shared: types.ts, storage.ts (adapter interface), store.ts, utils.ts
- packages/storage-chrome: chrome.storage.sync adapter with 100KB size guard
- packages/ui: shared component scaffold
- Zustand store with zustand-chrome-storage middleware
- Background SW: seed Inbox space on first install

**Week 2: Capture + Display**
- Popup: type selector (link/task/note), auto-fill from active tab
- Popup: space dropdown, date selector (Today/Tomorrow/Pick/Someday)
- Popup: save flow with Enter/Esc shortcuts
- Newtab: Today view — greeting, items grouped by space
- Newtab: overdue items pinned at top with warning indicator
- Newtab: click to open link, checkbox to complete

**Week 3: Navigation + Ordering**
- Newtab: left sidebar with view switcher + space list
- Newtab: Upcoming view (next 7 days, grouped by day)
- Newtab: Someday items accessible via space click in sidebar
- Newtab: completed items collapsed section
- Drag-and-drop reordering within Today
- Space management: create, edit, delete (moves items to Inbox)

**Week 4: Robustness**
- Auto-archive completed items older than 30 days
- Storage size monitoring (warn at 80KB)
- Error handling for storage failures
- Empty states for all views
- Basic keyboard navigation in newtab
- Manual testing + bug fixes

### MVP-2 — "Never Forget" (3 weeks)

**Week 5: Quick Notes + Recurring**
- Quick note capture (minimal UI, defaults to Inbox + today)
- Recurring item engine (daily/weekly/monthly)
- Auto-generate next occurrence on completion
- Recurring indicator in Today view

**Week 6: Notifications + Export**
- Optional reminder time per item
- Chrome notifications via chrome.alarms API
- Notification click opens newtab
- Settings view (minimal): name, theme toggle
- Data export: one-click JSON download

**Week 7: Onboarding + Polish**
- First-run flow: set name, create initial spaces
- Loading states and transitions
- Full keyboard shortcuts (j/k navigate, x complete, n new item)
- Chrome Web Store asset preparation
- Final testing pass

## Success Metrics

| Metric | Target |
|--------|--------|
| Installs | 100 |
| D7 retention | 20% |
| "Would pay" signals | 5+ |
| Avg items saved/user | 10+ |

## Tech Stack

### Core

| Layer | Choice | Why |
|-------|--------|-----|
| Monorepo | Turborepo + pnpm workspaces | Fast builds, great caching, Vercel-backed |
| Language | TypeScript 5.x (strict) | Shared types across packages |
| Framework | React 18 | Shared components between extension and web |
| Extension build | WXT | Actively maintained, file-based entrypoints, Vite-based, monorepo-ready. Replaces CRXJS (maintenance concerns). |
| Web build | Next.js 15 | App router, v2 placeholder |
| Styling | Tailwind CSS 4 | 5x faster builds, works with Chrome extensions + Next.js |
| State | Zustand + zustand-chrome-storage | Lightweight, cross-context sync via chrome.storage.onChanged |

### Libraries

| Need | Choice | Why |
|------|--------|-----|
| Drag-and-drop | @dnd-kit/core | Accessible, actively maintained, best for sortable lists |
| Date picker | react-day-picker | Small, unstyled (fits Tailwind), powers shadcn/ui |
| Icons | lucide-react | 1500+ icons, tree-shakeable |
| ID generation | crypto.randomUUID() | Native, zero deps, 4-5x faster than nanoid |
| Testing | Vitest + Testing Library | Aligns with Vite, fast, Jest-compatible API |
| E2E | Playwright (later) | Chrome extension testing support |
| Linting | Biome | 10-25x faster than ESLint+Prettier, single config |

### Storage Adapter Pattern

```typescript
interface StorageAdapter {
  getItems(): Promise<Item[]>;
  setItems(items: Item[]): Promise<void>;
  getSpaces(): Promise<Space[]>;
  setSpaces(spaces: Space[]): Promise<void>;
  getUser(): Promise<UserPreferences>;
  setUser(user: UserPreferences): Promise<void>;
  getStorageUsage(): Promise<number>;
}
```

Chrome extension uses `storage-chrome` package (chrome.storage.sync). Future web app uses `storage-api` package (fetch to backend).
