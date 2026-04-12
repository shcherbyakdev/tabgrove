import { INBOX_SPACE, DEFAULT_USER, ARCHIVE_AFTER_DAYS } from "@launchpad/shared"
import type { Item } from "@launchpad/shared"
import { chromeAdapter } from "../lib/auth"

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === "install") {
      const existingSpaces = await chromeAdapter.getSpaces()

      if (existingSpaces.length === 0) {
        const inbox = {
          id: crypto.randomUUID(),
          ...INBOX_SPACE,
          createdAt: Date.now(),
        }
        await chromeAdapter.setSpaces([inbox])
        await chromeAdapter.setUser({ ...DEFAULT_USER })
      }
    }
  })

  // Archive old completed items on Chrome startup
  chrome.runtime.onStartup.addListener(async () => {
    const items = await chromeAdapter.getItems()
    const cutoff = Date.now() - ARCHIVE_AFTER_DAYS * 24 * 60 * 60 * 1000
    const remaining = items.filter(
      (item: Item) => !(item.completed && item.completedAt && item.completedAt < cutoff)
    )
    if (remaining.length !== items.length) {
      await chromeAdapter.setItems(remaining)
    }
  })
})
