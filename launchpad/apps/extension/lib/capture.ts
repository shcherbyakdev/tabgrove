import { SCREENSHOT_MAX_WIDTH, SCREENSHOT_JPEG_QUALITY } from "@launchpad/shared"

export interface CaptureResult {
  screenshotId: string
  dataUrl: string
}

/**
 * Capture the full visible tab and compress.
 * Used from popup (popup stays open, captures page behind it).
 */
export const captureFullTab = async (): Promise<CaptureResult> => {
  const rawDataUrl = await chrome.tabs.captureVisibleTab(
    chrome.windows.WINDOW_ID_CURRENT,
    { format: "jpeg", quality: 90 }
  )

  // Convert → resize → compress (same pipeline as captureAndCrop but no cropping)
  const base64 = rawDataUrl.split(",")[1]
  const binaryStr = atob(base64)
  const bytes = new Uint8Array(binaryStr.length)
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i)
  }
  const blob = new Blob([bytes], { type: "image/jpeg" })
  const bitmap = await createImageBitmap(blob)

  const scale = Math.min(1, SCREENSHOT_MAX_WIDTH / bitmap.width)
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = new OffscreenCanvas(width, height)
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()

  const compressed = await canvas.convertToBlob({ type: "image/jpeg", quality: SCREENSHOT_JPEG_QUALITY })
  const arrayBuffer = await compressed.arrayBuffer()
  const compressedBytes = new Uint8Array(arrayBuffer)
  let binary = ""
  for (let i = 0; i < compressedBytes.byteLength; i++) {
    binary += String.fromCharCode(compressedBytes[i])
  }

  return {
    screenshotId: crypto.randomUUID(),
    dataUrl: `data:image/jpeg;base64,${btoa(binary)}`,
  }
}

export interface SelectionRegion {
  x: number
  y: number
  width: number
  height: number
  devicePixelRatio: number
}

/**
 * Inject a region selection overlay into the active tab.
 * The user draws a rectangle; the content script sends
 * SCREENSHOT_REGION_SELECTED or SCREENSHOT_SELECTION_CANCELLED back.
 */
export const injectSelectionOverlay = async (tabId: number): Promise<void> => {
  await chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      // Guard against double injection
      if (document.getElementById("__launchpad_screenshot_overlay")) return

      const overlay = document.createElement("div")
      overlay.id = "__launchpad_screenshot_overlay"
      Object.assign(overlay.style, {
        position: "fixed",
        inset: "0",
        zIndex: "2147483647",
        cursor: "crosshair",
        background: "rgba(0,0,0,0.2)",
      })

      const selectionBox = document.createElement("div")
      Object.assign(selectionBox.style, {
        position: "fixed",
        border: "2px solid #3B82F6",
        background: "rgba(59,130,246,0.08)",
        borderRadius: "4px",
        display: "none",
        pointerEvents: "none",
      })
      overlay.appendChild(selectionBox)

      // Instruction hint
      const hint = document.createElement("div")
      Object.assign(hint.style, {
        position: "fixed",
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        color: "white",
        fontSize: "16px",
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontWeight: "500",
        padding: "12px 24px",
        background: "rgba(0,0,0,0.7)",
        borderRadius: "8px",
        pointerEvents: "none",
        userSelect: "none",
      })
      hint.textContent = "Drag to select area \u00B7 Esc to cancel"
      overlay.appendChild(hint)

      let startX = 0
      let startY = 0
      let dragging = false

      const cleanup = () => {
        overlay.remove()
      }

      overlay.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return
        dragging = true
        startX = e.clientX
        startY = e.clientY
        hint.style.display = "none"
        selectionBox.style.display = "block"
        selectionBox.style.left = `${startX}px`
        selectionBox.style.top = `${startY}px`
        selectionBox.style.width = "0px"
        selectionBox.style.height = "0px"
      })

      overlay.addEventListener("mousemove", (e) => {
        if (!dragging) return
        const x = Math.min(startX, e.clientX)
        const y = Math.min(startY, e.clientY)
        const w = Math.abs(e.clientX - startX)
        const h = Math.abs(e.clientY - startY)
        selectionBox.style.left = `${x}px`
        selectionBox.style.top = `${y}px`
        selectionBox.style.width = `${w}px`
        selectionBox.style.height = `${h}px`
      })

      overlay.addEventListener("mouseup", (e) => {
        if (!dragging) return
        dragging = false
        const x = Math.min(startX, e.clientX)
        const y = Math.min(startY, e.clientY)
        const w = Math.abs(e.clientX - startX)
        const h = Math.abs(e.clientY - startY)

        cleanup()

        // Minimum selection size: 10x10 CSS pixels
        if (w < 10 || h < 10) {
          chrome.runtime.sendMessage({ type: "SCREENSHOT_SELECTION_CANCELLED" })
          return
        }

        chrome.runtime.sendMessage({
          type: "SCREENSHOT_REGION_SELECTED",
          region: {
            x,
            y,
            width: w,
            height: h,
            devicePixelRatio: window.devicePixelRatio,
          },
        })
      })

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          cleanup()
          chrome.runtime.sendMessage({ type: "SCREENSHOT_SELECTION_CANCELLED" })
        }
      }, { once: true })

      document.body.appendChild(overlay)
    },
  })
}

