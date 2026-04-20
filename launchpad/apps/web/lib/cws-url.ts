/**
 * Chrome Web Store listing URL.
 *
 * Set this to the public CWS URL (e.g. "https://chromewebstore.google.com/detail/tabgrove/<ID>")
 * **after** the extension goes live. Until then, leave as `null` — landing page CTAs
 * render a disabled "Coming soon on Chrome Web Store" state.
 *
 * Flip from `null` to the URL string, push, Vercel redeploys, CTAs go live. That's it.
 */
export const CWS_URL: string | null = "https://chromewebstore.google.com/detail/tabgrove/ohmppjpfmiplheodafbhfjhkbackcfpk"
