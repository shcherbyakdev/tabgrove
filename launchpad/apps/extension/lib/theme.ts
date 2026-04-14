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

const resolveSystem = (): "light" | "dark" =>
  typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark"

export const applyTheme = (pref: ThemePreference): void => {
  if (typeof document === "undefined") return
  const root = document.documentElement
  root.dataset.theme = pref
  root.style.colorScheme = pref === "system" ? resolveSystem() : pref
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
