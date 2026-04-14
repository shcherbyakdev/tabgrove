# @launchpad/web

Marketing site for Launchpad. Three pages:

- `/` — landing with features, pricing, FAQ teaser, CTA
- `/privacy` — privacy policy (needed for Chrome Web Store listing)
- `/support` — full FAQ + contact info

## Develop

```bash
pnpm dev    # http://localhost:3001
```

## Build (static export)

```bash
pnpm build
```

Outputs to `apps/web/out/` — a fully static site deployable anywhere:

- **Cloudflare Pages** — connect the repo, set build command `pnpm --filter @launchpad/web build`, output dir `apps/web/out`
- **GitHub Pages** — commit `out/` to a `gh-pages` branch via CI
- **Vercel** — zero-config; point the project root at `apps/web/`
- **Netlify** — same as Vercel

## Update checklist before publishing

1. Set the real Chrome Web Store URL in `app/page.tsx` and `app/layout.tsx`
   (currently placeholder `chrome.google.com/webstore/detail/launchpad`).
2. Verify `support@launchpad.app` resolves, or change to your real
   support address in `app/layout.tsx` footer + the privacy + support pages.
3. Bump the `Last updated` date in `app/privacy/page.tsx` if you change
   the policy.
4. Add the CWS listing screenshot(s) once they're ready.
