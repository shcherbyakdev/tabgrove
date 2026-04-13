import type { ScreenshotStorage } from "@launchpad/shared"
import { SCREENSHOT_STORAGE_KEY_PREFIX } from "@launchpad/shared"

// Local storage cap — kept conservative since chrome.storage.local is ~5MB
const LOCAL_SCREENSHOT_MAX_COUNT = 30

export class ChromeScreenshotStorage implements ScreenshotStorage {
  private keyFor(id: string): string {
    return `${SCREENSHOT_STORAGE_KEY_PREFIX}${id}`
  }

  async save(id: string, dataUrl: string): Promise<void> {
    const { count } = await this.getUsage()
    if (count >= LOCAL_SCREENSHOT_MAX_COUNT) {
      throw new Error(`Screenshot limit reached (${LOCAL_SCREENSHOT_MAX_COUNT})`)
    }
    await chrome.storage.local.set({ [this.keyFor(id)]: dataUrl })
  }

  async get(id: string): Promise<string | null> {
    const result = await chrome.storage.local.get([this.keyFor(id)])
    return (result[this.keyFor(id)] as string) ?? null
  }

  async delete(id: string): Promise<void> {
    await chrome.storage.local.remove([this.keyFor(id)])
  }

  async getUsage(): Promise<{ count: number; estimatedBytes: number }> {
    const all = await chrome.storage.local.get(null)
    const screenshotKeys = Object.keys(all).filter((k) =>
      k.startsWith(SCREENSHOT_STORAGE_KEY_PREFIX)
    )
    let estimatedBytes = 0
    for (const key of screenshotKeys) {
      const val = all[key]
      if (typeof val === "string") estimatedBytes += val.length
    }
    return { count: screenshotKeys.length, estimatedBytes }
  }

  async removeOrphans(activeScreenshotIds: Set<string>): Promise<number> {
    const all = await chrome.storage.local.get(null)
    const orphanKeys = Object.keys(all)
      .filter((k) => k.startsWith(SCREENSHOT_STORAGE_KEY_PREFIX))
      .filter((k) => {
        const id = k.slice(SCREENSHOT_STORAGE_KEY_PREFIX.length)
        return !activeScreenshotIds.has(id)
      })
    if (orphanKeys.length > 0) {
      await chrome.storage.local.remove(orphanKeys)
    }
    return orphanKeys.length
  }
}
