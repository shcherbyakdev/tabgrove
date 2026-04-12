import type { Space } from "@launchpad/shared"

interface SpaceBadgeProps {
  space: Space
  size?: "sm" | "md"
}

export const SpaceBadge = ({ space, size = "sm" }: SpaceBadgeProps) => {
  const sizeClasses = size === "sm" ? "text-xs px-1.5 py-0.5" : "text-sm px-2 py-1"
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${sizeClasses}`}
      style={{ backgroundColor: `${space.color}15`, color: space.color }}
    >
      {space.name}
    </span>
  )
}
