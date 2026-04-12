import type { Space, ViewType } from "@launchpad/shared"
import { Zap, CalendarDays, Library } from "lucide-react"

interface SidebarProps {
  activeView: ViewType
  onViewChange: (view: ViewType) => void
  spaces: Space[]
  selectedSpaceId: string | null
  onSelectSpace: (id: string | null) => void
  onManageSpaces: () => void
}

const viewItems: { view: ViewType; label: string; icon: typeof Zap }[] = [
  { view: "today", label: "Today", icon: Zap },
  { view: "upcoming", label: "Upcoming", icon: CalendarDays },
  { view: "library", label: "Library", icon: Library },
]

export const Sidebar = ({
  activeView,
  onViewChange,
  spaces,
  selectedSpaceId,
  onSelectSpace,
  onManageSpaces,
}: SidebarProps) => {
  const inbox = spaces.find((s) => s.isInbox)
  const others = spaces.filter((s) => !s.isInbox)
  const sortedSpaces = inbox ? [inbox, ...others] : others

  return (
    <aside className="flex w-52 shrink-0 flex-col border-r border-gray-200 bg-white p-4">
      <div className="mb-6 space-y-1">
        {viewItems.map(({ view, label, icon: Icon }) => (
          <button
            key={view}
            onClick={() => {
              onViewChange(view)
              onSelectSpace(null)
            }}
            className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              activeView === view && !selectedSpaceId
                ? "bg-blue-50 text-blue-700"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
        Spaces
      </div>
      <div className="space-y-1">
        {sortedSpaces.map((space) => (
          <button
            key={space.id}
            onClick={() => {
              onSelectSpace(selectedSpaceId === space.id ? null : space.id)
              onViewChange("library")
            }}
            className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              selectedSpaceId === space.id
                ? "bg-gray-100 text-gray-900"
                : "text-gray-600 hover:bg-gray-50"
            }`}
          >
            <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: space.color }} />
            {space.name}
          </button>
        ))}
      </div>
      <button
        onClick={onManageSpaces}
        className="mt-2 text-xs text-gray-400 hover:text-gray-600"
      >
        Manage spaces
      </button>
    </aside>
  )
}
