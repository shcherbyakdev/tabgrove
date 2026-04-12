# Launchpad — Product Requirements Document

> Open a tab. Know what matters today.

## Overview

Launchpad is a Chrome extension that replaces your new tab with a daily command center. It organizes your tasks, links, and notes across life areas (work, home, side projects) and auto-surfaces the right items on the right day — so nothing falls through the cracks.

## Target user

Knowledge worker who juggles multiple life areas and uses their browser as their workspace. They tab-hoard, forget what they saved and why, and occasionally miss duties because things slip between tools.

## Core value proposition

Unlike bookmark managers (passive storage) or full task apps (complex overhead), Launchpad sits exactly where you already start your work — the new tab — and shows you only what matters today, organized by the areas of your life.

**What makes it different:**
- Lives in the new tab — zero-friction daily review
- Date-based auto-surfacing — set once, shows up on the right day
- Spaces = life areas, not just work projects
- Captures both links and plain tasks — one tool instead of two
- Intent field — you always remember why you saved something

---

## MVP-1 Scope — "Daily Clarity" (4 weeks)

### Core features

| # | Feature | Priority | Status |
|---|---------|----------|--------|
| F1 | Quick capture popup | P0 | ☐ |
| F2 | Today view (new tab) | P0 | ☐ |
| F3 | Spaces | P0 | ☐ |
| F4 | Date-based scheduling | P0 | ☐ |
| F5 | Overdue rollover | P0 | ☐ |
| F6 | Upcoming view | P1 | ☐ |
| F6b | Library view | P1 | ☐ |
| F7 | Drag-and-drop ordering | P1 | ☐ |
| F8 | Space management | P1 | ☐ |

## MVP-2 Scope — "Never Forget" (3 weeks)

| # | Feature | Priority | Status |
|---|---------|----------|--------|
| F9 | Quick notes | P1 | ☐ |
| F10 | Recurring items | P2 | ☐ |
| F11 | Chrome notifications | P2 | ☐ |
| F12 | Data export | P2 | ☐ |
| F13 | Onboarding & polish | P2 | ☐ |

### Out of scope (v2+)

- Web dashboard
- Focus timer / Pomodoro
- Analytics / insights
- Team collaboration
- Mobile app
- Third-party integrations (Notion, Linear)
- AI features
- Sessions (save/restore tab groups)

---

## Feature specifications

### F1: Quick capture popup

**Trigger:** Cmd+Shift+S (Mac) / Ctrl+Shift+S (Win)

**User story:** As a user, I want to quickly save a link, task, or note with context so that it shows up on the right day in my daily view.

**UI mockup:**
```
┌──────────────────────────────┐
│ ⚡ Launchpad                 │
├──────────────────────────────┤
│ Type: ○ Link  ○ Task  ○ Note│
├──────────────────────────────┤
│ [Page title auto-filled...  ]│
│ [favicon] example.com        │
├──────────────────────────────┤
│ What's this for? (optional)  │
│ ┌──────────────────────────┐ │
│ │ Research for startup...  │ │
│ └──────────────────────────┘ │
├──────────────────────────────┤
│ Space:  [Work ▼]             │
│ When:   [Today] [Tomorrow]   │
│         [Pick date] [Someday]│
├──────────────────────────────┤
│          [ Save ]            │
└──────────────────────────────┘
```

