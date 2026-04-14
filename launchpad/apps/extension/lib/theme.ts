/**
 * Theme application utility.
 *
 * Reads the user's preferred theme ("light" | "dark" | "system") and applies
 * it to <html> via two attributes:
 *   - data-theme — drives our CSS token overrides in globals.css
 *   - style.colorScheme — tells the browser how to style native surfaces
 *     (scrollbars, form controls, the "only" native date-picker calendar)
 *
 * For "system", colorScheme is resolved to the current OS preference so that
 * native chrome matches the visible UI. The CSS uses its own
 * prefers-color-scheme media query inside [data-theme="system"] so the two
 * stay in sync.
 */

type ThemePreference = "light" | "dark" | "system"

const THEME_CACHE_KEY = "launchpad_theme_pref"

const resolveSystem = (): "light" | "dark" =>
  typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark"

export const applyTheme = (pref: ThemePreference): void => {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.dataset.theme = pref
  root.style.colorScheme = pref === "system" ? resolveSystem() : pref
  // Cache for synchronous application on next page load (FOUC mitigation)
  try {
    localStorage.setItem(THEME_CACHE_KEY, pref)
  } catch {
    // localStorage may be unavailable in some extension contexts; ignore
  }
}

/**
 * Apply the last-known theme synchronously, before React mounts. The real
 * preference (from chrome.storage, via hydrate) is applied shortly after
 * and may correct any mismatch — but this prevents a dark flash for users
 * whose explicit preference is light.
 */
export const applyCachedThemeSync = (): void => {
  if (typeof document === "undefined") return
  try {
    const cached = localStorage.getItem(THEME_CACHE_KEY)
    if (cached === "light" || cached === "dark" || cached === "system") {
      applyTheme(cached)
    } else {
      applyTheme("system")
    }
  } catch {
    applyTheme("system")
  }
}

/**
 * Subscribe to OS preference changes. Only meaningful when the user's pref
 * is "system" — we need to update colorScheme when the OS flips. The CSS
 * custom properties update automatically via the media query.
 *
 * Returns an unsubscribe function.
 */
export const subscribeSystemTheme = (onChange: () => void): (() => void) => {
  if (typeof window === "undefined") return () => {}
  const mql = window.matchMedia("(prefers-color-scheme: light)")
  const handler = () => onChange()
  mql.addEventListener("change", handler)
  return () => mql.removeEventListener("change", handler)
}
