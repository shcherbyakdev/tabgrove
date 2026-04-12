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
  const selected = spaces.find((s) => s.id === value)

  return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-surface px-3 py-2.5 transition-colors duration-150 hover:border-border-hover focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30">
      {selected && (
        <div
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: selected.color }}
        />
      )}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="hide-select-arrow min-w-0 flex-1 cursor-pointer bg-transparent text-sm text-text outline-none"
      >
        {sorted.map((space) => (
          <option key={space.id} value={space.id}>
            {space.name}
          </option>
        ))}
      </select>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-text-muted">
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </label>
  )
}
