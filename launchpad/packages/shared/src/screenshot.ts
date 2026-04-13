export interface ScreenshotStorage {
  save(id: string, dataUrl: string): Promise<void>
  get(id: string): Promise<string | null>
  delete(id: string): Promise<void>
  getUsage(): Promise<{ count: number; estimatedBytes: number }>
}

export const SCREENSHOT_MAX_WIDTH = 800
export const SCREENSHOT_JPEG_QUALITY = 0.82
export const SCREENSHOT_MAX_COUNT = 30
export const SCREENSHOT_STORAGE_KEY_PREFIX = "launchpad_screenshot_"
