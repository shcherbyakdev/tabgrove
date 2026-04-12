import { useState } from "react"
import type { Item, Space } from "@launchpad/shared"
import type { AddSpaceInput } from "@launchpad/shared"
import { EmptyState, ItemCard } from "@launchpad/ui"
import { Library as LibraryIcon, ArrowLeft, Plus, Settings } from "lucide-react"
import { SpaceManager } from "./space-manager"

interface LibraryViewProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onAddSpace: (input: AddSpaceInput) => Promise<void>
  onUpdateSpace: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDeleteSpace: (id: string) => Promise<void>
  onReorder: (orderedIds: string[]) => void
  onClearCompleted: () => void
  onDeleteItem: (id: string) => void
  onUpdateItem: (id: string, updates: Partial<Pick<Item, "title" | "url" | "intent" | "scheduledDate" | "spaceId" | "type">>) => void
}

export const LibraryView = ({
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
}: LibraryViewProps) => {
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null)
  const [showSpaceManager, setShowSpaceManager] = useState(false)

  const selectedSpace = spaces.find((s) => s.id === selectedSpaceId)

  if (selectedSpace) {
    const spaceItems = items.filter((i) => i.spaceId === selectedSpace.id && !i.completed)
    const completedItems = items.filter((i) => i.spaceId === selectedSpace.id && i.completed)

    return (
      <div>
        <button
          onClick={() => setSelectedSpaceId(null)}
          className="mb-6 flex items-center gap-2 text-sm text-text-muted transition-colors duration-150 hover:text-text"
        >
          <ArrowLeft size={14} />
          Back to Library
        </button>
        <div className="mb-8 flex items-center gap-3">
          <div className="h-3 w-3 rounded-full" style={{ backgroundColor: selectedSpace.color }} />
          <h1 className="font-display text-3xl font-bold tracking-tight text-text">{selectedSpace.name}</h1>
          <span className="font-mono text-sm text-text-muted">{spaceItems.length} items</span>
        </div>
        {spaceItems.length === 0 && completedItems.length === 0 ? (
          <EmptyState
            icon={<LibraryIcon size={48} strokeWidth={1} />}
            title="No items yet"
            description="Use Cmd+Shift+S to save items to this space"
          />
        ) : (
          <>
            <div className="space-y-2">
              {spaceItems.map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  onToggleComplete={onToggleComplete}
                  onOpen={onOpen}
                />
              ))}
            </div>
            {completedItems.length > 0 && (
              <div className="mt-6 border-t border-border pt-4">
                <p className="mb-3 text-xs font-medium text-text-muted">Completed ({completedItems.length})</p>
                <div className="space-y-2">
                  {completedItems.map((item) => (
                    <ItemCard
                      key={item.id}
                      item={item}
                      onToggleComplete={onToggleComplete}
                      onOpen={onOpen}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    )
  }

  const inbox = spaces.find((s) => s.isInbox)
  const others = spaces.filter((s) => !s.isInbox)
  const sortedSpaces = inbox ? [inbox, ...others] : others

  return (
    <div>
      <div className="mb-8 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold tracking-tight text-text">Library</h1>
        <button
          onClick={() => setShowSpaceManager(true)}
          className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm text-text-muted transition-colors duration-150 hover:bg-elevated hover:text-text-secondary"
        >
          <Settings size={14} />
          Manage
        </button>
      </div>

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
