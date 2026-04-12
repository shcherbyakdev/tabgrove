import type { Item, Space } from "@launchpad/shared"
import { groupItemsBySpace } from "@launchpad/shared"
import { EmptyState, ItemCard } from "@launchpad/ui"
import { Library as LibraryIcon } from "lucide-react"

interface LibraryViewProps {
  items: Item[]
  spaces: Space[]
  selectedSpaceId: string | null
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
}

export const LibraryView = ({
  items,
  spaces,
  selectedSpaceId,
  onToggleComplete,
  onOpen,
}: LibraryViewProps) => {
  const filteredItems = selectedSpaceId
    ? items.filter((i) => i.spaceId === selectedSpaceId)
    : items

  const filteredSpaces = selectedSpaceId
    ? spaces.filter((s) => s.id === selectedSpaceId)
    : spaces

  const groups = groupItemsBySpace(filteredItems, filteredSpaces)

  if (groups.length === 0) {
    return (
      <EmptyState
        icon={<LibraryIcon size={48} />}
        title="Library is empty"
        description="Saved items will appear here organized by space"
      />
    )
  }

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Library</h1>
      {groups.map(({ space, items: spaceItems }) => (
        <div key={space.id} className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: space.color }} />
            <h2 className="text-sm font-semibold text-gray-700">{space.name}</h2>
            <span className="text-xs text-gray-400">({spaceItems.length})</span>
          </div>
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
        </div>
      ))}
    </div>
  )
}
