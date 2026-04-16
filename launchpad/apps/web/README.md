# @tabgrove/web

Marketing site for Tabgrove at [tabgrove.com](https://tabgrove.com). Four pages:

- `/` — landing with features, pricing, FAQ teaser, CTA
- `/privacy` — privacy policy (needed for Chrome Web Store listing)
- `/terms` — terms of service (needed for paid tier)
- `/support` — full FAQ + contact info

## Develop

```bash
pnpm dev    # http://localhost:3001
```

## Build (static export)

```bash
pnpm build
```

Outputs to `apps/web/out/` — a fully static site deployable anywhere.
Production deploy target is **Vercel**, pointed at `apps/web/` with build
command `cd ../.. && pnpm --filter @tabgrove/web build` and output `out`.

## Launch-day flip

Landing install CTAs are gated by `lib/cws-url.ts`. Pre-launch they render
"Coming soon"; to go live, set `CWS_URL` to the Chrome Web Store listing
URL and push.

## Update checklist before publishing

1. Set `CWS_URL` in `lib/cws-url.ts` to the real Chrome Web Store URL.
2. Verify `support@tabgrove.com` forwards to a monitored inbox.
3. Bump the `Last updated` date in `app/privacy/page.tsx` and
   `app/terms/page.tsx` if you change the policies.
4. Add the CWS listing screenshots and OG image (`public/og-image.png`,
   1200×630) once they're ready.
