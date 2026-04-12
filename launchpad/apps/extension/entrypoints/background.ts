import { ChromeStorageAdapter } from "@launchpad/storage-chrome"
import { INBOX_SPACE, DEFAULT_USER, createLaunchpadStore } from "@launchpad/shared"

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(async (details) => {
    if (details.reason === "install") {
      const adapter = new ChromeStorageAdapter()
      const existingSpaces = await adapter.getSpaces()

      if (existingSpaces.length === 0) {
        const inbox = {
          id: crypto.randomUUID(),
          ...INBOX_SPACE,
          createdAt: Date.now(),
        }
        await adapter.setSpaces([inbox])
        await adapter.setUser({ ...DEFAULT_USER })
      }
    }
  })

  chrome.runtime.onStartup.addListener(async () => {
    const adapter = new ChromeStorageAdapter()
    const store = createLaunchpadStore(adapter)
    await store.getState().hydrate()
    await store.getState().archiveOldItems()
  })
})
