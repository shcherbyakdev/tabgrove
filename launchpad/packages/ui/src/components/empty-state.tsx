import { Inbox } from "lucide-react"
import type { ReactNode } from "react"

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  /** Optional CTA rendered below the description (e.g., a button or kbd hint) */
  action?: ReactNode
}

export const EmptyState = ({ icon, title, description, action }: EmptyStateProps) => (
  <div className="flex flex-1 flex-col items-center justify-center text-center">
    <div className="glitch-icon mb-4 text-text-muted/60">
      {icon ?? <Inbox size={48} strokeWidth={1} />}
    </div>
    <h3 className="text-sm font-medium text-text-secondary">{title}</h3>
    {description && (
      <p className="mt-1.5 text-xs text-text-muted">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
)