**Behavior:**
- **Link** (default on a real page): auto-fills title, URL, favicon. User adds intent + space + date.
- **Task**: title field only, no URL. Intent optional.
- **Note**: just text, defaults to Inbox + today. Fastest capture path.
- Type auto-detects based on active tab (real page → Link, new tab / chrome:// → Task).

**Acceptance criteria:**
- [ ] Popup opens with keyboard shortcut
- [ ] Auto-detects type based on active tab
- [ ] Auto-fills title, URL, favicon for links
- [ ] Intent field is optional
- [ ] Space dropdown shows all spaces + Inbox (default)
- [ ] Date selector: Today, Tomorrow, Pick date, Someday
- [ ] Save closes popup
- [ ] Enter key submits form
- [ ] Escape key closes popup

---

### F2: Today view (new tab)

**Trigger:** Open new tab

**User story:** As a user, I want to see my planned items when I open a new tab so that I immediately know what to focus on today.

**UI mockup:**
```
┌──────────────┬──────────────────────────────┐
│              │                              │
│  ⚡ Today    │  Good morning, Andrii        │
│  📅 Upcoming │  6 items today · 2 overdue   │
│  📚 Library  │                              │
│              │                              │
│  ──────────  │  ⚠ OVERDUE                   │
│              │  ┌────────────────────────┐  │
│  SPACES      │  │ 🔴 Pay electricity bill │  │
│  📥 Inbox    │  │   due Apr 10 · Home    │  │
│  💼 Work     │  └────────────────────────┘  │
│  🏠 Home     │                              │
│  🚀 Startup  │  💼 Work                     │
│              │  ┌────────────────────────┐  │
│              │  │ ☐ Review API docs      │  │
│              │  │   → docs.stripe.com    │  │
│              │  ├────────────────────────┤  │
│              │  │ ☐ Schedule standup call │  │
│              │  └────────────────────────┘  │
│              │                              │
│              │  🏠 Home                     │
│              │  ┌────────────────────────┐  │
│              │  │ ☐ Pay water bill        │  │
│              │  └────────────────────────┘  │
│              │                              │
│              │  ──────────────────────────  │
│              │  ✅ Completed (2)  ▸         │
└──────────────┴──────────────────────────────┘
```

**Acceptance criteria:**
- [ ] Replaces default new tab page
- [ ] Shows personalized greeting
- [ ] Shows item count + overdue count
- [ ] Displays items with scheduledDate <= today
- [ ] Overdue items (past date) pinned at top with warning indicator
- [ ] Groups items by space
- [ ] Click item opens link in new tab (link type)
- [ ] Checkbox marks item complete
- [ ] Drag-and-drop to reorder items within Today
- [ ] Completed items in collapsed section at bottom
- [ ] Left sidebar with view switcher (Today / Upcoming / Library) + space list
- [ ] Shows empty state when no items

---

### F3: Spaces

**User story:** As a user, I want to organize items into life areas so that I can focus on one domain at a time.

**Acceptance criteria:**
- [ ] Maximum 8 spaces (hardcoded constant, could become a setting in v2)
- [ ] Each space has name, color, icon
- [ ] Inbox space always exists, cannot be deleted
- [ ] Inbox does not count against the space limit
- [ ] Clicking a space in sidebar filters to show all items in that space (including Someday)
- [ ] Spaces are created during onboarding or via space management

---

### F4: Date-based scheduling

**User story:** As a user, I want to assign dates to items so that they automatically appear in my Today view on the right day.

**Acceptance criteria:**
- [ ] Items have an optional scheduledDate (ISO date string)
- [ ] Date selector in popup: Today, Tomorrow, Pick date, Someday
- [ ] Items with scheduledDate <= today appear in Today view
- [ ] Items with no date appear in Someday (accessible via space sidebar)
- [ ] Items can be rescheduled from the newtab view

---

### F5: Overdue rollover

**User story:** As a user, I want past-due items to stay visible so that I never miss a duty.

**Acceptance criteria:**
- [ ] Items with scheduledDate < today and !completed appear in Today view
- [ ] Overdue items show a red/warning visual indicator
- [ ] Overdue items show how many days overdue
- [ ] Overdue section pinned at top of Today view
- [ ] Overdue items never silently disappear

---

### F6: Upcoming view

**User story:** As a user, I want to see what's coming in the next 7 days so that I can plan ahead.

**Acceptance criteria:**
- [ ] Accessible via sidebar toggle (Today / Upcoming / Library)
- [ ] Shows items scheduled for the next 7 days
- [ ] Grouped by day, only shows days with items
- [ ] Clicking an item allows inline edit of date/space

---

### F6b: Library view

**User story:** As a user, I want to browse all my saved items organized by space so that I can find reference material (design inspiration, articles, resources) that doesn't fit into the daily task paradigm.

**UI mockup:**
```
┌──────────────┬──────────────────────────────┐
│              │                              │
│  ⚡ Today    │  📚 Library                   │
│  📅 Upcoming │                              │
│  📚 Library  │  🚀 Startup (4 items)         │
│              │  ┌────────────────────────┐  │
│  ──────────  │  │ 🔗 Dribbble inspiration │  │
│              │  │   → dribbble.com/...    │  │
│  SPACES      │  ├────────────────────────┤  │
│  📥 Inbox    │  │ 🔗 Competitor analysis  │  │
│  💼 Work     │  │   → notion.so/...       │  │
│  🏠 Home     │  ├────────────────────────┤  │
│  🚀 Startup  │  │ ☐ Write landing copy    │  │
│              │  │   Someday               │  │
│              │  ├────────────────────────┤  │
│              │  │ ✅ Logo brainstorm       │  │
│              │  │   Completed Apr 8       │  │
│              │  └────────────────────────┘  │
│              │                              │
│              │  💼 Work (2 items)            │
│              │  ┌────────────────────────┐  │
│              │  │ ...                     │  │
│              │  └────────────────────────┘  │
└──────────────┴──────────────────────────────┘
```

**Acceptance criteria:**
- [ ] Accessible via sidebar toggle (Today / Upcoming / Library)
- [ ] Shows ALL items across all spaces, grouped by space
- [ ] Each space section shows item count
- [ ] Includes items of all statuses: scheduled, someday, completed
- [ ] Clicking a space in sidebar filters Library to that single space
- [ ] Items show their type indicator (link/task/note) and status (date, someday, completed)
- [ ] Click to open links, checkbox to complete, same interactions as Today view

---

### F7: Drag-and-drop ordering

**User story:** As a user, I want to reorder my Today items so that I can control the sequence I tackle things.

**Acceptance criteria:**
- [ ] Drag handle on each item in Today view
- [ ] Reorder within a space group (no cross-space dragging)
- [ ] Sort order persisted via sortOrder field
- [ ] New items added to the end

---

### F8: Space management

**User story:** As a user, I want to create and manage my life area spaces.

**Acceptance criteria:**
- [ ] Create new space (name, color, icon)
- [ ] Edit existing space
- [ ] Delete space (moves all items to Inbox)
- [ ] Cannot delete Inbox
- [ ] Enforces space limit (max 8)

---

### F9: Quick notes (MVP-2)

**User story:** As a user, I want to rapidly capture a thought without filling out a full form.

**Acceptance criteria:**
- [ ] Minimal capture UI — text field + save
- [ ] Space and date fields shown but pre-filled (Inbox + today). User can change them.
- [ ] Creates an item with type 'note'. The title field holds the note content (no separate body).
- [ ] Title is the only required field

---

### F10: Recurring items (MVP-2)

**User story:** As a user, I want items that repeat on a schedule so that routine duties are never forgotten.

**Acceptance criteria:**
- [ ] Recurrence patterns: daily, weekly, monthly
- [ ] Configurable interval (every N days/weeks/months)
- [ ] On completion, auto-generates next occurrence
- [ ] Recurring indicator visible in Today view
- [ ] Can stop recurrence without deleting the item

---

### F11: Chrome notifications (MVP-2)

**User story:** As a user, I want optional time-based reminders so that time-sensitive items get my attention.

**Acceptance criteria:**
- [ ] Optional reminder time per item
- [ ] Uses chrome.alarms API for scheduling
- [ ] Chrome notification fires at the set time
- [ ] Notification click opens newtab
- [ ] Respects Chrome's notification permissions

---

### F12: Data export (MVP-2)

**User story:** As a user, I want to export my data so that I have a backup.

**Acceptance criteria:**
- [ ] One-click JSON download of all data
- [ ] Accessible from settings view
- [ ] Includes items, spaces, preferences

---

### F13: Onboarding & polish (MVP-2)

**User story:** As a new user, I want a guided first-run experience so that I can set up my spaces and start using Launchpad immediately.

**Acceptance criteria:**
- [ ] First-run flow: set name, create initial spaces
- [ ] Empty states for all views
- [ ] Loading states and transitions
- [ ] Full keyboard shortcuts (j/k navigate, x complete, n new item)

---

## Data model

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
  url?: string;
  favicon?: string;
  intent?: string;
  scheduledDate?: string;          // ISO date "2026-04-15"
  completed: boolean;
  completedAt?: number;
  sortOrder: number;
  recurrence?: RecurrenceRule;     // MVP-2
  reminderTime?: string;           // MVP-2
  createdAt: number;
}

