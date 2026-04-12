# Launchpad — Chrome Extension

> Open a tab. Know what matters today.
> Daily command center across life areas

## Tech stack

- **Runtime:** Chrome Extension Manifest V3
- **Framework:** React 18 + TypeScript 5.x
- **Build:** Vite + CRXJS
- **Styling:** Tailwind CSS
- **State:** Zustand
- **Storage:** chrome.storage.sync (100KB limit)

## Project structure

```
src/
├── popup/              # Quick capture (Cmd+Shift+S)
│   ├── index.tsx
│   ├── Popup.tsx
│   └── components/
├── newtab/             # Today view (replaces new tab)
│   ├── index.tsx
│   ├── NewTab.tsx
│   └── components/
├── background/         # Service worker
│   └── index.ts
└── shared/
    ├── types.ts        # All TypeScript interfaces
    ├── storage.ts      # Chrome storage CRUD
    ├── store.ts        # Zustand state
    └── utils.ts        # Helpers
```

## Commands

```bash
npm run dev         # Start dev server, load unpacked extension
npm run build       # Production build
npm run lint        # ESLint
npm run typecheck   # TypeScript check
npm run test        # Jest tests
```

## Data model

```typescript
interface Item {
  id: string;
  spaceId: string;
  type: 'link' | 'task' | 'note';
  title: string;
  url?: string;
  favicon?: string;
  intent?: string;
  scheduledDate?: string;          // ISO date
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
```

## Key constraints

- Storage limit: 100KB total (chrome.storage.sync)
- No backend in v1 — everything local
- Max 8 spaces (Inbox doesn't count)
- Extension must work offline

## Current phase

MVP-1: "Daily Clarity" — Foundation + capture + display + navigation

## Conventions

- Use functional React components with hooks
- Zustand for all shared state
- All storage operations go through `shared/storage.ts`
- Tailwind for styling, no CSS files
- Prefer `const` arrow functions for components

## When compacting

Preserve: current phase, completed tasks, files modified, known bugs
