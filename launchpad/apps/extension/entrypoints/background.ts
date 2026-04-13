import { INBOX_SPACE, DEFAULT_USER } from "@launchpad/shared"
import { ChromeScreenshotStorage } from "@launchpad/storage-chrome"
import { chromeAdapter } from "../lib/auth"
import { captureAndCompress } from "../lib/capture"

const screenshotStorage = new ChromeScreenshotStorage()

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

    // Register context menu on install and update
    chrome.contextMenus.create({
      id: "save-with-screenshot",
      title: "Save to Launchpad with screenshot",
      contexts: ["page", "link"],
    })
  })

  // Handle context menu click
  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== "save-with-screenshot" || !tab?.id) return

    try {
      const { screenshotId, dataUrl } = await captureAndCompress(tab.windowId)
      await screenshotStorage.save(screenshotId, dataUrl)

      // Pass data via chrome.storage.session (ephemeral, MV3)
      await chrome.storage.session.set({
        pendingCapture: {
          screenshotId,
          url: info.linkUrl ?? tab.url,
          title: tab.title,
          favIconUrl: tab.favIconUrl,
        },
      })

      // Open the popup action programmatically
      await chrome.action.openPopup()
    } catch (err) {
      console.error("[Launchpad] Screenshot capture failed:", err)
    }
  })

  // Handle capture request from popup
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type !== "CAPTURE_SCREENSHOT") return false

    captureAndCompress()
      .then(async ({ screenshotId, dataUrl }) => {
        await screenshotStorage.save(screenshotId, dataUrl)
        sendResponse({ ok: true, screenshotId })
      })
      .catch((err) => {
        console.error("[Launchpad] Capture failed:", err)
        sendResponse({ ok: false, error: err.message })
      })

    return true // keep message channel open for async response
  })
})
