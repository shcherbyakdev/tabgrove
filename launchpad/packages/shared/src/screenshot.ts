export interface ScreenshotStorage {
  save(id: string, dataUrl: string): Promise<void>
  get(id: string): Promise<string | null>
  delete(id: string): Promise<void>
  getUsage(): Promise<{ count: number; estimatedBytes: number }>
}

export const SCREENSHOT_MAX_WIDTH = 1600
export const SCREENSHOT_JPEG_QUALITY = 0.90
export const LOCAL_SCREENSHOT_LIMIT = 10    // chrome.storage.local cap for non-signed-in users
export const SYNCED_SCREENSHOT_LIMIT = 30   // Supabase storage — ~6MB/user at 200KB avg

// Legacy: chrome.storage.local key prefix (backward compat for existing local screenshots)
export const SCREENSHOT_STORAGE_KEY_PREFIX = "tabgrove_screenshot_"
