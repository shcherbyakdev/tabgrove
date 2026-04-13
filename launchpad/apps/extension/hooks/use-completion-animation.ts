import { useState, useCallback, useRef, useEffect } from "react"
import type { Item } from "@launchpad/shared"

export const useCompletionAnimation = (
  items: Item[],
  onToggleComplete: (id: string) => void
) => {
  const [leavingIds, setLeavingIds] = useState<Set<string>>(new Set())
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  useEffect(() => {
    return () => { timersRef.current.forEach(clearTimeout) }
  }, [])

  const handleToggleComplete = useCallback(
    (id: string) => {
      const existing = timersRef.current.get(id)
      if (existing) {
        clearTimeout(existing)
        timersRef.current.delete(id)
        setLeavingIds((prev) => {
          const next = new Set(prev)
          next.delete(id)
          return next
        })
        return
      }

      const item = items.find((i) => i.id === id)
      if (!item) return

      if (!item.completed) {
        setLeavingIds((prev) => new Set(prev).add(id))
        const timer = setTimeout(() => {
          timersRef.current.delete(id)
          setLeavingIds((prev) => {
            const next = new Set(prev)
            next.delete(id)
            return next
          })
          onToggleComplete(id)
        }, 300)
        timersRef.current.set(id, timer)
      } else {
        onToggleComplete(id)
      }
    },
    [items, onToggleComplete]
  )

  return { leavingIds, handleToggleComplete }
}
