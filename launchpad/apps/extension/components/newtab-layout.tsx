import { useState, useEffect } from "react"
import type { Item, Space, ViewType } from "@launchpad/shared"
import type { AddSpaceInput } from "@launchpad/shared"
import { Sidebar } from "./sidebar"
import type { SidebarMode } from "./sidebar"
import { TodayView } from "./today-view"
import { UpcomingView } from "./upcoming-view"
import { LibraryView } from "./library-view"

interface NewtabLayoutProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  activeView: ViewType
  onViewChange: (view: ViewType) => void
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
  onAddSpace: (input: AddSpaceInput) => Promise<void>
  onUpdateSpace: (id: string, updates: Partial<Pick<Space, "name" | "color" | "icon">>) => Promise<void>
  onDeleteSpace: (id: string) => Promise<void>
}

const loadSidebarMode = (): SidebarMode => {
  try {
    const stored = localStorage.getItem("launchpad-sidebar-mode")
    if (stored === "expanded" || stored === "collapsed" || stored === "hover") return stored
  } catch {}
  return "hover"
}

export const NewtabLayout = ({
  items,
  spaces,
  userName,
  activeView,
  onViewChange,
  onToggleComplete,
  onOpen,
  onReorder,
  onAddSpace,
  onUpdateSpace,
  onDeleteSpace,
}: NewtabLayoutProps) => {
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(loadSidebarMode)

  useEffect(() => {
    try { localStorage.setItem("launchpad-sidebar-mode", sidebarMode) } catch {}
  }, [sidebarMode])

  return (
    <div className="flex min-h-screen bg-bg">
      <Sidebar
        activeView={activeView}
        onViewChange={onViewChange}
        mode={sidebarMode}
        onModeChange={setSidebarMode}
      />
      <main className="ml-14 flex flex-1 flex-col overflow-y-auto p-8">
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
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
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
              onAddSpace={onAddSpace}
              onUpdateSpace={onUpdateSpace}
              onDeleteSpace={onDeleteSpace}
            />
          )}
        </div>
      </main>
    </div>
  )
}
