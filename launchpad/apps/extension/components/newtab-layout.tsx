import { useState } from "react"
import type { Item, Space, ViewType } from "@launchpad/shared"
import type { AddSpaceInput } from "@launchpad/shared"
import { Sidebar } from "./sidebar"
import { SpaceManager } from "./space-manager"
import { TodayView } from "./today-view"
import { UpcomingView } from "./upcoming-view"
import { LibraryView } from "./library-view"

interface NewtabLayoutProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  activeView: ViewType
  selectedSpaceId: string | null
  onViewChange: (view: ViewType) => void
  onSelectSpace: (id: string | null) => void
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
  onAddSpace: (input: AddSpaceInput) => Promise<void>
  onUpdateSpace: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDeleteSpace: (id: string) => Promise<void>
}

export const NewtabLayout = ({
  items,
  spaces,
  userName,
  activeView,
  selectedSpaceId,
  onViewChange,
  onSelectSpace,
  onToggleComplete,
  onOpen,
  onReorder,
  onAddSpace,
  onUpdateSpace,
  onDeleteSpace,
}: NewtabLayoutProps) => {
  const [showSpaceManager, setShowSpaceManager] = useState(false)

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar
        activeView={activeView}
        onViewChange={onViewChange}
        spaces={spaces}
        selectedSpaceId={selectedSpaceId}
        onSelectSpace={onSelectSpace}
        onManageSpaces={() => setShowSpaceManager(true)}
      />
      <main className="flex-1 overflow-y-auto p-8">
        <div className="mx-auto max-w-2xl">
          {activeView === "today" && (
            <TodayView
              items={items}
              spaces={spaces}
              userName={userName}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
              onReorder={onReorder}
            />
          )}
          {activeView === "upcoming" && (
            <UpcomingView
              items={items}
              spaces={spaces}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
            />
          )}
          {activeView === "library" && (
            <LibraryView
              items={items}
              spaces={spaces}
              selectedSpaceId={selectedSpaceId}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
            />
          )}
        </div>
      </main>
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
