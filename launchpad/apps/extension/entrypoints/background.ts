import { INBOX_SPACE, DEFAULT_USER } from "@launchpad/shared"
import { ChromeScreenshotStorage } from "@launchpad/storage-chrome"
import { chromeAdapter } from "../lib/auth"
import { injectSelectionOverlay, captureAndCrop, canCaptureTab } from "../lib/capture"
import type { SelectionRegion } from "../lib/capture"

const screenshotStorage = new ChromeScreenshotStorage()

// Track which tab we're selecting on so captureAndCrop uses the right window
let pendingSelectionTabId: number | undefined
let pendingSelectionWindowId: number | undefined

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

  // Handle context menu click — start region selection on the page
  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (info.menuItemId !== "save-with-screenshot" || !tab?.id) return
    if (!canCaptureTab(tab.url)) return

    try {
      pendingSelectionTabId = tab.id
      pendingSelectionWindowId = tab.windowId
      await injectSelectionOverlay(tab.id)
    } catch (err) {
      console.error("[Launchpad] Failed to inject selection overlay:", err)
    }
  })

  // Message handler for all screenshot-related messages
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // Popup requests region selection → inject overlay into active tab
    if (message.type === "START_SCREENSHOT_SELECTION") {
      chrome.tabs.query({ active: true, currentWindow: true }).then(async (tabs) => {
        const tab = tabs[0]
        if (!tab?.id || !canCaptureTab(tab.url)) {
          sendResponse({ ok: false, error: "Cannot capture this page" })
          return
        }
        try {
          pendingSelectionTabId = tab.id
          pendingSelectionWindowId = tab.windowId
          await injectSelectionOverlay(tab.id)
          sendResponse({ ok: true })
        } catch (err) {
          console.error("[Launchpad] Failed to start selection:", err)
          sendResponse({ ok: false, error: (err as Error).message })
        }
      })
      return true // async response
    }

    // Content script reports selected region → capture + crop + store
    if (message.type === "SCREENSHOT_REGION_SELECTED") {
      const region = message.region as SelectionRegion
      handleRegionCapture(region)
        .then(() => sendResponse({ ok: true }))
        .catch((err) => {
          console.error("[Launchpad] Region capture failed:", err)
          sendResponse({ ok: false })
        })
      return true
    }

    // Content script reports Escape / too-small selection
    if (message.type === "SCREENSHOT_SELECTION_CANCELLED") {
      pendingSelectionTabId = undefined
      pendingSelectionWindowId = undefined
      return false
    }

    return false
  })
})

async function handleRegionCapture(region: SelectionRegion): Promise<void> {
  const windowId = pendingSelectionWindowId
  const tabId = pendingSelectionTabId
  pendingSelectionTabId = undefined
  pendingSelectionWindowId = undefined

  const { screenshotId, dataUrl } = await captureAndCrop(windowId, region)
  await screenshotStorage.save(screenshotId, dataUrl)

  // Get tab info for pre-filling the popup
  let tabUrl: string | undefined
  let tabTitle: string | undefined
  let tabFavIcon: string | undefined
  if (tabId) {
    try {
      const tab = await chrome.tabs.get(tabId)
      tabUrl = tab.url
      tabTitle = tab.title
      tabFavIcon = tab.favIconUrl
    } catch {
      // Tab may have been closed
    }
  }

  // Store pending capture for the popup to pick up
  await chrome.storage.session.set({
    pendingCapture: {
      screenshotId,
      url: tabUrl,
      title: tabTitle,
      favIconUrl: tabFavIcon,
    },
  })

  // Open the popup
  try {
    await chrome.action.openPopup()
  } catch {
    // chrome.action.openPopup may not be available in all contexts
    console.warn("[Launchpad] Could not open popup automatically")
  }
}