interface Space {
  id: string;
  name: string;
  color: string;
  icon: string;
  isInbox: boolean;
  createdAt: number;
}

interface UserPreferences {
  name?: string;
  theme: 'light' | 'dark' | 'system';
}

// MVP-2
interface RecurrenceRule {
  pattern: 'daily' | 'weekly' | 'monthly';
  interval: number;
  dayOfWeek?: number;
  dayOfMonth?: number;
  nextOccurrence: string;
}
```

### Storage budget

- chrome.storage.sync limit: 100KB
- ~200 bytes per item -> ~400 items capacity
- Completed items older than 30 days: auto-archived
- Favicon stored as URL string, fetched at render time
- Warn user at 80KB usage

---

## Phase breakdown

### MVP-1 — "Daily Clarity" (Weeks 1-4)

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
- Popup: space dropdown, date selector
- Popup: save flow with Enter/Esc shortcuts
- Newtab: Today view — greeting, items grouped by space
- Newtab: overdue items pinned at top with warning indicator
- Newtab: click to open link, checkbox to complete

**Week 3: Navigation + Ordering**
- Newtab: left sidebar with view switcher + space list
- Newtab: Upcoming view (next 7 days, grouped by day)
- Newtab: Library view (all items grouped by space)
- Newtab: Someday items accessible via Library or space click
- Newtab: completed items collapsed section
- Drag-and-drop reordering within Today
- Space management: create, edit, delete

**Week 4: Robustness**
- Auto-archive completed items older than 30 days
- Storage size monitoring (warn at 80KB)
- Error handling for storage failures
- Empty states for all views
- Basic keyboard navigation in newtab
- Manual testing + bug fixes

### MVP-2 — "Never Forget" (Weeks 5-7)

**Week 5: Quick Notes + Recurring**
- Quick note capture
- Recurring item engine (daily/weekly/monthly)
- Auto-generate next occurrence on completion

**Week 6: Notifications + Export**
- Optional reminder time per item
- Chrome notifications via chrome.alarms API
- Settings view (name, theme)
- Data export (JSON download)

**Week 7: Onboarding + Polish**
- First-run flow
- Loading states and transitions
- Full keyboard shortcuts
- Chrome Web Store preparation
- Final testing pass

---

## Success metrics

| Metric | Target |
|--------|--------|
| Installs | 100 |
| D7 retention | 20% |
| "Would pay" signals | 5+ |
| Avg items saved/user | 10+ |

---

## Tech stack

### Core

| Layer | Choice |
|-------|--------|
| Monorepo | Turborepo + pnpm workspaces |
| Language | TypeScript 5.x (strict) |
| Framework | React 18 |
| Extension build | WXT (Vite-based, file-based entrypoints) |
| Web build | Next.js 15 (v2 placeholder) |
| Styling | Tailwind CSS 4 |
| State | Zustand + zustand-chrome-storage middleware |

### Libraries

| Need | Choice |
|------|--------|
| Drag-and-drop | @dnd-kit/core |
| Date picker | react-day-picker |
| Icons | lucide-react |
| ID generation | crypto.randomUUID() |
| Testing | Vitest + Testing Library |
| E2E | Playwright (later) |
| Linting | Biome |

### Monorepo structure

```
launchpad/
├── turbo.json
├── pnpm-workspace.yaml
├── packages/
│   ├── shared/                  # Types, storage interface, utils
│   │   └── src/
│   │       ├── types.ts
│   │       ├── storage.ts       # StorageAdapter interface
│   │       ├── store.ts         # Zustand store (takes adapter)
│   │       ├── utils.ts
│   │       └── constants.ts
│   ├── ui/                      # Shared React components
│   │   └── src/
│   │       ├── components/
│   │       └── index.ts
│   └── storage-chrome/          # Chrome storage adapter
│       └── src/
│           └── index.ts
├── apps/
│   ├── extension/               # Chrome extension (WXT)
│   │   ├── entrypoints/
│   │   │   ├── popup/
│   │   │   ├── newtab/
│   │   │   └── background.ts
│   │   └── wxt.config.ts
│   └── web/                     # Next.js (v2 placeholder)
│       └── next.config.ts
```

### Storage adapter pattern

```typescript
// packages/shared/src/storage.ts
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

---

## Future considerations (v2+)

- Web dashboard (Next.js) for full management
- Focus timer / Pomodoro integration
- Analytics and insights
- Team collaboration
- Mobile companion app
- Integrations (Notion, Linear, etc.)
- AI-powered suggestions
- Sessions (save/restore tab groups)
