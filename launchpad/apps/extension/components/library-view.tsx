import { useState, memo, useMemo, useEffect, useRef } from "react"
import { flushSync } from "react-dom"
import type { Item, Space } from "@launchpad/shared"
import type { AddSpaceInput } from "@launchpad/shared"
import { EmptyState, ItemCard } from "@launchpad/ui"
import { Library as LibraryIcon, ArrowLeft, Search, Settings, X } from "lucide-react"
import { SpaceManager } from "./space-manager"
import { SortableItemList } from "./sortable-item-list"
import { CompletedSection } from "./completed-section"
import { PopupShortcutHint } from "./popup-shortcut-hint"
import { useCompletionAnimation } from "../hooks/use-completion-animation"

const matchesQuery = (item: Item, q: string): boolean => {
  const lower = q.toLowerCase()
  return (
    item.title.toLowerCase().includes(lower) ||
    (item.intent?.toLowerCase().includes(lower) ?? false) ||
    (item.url?.toLowerCase().includes(lower) ?? false)
  )
}

interface SpaceDetailViewProps {
  items: Item[]
  spaces: Space[]
  selectedSpace: Space
  onBack: () => void
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
  onClearCompleted: (spaceId?: string) => void
  onDeleteItem: (id: string) => void
  onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
}

const SpaceDetailView = ({
  items,
  spaces,
  selectedSpace,
  onBack,
  onToggleComplete,
  onOpen,
  onReorder,
  onClearCompleted,
  onDeleteItem,
  onUpdateItem,
}: SpaceDetailViewProps) => {
  const spaceItems = items.filter((i) => i.spaceId === selectedSpace.id && !i.completed)
  const completedItems = items.filter((i) => i.spaceId === selectedSpace.id && i.completed)
  const { leavingIds, handleToggleComplete } = useCompletionAnimation(items, onToggleComplete)

  return (
    <div>
      <button
        onClick={onBack}
        className="mb-6 flex items-center gap-2 text-sm text-text-muted transition-colors duration-150 hover:text-text"
      >
        <ArrowLeft size={14} />
        Back to Library
      </button>
      <div className="mb-8 flex items-center gap-3">
        <div className="h-3 w-3 rounded-full" style={{ backgroundColor: selectedSpace.color }} />
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">{selectedSpace.name}</h1>
        <span className="font-mono text-sm text-text-muted">
          {spaceItems.length} active{completedItems.length > 0 ? ` · ${completedItems.length} done` : ""}
        </span>
      </div>
      {spaceItems.length === 0 ? (
        <EmptyState
          icon={<LibraryIcon size={48} strokeWidth={1} />}
          title="No items yet"
          description="Save items to this space from the popup"
          action={<PopupShortcutHint />}
        />
      ) : (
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
      )}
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
    </div>
  )
}

interface LibraryViewProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onAddSpace: (input: AddSpaceInput) => Promise<void>
  onUpdateSpace: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDeleteSpace: (id: string) => Promise<void>
  onReorder: (orderedIds: string[]) => void
  onClearCompleted: (spaceId?: string) => void
  onDeleteItem: (id: string) => void
  onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
  /** Increments when an external signal (e.g., "/" shortcut from home) requests search focus */
  searchFocusNonce?: number
}

