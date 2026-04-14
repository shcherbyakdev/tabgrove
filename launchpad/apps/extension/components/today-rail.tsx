import { useMemo } from "react"
import { useStore } from "zustand"
import { filterTodayItems, countTodayProgress } from "@launchpad/shared"
import { Check } from "lucide-react"
import type { createLaunchpadStore } from "@launchpad/shared"

interface TodayRailProps {
  store: ReturnType<typeof createLaunchpadStore>
  onOpen: (url: string) => void
}

export const TodayRail = ({ store, onOpen }: TodayRailProps) => {
  const items = useStore(store, (s) => s.items)
  const spaces = useStore(store, (s) => s.spaces)
  const toggleComplete = useStore(store, (s) => s.toggleComplete)
  const setView = useStore(store, (s) => s.setView)

  const todayItems = useMemo(() => filterTodayItems(items), [items])
  const progress = useMemo(() => countTodayProgress(items), [items])
  // Bound "Completed today" to items actually completed during today's calendar
  // day — otherwise historical overdue completions pile up in the rail forever.
  const completedToday = useMemo(() => {
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    const startMs = startOfToday.getTime()
    return items.filter((i) => i.completed && i.completedAt && i.completedAt >= startMs)
  }, [items])

  const todayDate = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })

  const getSpaceName = (spaceId: string) => spaces.find((s) => s.id === spaceId)?.name ?? ""

  return (
    <div className="flex w-[280px] min-w-[280px] flex-col overflow-y-auto border-l border-border pl-5">
      {/* Header */}
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-sm font-bold text-text">Today</h2>
        <span className="text-xs text-text-muted">{todayDate}</span>
      </div>
      <p className="mb-4 text-xs text-text-muted">
        {progress.active} remaining · {progress.completed} done
      </p>

      {/* Progress bar — turns green at 100% */}
      {progress.total > 0 && (() => {
        const percent = (progress.completed / progress.total) * 100
        const done = percent === 100
        return (
          <div className="mb-4 flex items-center gap-2">
            <div className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-border">
              <div
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  done ? "bg-success" : "bg-accent"
                }`}
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className={`font-mono text-[10px] tabular-nums ${done ? "text-success" : "text-text-muted"}`}>
              {Math.round(percent)}%
            </span>
          </div>
        )
      })()}

      {/* Active items */}
      {todayItems.length > 0 ? (
        <div className="flex flex-col gap-2">
          {todayItems.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-2 rounded-lg border border-border bg-bg p-2.5"
            >
              <button
                onClick={() => toggleComplete(item.id)}
                className="mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border-2 border-accent"
              />
              <div className="min-w-0 flex-1">
                {item.url ? (
                  <button
                    onClick={() => onOpen(item.url!)}
                    className="block truncate text-xs font-medium text-text text-left hover:text-accent"
                  >
                    {item.title}
                  </button>
                ) : (
                  <span className="block truncate text-xs font-medium text-text">
                    {item.title}
                  </span>
                )}
                {getSpaceName(item.spaceId) && (
                  <span className="text-[10px] text-text-muted">{getSpaceName(item.spaceId)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : progress.completed > 0 ? (
        <div className="rounded-lg border border-success/30 bg-success/5 p-4 text-center">
          <div className="text-lg">🎉</div>
          <p className="mt-1 text-xs font-medium text-success">All done for today!</p>
          <p className="mt-0.5 text-[10px] text-text-muted">
            {progress.completed} item{progress.completed === 1 ? "" : "s"} completed
          </p>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border p-4 text-center">
          <p className="text-xs text-text-muted">
            Schedule your first item to see it here
          </p>
        </div>
      )}

      {/* Completed */}
      {completedToday.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs text-text-muted">Completed</p>
          <div className="flex flex-col gap-1.5">
            {completedToday.map((item) => (
              <div key={item.id} className="flex items-center gap-2 px-2.5 py-1 opacity-40">
                <div className="flex h-4 w-4 flex-shrink-0 items-center justify-center rounded bg-accent">
                  <Check className="h-2.5 w-2.5 text-white" />
                </div>
                <span className="truncate text-xs line-through">{item.title}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* See all link */}
      {progress.total > 0 && (
        <button
          onClick={() => setView("today")}
          className="mt-auto pt-4 text-xs font-medium text-accent hover:underline text-left"
        >
          See all →
        </button>
      )}
    </div>
  )
}
