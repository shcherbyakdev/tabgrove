import { createLaunchpadStore, INBOX_SPACE, DEFAULT_USER, SCREENSHOT_FREE_TIER_LIMIT, SCREENSHOT_PAID_TIER_LIMIT } from "@launchpad/shared"
import { getSupabaseClient, SupabaseScreenshotStorage } from "@launchpad/storage-supabase"
import { chromeAdapter, getStoredSession, signIn } from "../lib/auth"
import { captureFullTab, injectSelectionOverlay, captureAndCrop, canCaptureTab } from "../lib/capture"
import type { SelectionRegion } from "../lib/capture"

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

// Track which tab we're selecting on so captureAndCrop uses the right window
let pendingSelectionTabId: number | undefined
let pendingSelectionWindowId: number | undefined

// Last capture result — popup pulls this via GET_PENDING_CAPTURE message
let lastCaptureResult: {
  screenshotId: string
  previewDataUrl: string
  url?: string
  title?: string
  favIconUrl?: string
} | null = null

let lastCaptureError: string | null = null

/** Read user tier from Supabase and return the appropriate screenshot limit */
const getScreenshotLimit = async (
  supabase: ReturnType<typeof getSupabaseClient>,
  userId: string,
): Promise<number> => {
  try {
    const { data } = await supabase
      .from("profiles")
      .select("tier")
      .eq("id", userId)
      .single()
    return data?.tier === "paid" ? SCREENSHOT_PAID_TIER_LIMIT : SCREENSHOT_FREE_TIER_LIMIT
  } catch {
    return SCREENSHOT_FREE_TIER_LIMIT
  }
}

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
      await chrome.storage.local.set({ __launchpad_capture_error: "auth_required" })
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
    // Popup pulls last capture result — no storage needed, just in-memory
    if (message.type === "GET_PENDING_CAPTURE") {
      const result = { capture: lastCaptureResult, error: lastCaptureError }
      lastCaptureResult = null
      lastCaptureError = null
      sendResponse(result)
      return false
    }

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
    // Must run while popup is open (activeTab permission expires when popup closes)
    if (message.type === "START_SCREENSHOT_SELECTION") {
      getStoredSession().then(async (session) => {
        if (!session) {
          sendResponse({ ok: false, error: "auth_required" })
          return
        }

        const tabs = await chrome.tabs.query({ active: true, currentWindow: true })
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
          console.error("[Launchpad] Failed to inject overlay:", err)
          sendResponse({ ok: false, error: (err as Error).message })
        }
      })
      return true // keep channel open for async response
    }

    // Capture only (no upload) — popup stays open, user may crop before saving
    if (message.type === "CAPTURE_ONLY") {
      ;(async () => {
        try {
          // Auth + limit check
          const session = await getStoredSession()
          if (!session) { sendResponse({ ok: false, error: "auth_required" }); return }

          const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
          await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
          const ssStorage = new SupabaseScreenshotStorage(supabase, session.user_id)
          const limit = await getScreenshotLimit(supabase, session.user_id)
          const { count } = await ssStorage.getUsage()
          if (count >= limit) { sendResponse({ ok: false, error: "limit_reached" }); return }

          // Capture full viewport (no upload yet)
          const { dataUrl } = await captureFullTab()
          sendResponse({ ok: true, dataUrl })
        } catch (err) {
          sendResponse({ ok: false, error: (err as Error).message })
        }
      })()
      return true
    }

    // Upload a (possibly cropped) screenshot to Supabase
    if (message.type === "UPLOAD_SCREENSHOT") {
      ;(async () => {
        try {
          const session = await getStoredSession()
          if (!session) { sendResponse({ ok: false, error: "auth_required" }); return }

          const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
          await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
          const ssStorage = new SupabaseScreenshotStorage(supabase, session.user_id)

          // Quota check before upload — tier-aware
          const limit = await getScreenshotLimit(supabase, session.user_id)
          const { count } = await ssStorage.getUsage()
          if (count >= limit) {
            sendResponse({ ok: false, error: "limit_reached" })
            return
          }

          const screenshotId = crypto.randomUUID()
          await ssStorage.save(screenshotId, message.dataUrl)
          sendResponse({ ok: true, screenshotId })
        } catch (err) {
          sendResponse({ ok: false, error: (err as Error).message })
        }
      })()
      return true
    }

    // Legacy: full capture + upload in one step
    if (message.type === "CAPTURE_SCREENSHOT") {
      handleFullCapture()
        .then((result) => sendResponse(result))
        .catch((err) => {
          console.error("[Launchpad] Capture failed:", err)
          sendResponse({ ok: false, error: (err as Error).message })
        })
      return true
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

const PENDING_KEY = "__lp_screenshot"
const PENDING_IMG_KEY = "__lp_screenshot_img"
const PENDING_ERR_KEY = "__lp_screenshot_err"

async function handleRegionCapture(region: SelectionRegion): Promise<void> {
  const windowId = pendingSelectionWindowId
  const tabId = pendingSelectionTabId
  pendingSelectionTabId = undefined
  pendingSelectionWindowId = undefined

  chrome.action.setBadgeText({ text: "..." })
  chrome.action.setBadgeBackgroundColor({ color: "#3B82F6" })

  try {
    // 1. Auth gate
    const session = await getStoredSession()
    if (!session) {
      await chrome.storage.local.set({ [PENDING_ERR_KEY]: "auth_required" })
      chrome.action.setBadgeText({ text: "!" })
      chrome.action.setBadgeBackgroundColor({ color: "#EF4444" })
      setTimeout(() => chrome.action.setBadgeText({ text: "" }), 5000)
      return
    }

    // 2. Supabase screenshot storage
    const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
    const ssStorage = new SupabaseScreenshotStorage(supabase, session.user_id)

    // 3. Limit check — tier-aware
    const limit = await getScreenshotLimit(supabase, session.user_id)
    const { count } = await ssStorage.getUsage()
    if (count >= limit) {
      await chrome.storage.local.set({ [PENDING_ERR_KEY]: "limit_reached" })
      chrome.action.setBadgeText({ text: `${limit}` })
      chrome.action.setBadgeBackgroundColor({ color: "#F59E0B" })
      setTimeout(() => chrome.action.setBadgeText({ text: "" }), 5000)
      return
    }

    // 4. Capture and crop
    const { screenshotId, dataUrl } = await captureAndCrop(windowId, region)

    // 5. Upload to Supabase
    await ssStorage.save(screenshotId, dataUrl)

    // 6. Tab info
    let tabUrl: string | undefined
    let tabTitle: string | undefined
    let tabFavIcon: string | undefined
    if (tabId) {
      try {
        const tab = await chrome.tabs.get(tabId)
        tabUrl = tab.url
        tabTitle = tab.title
        tabFavIcon = tab.favIconUrl
      } catch {}
    }

    // 7. Store result in chrome.storage.local — popup reads on next open
    //    Write metadata and image as SEPARATE keys (image is large)
    await chrome.storage.local.set({
      [PENDING_KEY]: { screenshotId, url: tabUrl, title: tabTitle, favIconUrl: tabFavIcon },
    })
    await chrome.storage.local.set({
      [PENDING_IMG_KEY]: dataUrl,
    })

    chrome.action.setBadgeText({ text: "✓" })
    chrome.action.setBadgeBackgroundColor({ color: "#22C55E" })
    setTimeout(() => chrome.action.setBadgeText({ text: "" }), 5000)

    // Reopen popup with the preview
    try { await chrome.action.openPopup() } catch {}

  } catch (err) {
    console.error("[Launchpad] Screenshot capture failed:", err)
    await chrome.storage.local.set({ [PENDING_ERR_KEY]: (err as Error).message })
    chrome.action.setBadgeText({ text: "!" })
    chrome.action.setBadgeBackgroundColor({ color: "#EF4444" })
    try { await chrome.action.openPopup() } catch {}
    setTimeout(() => chrome.action.setBadgeText({ text: "" }), 8000)
  }
}

/** Full viewport capture — called from popup (popup stays open, response goes back directly) */
async function handleFullCapture(): Promise<{ ok: boolean; screenshotId?: string; previewDataUrl?: string; error?: string }> {
  // 1. Auth gate
  const session = await getStoredSession()
  if (!session) {
    return { ok: false, error: "auth_required" }
  }

  // 2. Supabase screenshot storage
  const supabase = getSupabaseClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  })
  const ssStorage = new SupabaseScreenshotStorage(supabase, session.user_id)

  // 3. Limit check — tier-aware
  const limit = await getScreenshotLimit(supabase, session.user_id)
  const { count } = await ssStorage.getUsage()
  if (count >= limit) {
    return { ok: false, error: "limit_reached" }
  }

  // 4. Capture full visible tab
  const { screenshotId, dataUrl } = await captureFullTab()

  // 5. Upload to Supabase
  await ssStorage.save(screenshotId, dataUrl)

  return { ok: true, screenshotId, previewDataUrl: dataUrl }
}