const LibraryViewInner = ({
  items,
  spaces,
  onToggleComplete,
  onOpen,
  onAddSpace,
  onUpdateSpace,
  onDeleteSpace,
  onReorder,
  onClearCompleted,
  onDeleteItem,
  onUpdateItem,
  searchFocusNonce = 0,
}: LibraryViewProps) => {
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null)
  const [showSpaceManager, setShowSpaceManager] = useState(false)
  const [query, setQuery] = useState("")
  const searchInputRef = useRef<HTMLInputElement>(null)
  // Initialise to a sentinel one below the current nonce so the effect fires
  // on first mount too — this is the primary use case when "/" is pressed
  // from the home view and LibraryView enters the tree for the first time.
  const lastSeenFocusNonce = useRef(searchFocusNonce - 1)

  // When the nonce increments (external focus request), drill out of any
  // space detail and focus the search input.
  useEffect(() => {
    if (searchFocusNonce !== lastSeenFocusNonce.current) {
      lastSeenFocusNonce.current = searchFocusNonce
      // flushSync commits the selectedSpaceId change before returning, so the
      // main library view (with SearchBar) is in the DOM and the input ref is
      // attached by the time we call .focus() — no rAF timing gymnastics.
      flushSync(() => setSelectedSpaceId(null))
      searchInputRef.current?.focus()
    }
  }, [searchFocusNonce])

  const selectedSpace = spaces.find((s) => s.id === selectedSpaceId)
  const trimmedQuery = query.trim()

  // Search filters across the whole library and takes precedence over space drill-down
  const searchResults = useMemo(() => {
    if (!trimmedQuery) return []
    return items.filter((item) => matchesQuery(item, trimmedQuery))
  }, [items, trimmedQuery])

  if (trimmedQuery) {
    return (
      <div>
        <div className="mb-6 flex items-center gap-3">
          <h1 className="font-display text-3xl font-bold tracking-tight text-text">Search</h1>
          <span className="font-mono text-sm text-text-muted">
            {searchResults.length} result{searchResults.length === 1 ? "" : "s"}
          </span>
        </div>
        <SearchBar query={query} onChange={setQuery} inputRef={searchInputRef} />
        {searchResults.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              icon={<Search size={48} strokeWidth={1} />}
              title="No matches"
              description={`Nothing matches "${trimmedQuery}". Try a shorter query.`}
            />
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {searchResults.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                space={spaces.find((s) => s.id === item.spaceId)}
                onToggleComplete={onToggleComplete}
                onOpen={onOpen}
                onDelete={onDeleteItem}
                onUpdateItem={onUpdateItem}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  if (selectedSpace) {
    return (
      <SpaceDetailView
        items={items}
        spaces={spaces}
        selectedSpace={selectedSpace}
        onBack={() => setSelectedSpaceId(null)}
        onToggleComplete={onToggleComplete}
        onOpen={onOpen}
        onReorder={onReorder}
        onClearCompleted={onClearCompleted}
        onDeleteItem={onDeleteItem}
        onUpdateItem={onUpdateItem}
      />
    )
  }

  const inbox = spaces.find((s) => s.isInbox)
  const others = spaces.filter((s) => !s.isInbox)
  const sortedSpaces = inbox ? [inbox, ...others] : others

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">Library</h1>
        <button
          onClick={() => setShowSpaceManager(true)}
          className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-text-muted transition-colors duration-150 hover:bg-elevated hover:text-text-secondary"
        >
          <Settings size={14} />
          Manage
        </button>
      </div>

      <SearchBar query={query} onChange={setQuery} className="mb-6" inputRef={searchInputRef} />

      {sortedSpaces.length === 0 ? (
        <EmptyState
          icon={<LibraryIcon size={48} strokeWidth={1} />}
          title="No spaces yet"
          description="Create a space to organize your items"
        />
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {sortedSpaces.map((space) => {
            const spaceItems = items.filter((i) => i.spaceId === space.id && !i.completed)
            const completedCount = items.filter((i) => i.spaceId === space.id && i.completed).length

            return (
              <button
                key={space.id}
                onClick={() => setSelectedSpaceId(space.id)}
                className="group flex flex-col rounded-xl border border-border bg-surface p-5 text-left transition-all duration-150 hover:-translate-y-px hover:border-border-hover hover:shadow-lg hover:shadow-black/10"
              >
                <div className="mb-1 h-1 w-10 rounded-full" style={{ backgroundColor: space.color }} />
                <h3 className="mt-3 font-display text-sm font-semibold text-text">{space.name}</h3>
                <p className="mt-1 font-mono text-xs text-text-muted">
                  {spaceItems.length} active{completedCount > 0 ? ` · ${completedCount} done` : ""}
                </p>
                {spaceItems.length > 0 && (
                  <div className="mt-4 space-y-1.5">
                    {spaceItems.slice(0, 3).map((item) => (
                      <p key={item.id} className="truncate text-xs text-text-secondary">
                        {item.title}
                      </p>
                    ))}
                    {spaceItems.length > 3 && (
                      <p className="text-xs text-text-muted">+{spaceItems.length - 3} more</p>
                    )}
                  </div>
                )}
              </button>
            )
          })}
        </div>
      )}

      {showSpaceManager && (
        <SpaceManager
          spaces={spaces}
          onAdd={onAddSpace}
          onUpdate={onUpdateSpace}
          onDelete={onDeleteSpace}
          onClose={() => setShowSpaceManager(false)}
        />
      )}
    </div>
  )
}

export const LibraryView = memo(LibraryViewInner)

const SearchBar = ({
  query,
  onChange,
  className = "",
  inputRef,
}: {
  query: string
  onChange: (q: string) => void
  className?: string
  inputRef?: React.Ref<HTMLInputElement>
}) => (
  <div className={`relative ${className}`}>
    <Search
      size={16}
      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
    />
    <input
      ref={inputRef}
      type="search"
      value={query}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Search items by title, note, or URL..."
      aria-label="Search items"
      className="w-full rounded-lg border border-border bg-surface py-2.5 pl-10 pr-10 text-sm text-text placeholder:text-text-muted transition-colors duration-150 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
    />
    {query && (
      <button
        type="button"
        onClick={() => onChange("")}
        aria-label="Clear search"
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-text-muted transition-colors hover:bg-elevated hover:text-text"
      >
        <X size={14} />
      </button>
    )}
  </div>
)