/**
 * Capture the visible tab, crop to the selected region, and compress.
 * Runs in the background service worker only.
 */
export const captureAndCrop = async (
  windowId: number | undefined,
  region: SelectionRegion
): Promise<CaptureResult> => {
  // Small delay to let the overlay cleanup render
  await new Promise((r) => setTimeout(r, 50))

  // 1. Capture visible tab as JPEG at high quality (we'll re-compress after crop)
  const rawDataUrl = await chrome.tabs.captureVisibleTab(
    windowId ?? chrome.windows.WINDOW_ID_CURRENT,
    { format: "jpeg", quality: 90 }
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

  // 3. Crop to selected region (coordinates are CSS pixels, image is in device pixels)
  const dpr = region.devicePixelRatio
  const cropX = Math.round(region.x * dpr)
  const cropY = Math.round(region.y * dpr)
  const cropW = Math.round(region.width * dpr)
  const cropH = Math.round(region.height * dpr)

  // Clamp to image bounds
  const sx = Math.max(0, Math.min(cropX, bitmap.width))
  const sy = Math.max(0, Math.min(cropY, bitmap.height))
  const sw = Math.min(cropW, bitmap.width - sx)
  const sh = Math.min(cropH, bitmap.height - sy)

  // 4. Resize: fit within SCREENSHOT_MAX_WIDTH while maintaining aspect ratio
  const scale = Math.min(1, SCREENSHOT_MAX_WIDTH / sw)
  const outW = Math.round(sw * scale)
  const outH = Math.round(sh * scale)

  const canvas = new OffscreenCanvas(outW, outH)
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, outW, outH)
  bitmap.close()

  // 5. Compress to JPEG
  const compressed = await canvas.convertToBlob({
    type: "image/jpeg",
    quality: SCREENSHOT_JPEG_QUALITY,
  })

  // 6. Blob → data URL
  const arrayBuffer = await compressed.arrayBuffer()
  const compressedBytes = new Uint8Array(arrayBuffer)
  let binary = ""
  for (let i = 0; i < compressedBytes.byteLength; i++) {
    binary += String.fromCharCode(compressedBytes[i])
  }
  const compressedDataUrl = `data:image/jpeg;base64,${btoa(binary)}`

  const screenshotId = crypto.randomUUID()
  return { screenshotId, dataUrl: compressedDataUrl }
}

/** Check if the given URL can be captured (not a restricted page) */
export const canCaptureTab = (url?: string): boolean => {
  if (!url) return false
  const restricted = ["chrome://", "chrome-extension://", "about:", "edge://", "devtools://"]
  return !restricted.some((prefix) => url.startsWith(prefix))
}
