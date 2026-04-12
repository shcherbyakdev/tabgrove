import type { Item, Space } from "@launchpad/shared"
import { isOverdue } from "@launchpad/shared"
import { ItemCard } from "@launchpad/ui"
import { AlertTriangle } from "lucide-react"

interface OverdueSectionProps {
  items: Item[]
  spaces: Space[]
  onToggleComplete: (id: string) => void
  onOpen: (url: string) => void
}

export const OverdueSection = ({ items, spaces, onToggleComplete, onOpen }: OverdueSectionProps) => {
  const overdueItems = items
    .filter((i) => !i.completed && i.scheduledDate && isOverdue(i.scheduledDate))
    .sort((a, b) => a.scheduledDate!.localeCompare(b.scheduledDate!))

  if (overdueItems.length === 0) return null

  return (
    <div className="mb-8">
      <div className="mb-3 flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-widest text-danger">
        <AlertTriangle size={14} />
        Overdue
      </div>
      <div className="space-y-2">
        {overdueItems.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            space={spaces.find((s) => s.id === item.spaceId)}
            onToggleComplete={onToggleComplete}
            onOpen={onOpen}
            showOverdueIndicator
          />
        ))}
      </div>
    </div>
  )
}
