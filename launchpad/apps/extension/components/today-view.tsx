import type { Item, Space } from "@launchpad/shared"
import { filterTodayItems, groupItemsBySpace, isToday } from "@launchpad/shared"
import { EmptyState } from "@launchpad/ui"
import { Sun } from "lucide-react"
import { Greeting } from "./greeting"
import { OverdueSection } from "./overdue-section"
import { SpaceItemsGroup } from "./space-items-group"
import { CompletedSection } from "./completed-section"

interface TodayViewProps {
  items: Item[]
  spaces: Space[]
  userName?: string
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
}

export const TodayView = ({ items, spaces, userName, onToggleComplete, onOpen, onReorder }: TodayViewProps) => {
  const todayItems = filterTodayItems(items)
  const todayOnlyItems = todayItems.filter(
    (i) => i.scheduledDate && isToday(i.scheduledDate)
  )
  const groups = groupItemsBySpace(todayOnlyItems, spaces)

  return (
    <div>
      <Greeting name={userName} items={items} />

      <OverdueSection
        items={items}
        spaces={spaces}
        onToggleComplete={onToggleComplete}
        onOpen={onOpen}
      />

      {groups.length === 0 && todayItems.length === 0 ? (
        <EmptyState
          icon={<Sun size={48} />}
          title="Nothing planned for today"
          description="Use Cmd+Shift+S to save items for today"
        />
      ) : (
        groups.map(({ space, items: spaceItems }) => (
          <SpaceItemsGroup
            key={space.id}
            space={space}
            items={spaceItems}
            onToggleComplete={onToggleComplete}
            onOpen={onOpen}
            showDragHandles
            onReorder={onReorder}
          />
        ))
      )}

      <CompletedSection items={items} spaces={spaces} onToggleComplete={onToggleComplete} />
    </div>
  )
}
