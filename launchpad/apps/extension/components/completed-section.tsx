import { useState } from "react"
import type { Item, Space } from "@launchpad/shared"
import { ItemCard } from "@launchpad/ui"
import { ChevronRight, ChevronDown, CheckCircle2 } from "lucide-react"

interface CompletedSectionProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
}

export const CompletedSection = ({ items, spaces, onToggleComplete }: CompletedSectionProps) => {
  const [expanded, setExpanded] = useState(false)
  const completedItems = items.filter((i) => i.completed)

  if (completedItems.length === 0) return null

  return (
    <div className="mt-6 border-t border-gray-200 pt-4">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-gray-700"
      >
        {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <CheckCircle2 size={16} className="text-green-500" />
        Completed ({completedItems.length})
      </button>
      {expanded && (
        <div className="mt-3 space-y-2">
          {completedItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              space={spaces.find((s) => s.id === item.spaceId)}
              onToggleComplete={onToggleComplete}
              onOpen={() => {}}
            />
          ))}
        </div>
      )}
    </div>
  )
}
