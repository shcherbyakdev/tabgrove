export interface ScreenshotStorage {
  save(id: string, dataUrl: string): Promise<void>
  get(id: string): Promise<string | null>
  delete(id: string): Promise<void>
  getUsage(): Promise<{ count: number; estimatedBytes: number }>
}

export const SCREENSHOT_MAX_WIDTH = 1600
export const SCREENSHOT_JPEG_QUALITY = 0.90
export const SCREENSHOT_FREE_TIER_LIMIT = 10
export const SCREENSHOT_PAID_TIER_LIMIT = 500

// Legacy: chrome.storage.local key prefix (backward compat for existing local screenshots)
export const SCREENSHOT_STORAGE_KEY_PREFIX = "launchpad_screenshot_"
