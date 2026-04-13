# Multi-Screenshot Per Link

> Add support for up to 5 screenshots per link item, with small thumbnail previews in the popup form and a gallery preview modal.

## Requirements

- Max 5 screenshots per link item
- Popup form shows thumbnails in a horizontal row (64×48px) with "+" button to add more
- Capture via: screen capture button (region/full page) + clipboard paste (Ctrl+V / Cmd+V)
- Click thumbnail → gallery preview modal with left/right navigation
- Delete individual screenshots from either thumbnail row or gallery modal
- New tab cards unchanged — camera icon behavior stays the same
- Existing tier limits (10 free / 500 paid total) unchanged; per-item cap of 5 enforced in UI

## Data Model

### Item type (`packages/shared/src/types.ts`)

Remove `screenshotId?: string`. Add:

```typescript
screenshotIds?: string[];  // max 5, ordered by capture time
```

### Supabase column

- New column: `screenshot_ids text[]` (Postgres native array, not jsonb)
- PostgREST serializes `text[]` as JSON array automatically

### Storage

Each screenshot remains an individual file in Supabase bucket at `{userId}/{screenshotId}.jpg`. No change to `ScreenshotStorage` interface.

### Quota

Tier limits (10/500 total) enforced at two layers:
1. **UI layer**: hide capture button at per-item cap (5) or when tier limit reached
2. **Background worker**: call `getUsage()` before each `UPLOAD_SCREENSHOT` and reject if quota exceeded — this is the source of truth, UI is just a first layer

## Capture Flow & Popup Form

### Capture button

- Always visible while `screenshotIds.length < 5`
- Shows counter next to label: "3 screenshots" (shows "4 of 5" and "5 of 5" only near the cap)
- Each click triggers existing capture flow (region select / full page)
- On return, new screenshot appended to the array, thumbnail added to the row
- At 5 screenshots, capture button and "+" both hidden

### Clipboard paste

- Listen for `paste` event on the popup form
- On paste: extract image from clipboard, validate type, compress to JPEG using existing `SCREENSHOT_MAX_WIDTH` / `SCREENSHOT_JPEG_QUALITY` constants, generate UUID, append to array
- Same max-5 cap applies
- No drag-and-drop — popup is too narrow (400-600px) and closes on outside click, making cross-window drag impractical

### Thumbnail row

- Horizontal row of 64×48px thumbnails with 6px gap
- Each thumbnail: rounded corners, X button overlay (top-right) for delete
- Dashed "+" button at end triggers capture (same as main Screenshot button)
- Click thumbnail → opens gallery preview modal at that index
- Order matches capture order (new screenshots append)

### Upload timing

- Screenshots held as data URLs in component state until form submit
- On submit, all un-uploaded screenshots get `UPLOAD_SCREENSHOT` messages to background worker
- Background worker uploads sequentially, checking quota before each upload
- On partial failure: save item with the successfully uploaded IDs, show inline error on the popup form listing which screenshots failed, with a "retry" button for the failed ones
- Item saved with the full `screenshotIds` array (successful uploads only)

## Gallery Preview Modal

Extends existing `ScreenshotPreviewModal`:

- Opens at the index of the clicked thumbnail
- Left/right arrows on the sides for navigation (mouse click + keyboard arrows)
- Counter at top: "2 / 3" showing current position
- Delete button removes current screenshot — advances to next (or previous if deleting last). If only screenshot, modal closes
- Close with X button or Escape key (must `stopPropagation` to prevent popup from also closing)
- Image display: `max-height: 75vh, object-contain` (unchanged)

## Store & Cleanup

### `addItem` (`store.ts`)

`AddItemInput` accepts `screenshotIds?: string[]` instead of `screenshotId`.

### `updateItem` (`store.ts`)

- Allowed fields include `screenshotIds` instead of `screenshotId`
- **Orphan diffing**: compare `oldItem.screenshotIds` with `newItem.screenshotIds`. IDs present in old but absent in new get `screenshotStorage.delete(id)` calls (best-effort, non-blocking)

