import { SCREENSHOT_MAX_WIDTH, SCREENSHOT_JPEG_QUALITY } from "@launchpad/shared"

export interface CaptureResult {
  screenshotId: string
  dataUrl: string
}

/**
 * Capture the visible tab and compress to a small JPEG thumbnail.
 * Runs in the background service worker only.
 */
export const captureAndCompress = async (windowId?: number): Promise<CaptureResult> => {
  // 1. Capture visible tab as JPEG
  const rawDataUrl = await chrome.tabs.captureVisibleTab(
    windowId ?? chrome.windows.WINDOW_ID_CURRENT,
    { format: "jpeg", quality: 60 }
  )

  // 2. Convert data URL → Blob → ImageBitmap
  const base64 = rawDataUrl.split(",")[1]
  const binaryStr = atob(base64)
  const bytes = new Uint8Array(binaryStr.length)
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i)
  }
  const blob = new Blob([bytes], { type: "image/jpeg" })
  const bitmap = await createImageBitmap(blob)

  // 3. Resize with OffscreenCanvas
  const scale = Math.min(1, SCREENSHOT_MAX_WIDTH / bitmap.width)
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  // 4. Compress to JPEG blob
  const compressed = await canvas.convertToBlob({
    type: "image/jpeg",
    quality: SCREENSHOT_JPEG_QUALITY,
  })

  // 5. Blob → data URL (no FileReader in service workers)
  const arrayBuffer = await compressed.arrayBuffer()
  const compressedBytes = new Uint8Array(arrayBuffer)
  let binary = ""
  for (let i = 0; i < compressedBytes.byteLength; i++) {
    binary += String.fromCharCode(compressedBytes[i])
  }
  const compressedDataUrl = `data:image/jpeg;base64,${btoa(binary)}`

  // 6. Generate ID
  const screenshotId = crypto.randomUUID()

  return { screenshotId, dataUrl: compressedDataUrl }
}

/** Check if the given URL can be captured (not a restricted page) */
export const canCaptureTab = (url?: string): boolean => {
  if (!url) return false
  const restricted = ["chrome://", "chrome-extension://", "about:", "edge://", "devtools://"]
  return !restricted.some((prefix) => url.startsWith(prefix))
}
