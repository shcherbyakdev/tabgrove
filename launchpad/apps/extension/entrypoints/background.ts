import { INBOX_SPACE, DEFAULT_USER, createLaunchpadStore } from "@launchpad/shared"
import { chromeAdapter, restoreSession } from "../lib/auth"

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

  chrome.runtime.onStartup.addListener(async () => {
    const store = createLaunchpadStore(chromeAdapter)
    await store.getState().hydrate()
    await restoreSession(store)
    await store.getState().archiveOldItems()
  })
})
