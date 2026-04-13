import { createLaunchpadStore, INBOX_SPACE, DEFAULT_USER, SCREENSHOT_FREE_TIER_LIMIT } from "@launchpad/shared"
import { getSupabaseClient, SupabaseScreenshotStorage } from "@launchpad/storage-supabase"
import { chromeAdapter, getStoredSession, signIn } from "../lib/auth"
import { injectSelectionOverlay, captureAndCrop, canCaptureTab } from "../lib/capture"
import type { SelectionRegion } from "../lib/capture"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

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

    // Auth gate — don't inject overlay if not signed in
    const session = await getStoredSession()
    if (!session) {
      await chrome.storage.session.set({ captureError: "auth_required" })
      try { await chrome.action.openPopup() } catch {}
      return
    }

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
    // Sign-in from popup — runs in background so OAuth window doesn't kill the flow
    if (message.type === "SIGN_IN") {
      const bgStore = createLaunchpadStore(chromeAdapter)
      bgStore.getState().hydrate().then(() =>
        signIn(bgStore)
          .then(() => sendResponse({ ok: true }))
          .catch((err) => {
            console.error("[Launchpad] Background sign-in failed:", err)
            sendResponse({ ok: false, error: (err as Error).message })
          })
      )
      return true
    }

    // Popup requests region selection → inject overlay into active tab
    if (message.type === "START_SCREENSHOT_SELECTION") {
      // Small delay so the popup has time to close (the page must be visible for selection)
      setTimeout(async () => {
        try {
          const session = await getStoredSession()
          if (!session) {
            console.warn("[Launchpad] Screenshot selection: not signed in")
            return
          }

          const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
          const tab = tabs[0]
          if (!tab?.id || !canCaptureTab(tab.url)) {
            console.warn("[Launchpad] Screenshot selection: cannot capture this tab", tab?.url)
            return
          }

          pendingSelectionTabId = tab.id
          pendingSelectionWindowId = tab.windowId
          await injectSelectionOverlay(tab.id)
        } catch (err) {
          console.error("[Launchpad] Failed to start selection:", err)
        }
      }, 150)
      return false // no async response needed — popup already closed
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

  // 1. Auth gate — screenshots require sign-in
  const session = await getStoredSession()
  if (!session) {
    await chrome.storage.session.set({ captureError: "auth_required" })
    try { await chrome.action.openPopup() } catch {}
    return
  }

  // 2. Create Supabase screenshot storage
  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })
  const ssStorage = new SupabaseScreenshotStorage(supabase, session.user_id)

  // 3. Check screenshot limit (free tier = 3)
  const { count } = await ssStorage.getUsage()
  if (count >= SCREENSHOT_FREE_TIER_LIMIT) {
    // TODO: check actual tier from profiles table when paid tier is implemented
    await chrome.storage.session.set({ captureError: "limit_reached" })
    try { await chrome.action.openPopup() } catch {}
    return
  }

  // 4. Capture and crop the selected region
  const { screenshotId, dataUrl } = await captureAndCrop(windowId, region)

  // 5. Upload to Supabase Storage
  await ssStorage.save(screenshotId, dataUrl)

  // 6. Get tab info for pre-filling the popup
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

  // 7. Store pending capture and open popup
  await chrome.storage.session.set({
    pendingCapture: {
      screenshotId,
      url: tabUrl,
      title: tabTitle,
      favIconUrl: tabFavIcon,
    },
  })

  try {
    await chrome.action.openPopup()
  } catch {
    console.warn("[Launchpad] Could not open popup automatically")
  }
}
