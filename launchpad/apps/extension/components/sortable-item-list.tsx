import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import type { Item, Space } from "@launchpad/shared"
import { ItemCardWithScreenshot } from "./item-card-with-screenshot"

interface SortableItemProps {
  item: Item
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  isLeaving?: boolean
  onDelete?: (id: string) => void
  onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent">>) => void
}

const SortableItem = ({ item, space, onToggleComplete, onOpen, isLeaving, onDelete, onUpdateItem }: SortableItemProps) => {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <div ref={setNodeRef} style={style} {...attributes} className={`transition-all duration-300 ${isLeaving ? "translate-x-full opacity-0" : ""}`}>
      <ItemCardWithScreenshot
        item={item}
        space={space}
        onToggleComplete={onToggleComplete}
        onOpen={onOpen}
        showDragHandle
        dragListeners={listeners}
        onDelete={onDelete}
        onUpdateItem={onUpdateItem}
      />
    </div>
  )
}

interface SortableItemListProps {
  items: Item[]
  space?: Space
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
  onReorder: (orderedIds: string[]) => void
  leavingIds?: Set<string>
  onDelete?: (id: string) => void
  onUpdateItem?: (id: string, updates: Partial<Pick<Item, "title" | "intent">>) => void
}

export const SortableItemList = ({
  items,
  space,
  onToggleComplete,
  onOpen,
  onReorder,
  leavingIds,
  onDelete,
  onUpdateItem,
}: SortableItemListProps) => {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder)

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const oldIndex = sorted.findIndex((i) => i.id === active.id)
    const newIndex = sorted.findIndex((i) => i.id === over.id)

    const newOrder = [...sorted]
    const [moved] = newOrder.splice(oldIndex, 1)
    newOrder.splice(newIndex, 0, moved)

    onReorder(newOrder.map((i) => i.id))
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={sorted.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2">
          {sorted.map((item) => (
            <SortableItem
              key={item.id}
              item={item}
              space={space}
              onToggleComplete={onToggleComplete}
              onOpen={onOpen}
              isLeaving={leavingIds?.has(item.id)}
              onDelete={onDelete}
              onUpdateItem={onUpdateItem}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  )
}