### `deleteItem` (`store.ts`)

Loop over `item.screenshotIds ?? []`, delete each from Supabase (currently does single delete).

### `archiveOldItems` (`store.ts`)

Same loop pattern — iterate array, delete each.

### `clearCompleted` (`store.ts`)

Same loop pattern — iterate array, delete each.

## Hook & Caching

### New `useScreenshots` hook

- Signature: `useScreenshots(ids: string[]) → Map<string, string | null>`
- Single `IntersectionObserver` per card (not one per screenshot)
- When visible, fetches signed URLs for all IDs in parallel via `Promise.all`
- Same caching strategy: 50-minute TTL per signed URL in shared map
- On error (403 expired), refetch that specific URL only

### Card component (`ItemCardWithScreenshot`)

- Shows camera icon when `screenshotIds?.length > 0` — no need to preload all URLs
- Passes full `screenshotIds` array to preview modal on camera icon click
- Modal uses `useScreenshots` to load URLs on demand as user navigates

### Popup form

- Uses data URLs directly (not yet uploaded) — no hook needed

## Migration & Backward Compatibility

### Phase 1 — Add column, backfill

1. Add `screenshot_ids text[]` column to Supabase items table
2. Backfill: `UPDATE items SET screenshot_ids = ARRAY[screenshot_id] WHERE screenshot_id IS NOT NULL`
3. `rowToItem` mapper: read `screenshot_ids` first, fall back to wrapping `screenshot_id` in array if only old column populated
4. `itemToRow` mapper: write to `screenshot_ids` only

### Phase 2 — Drop old column (later release)

1. Remove `screenshot_id` column from DB
2. Remove fallback logic from mapper

### Chrome storage adapter

If reads item with old `screenshotId: string`, normalize to `screenshotIds: [string]` on hydration and write the normalized form back to sync storage so subsequent hydrations don't repeat the migration. New writes always use array form.

### No breaking change

Items with one screenshot continue to work. Items with no screenshots have `screenshotIds` undefined or empty array — both handled by `?? []` throughout.

## Files to Modify

| File | Change |
|---|---|
| `packages/shared/src/types.ts` | `screenshotId → screenshotIds?: string[]` |
| `packages/shared/src/store.ts` | `AddItemInput`, `updateItem` signature (remove `screenshotId`, add `screenshotIds`) + orphan diffing, 4 cleanup sites |
| `packages/storage-supabase/src/mappers.ts` | `ItemRow` interface + `screenshot_ids`, both mapper functions + fallback |
| `packages/storage-chrome/src/index.ts` | Hydration normalization for old format |
| `apps/extension/hooks/use-screenshot.ts` | New `useScreenshots` hook |
| `apps/extension/lib/screenshot-context.ts` | Update context to support array of IDs |
| `apps/extension/components/popup-form.tsx` | Thumbnail row, multi-capture, clipboard paste |
| `apps/extension/components/screenshot-crop.tsx` | Minor — called per-screenshot, no structural change |
| `apps/extension/components/screenshot-preview-modal.tsx` | Gallery navigation (arrows, counter, index-based delete) |
| `apps/extension/components/item-card-with-screenshot.tsx` | Pass `screenshotIds` array, update `onUpdateItem` type |
| `apps/extension/entrypoints/background.ts` | Handle sequential upload of multiple screenshots on submit, quota check before each upload |

## Risks

- **Store cleanup sites**: 4 locations must be updated from single-delete to array-loop. Missing any one leaks files in Supabase with no user-visible signal.
- **Storage budget**: 5 UUIDs per item adds ~200 bytes. Only a concern for power users with 100+ items all maxed — unlikely but worth monitoring.
- **Upload failure mid-batch**: If 3 of 5 uploads succeed and 2 fail, save the item with the 3 successful IDs. Show inline error on popup form with retry for failed screenshots.
- **Escape key propagation**: Gallery modal Escape must `stopPropagation` to avoid also closing the popup.
