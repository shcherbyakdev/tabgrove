import type { Space } from "@launchpad/shared"

interface SpaceSelectorProps {
  spaces: Space[]
  value: string
  onChange: (spaceId: string) => void
}

export const SpaceSelector = ({ spaces, value, onChange }: SpaceSelectorProps) => {
  const inbox = spaces.find((s) => s.isInbox)
  const others = spaces.filter((s) => !s.isInbox)
  const sorted = inbox ? [inbox, ...others] : others

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full appearance-none rounded-md border border-border bg-surface px-3 py-2 text-sm text-text transition-colors duration-150 focus:border-accent focus:outline-none"
    >
      {sorted.map((space) => (
        <option key={space.id} value={space.id}>
          {space.name}
        </option>
      ))}
    </select>
  )
}
