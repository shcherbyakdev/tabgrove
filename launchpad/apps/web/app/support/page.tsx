import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Support & FAQ — Tabgrove",
  description: "Get help with Tabgrove. Common questions and contact info.",
}

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-12">
      <header className="space-y-2 text-center">
        <h1 className="font-display text-4xl font-bold tracking-tight">Support & FAQ</h1>
        <p className="text-text-secondary">
          Most questions are covered below. If not — <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">email us</a>.
        </p>
      </header>

      <Section title="Getting started">
        <Faq q="How do I save an item?">
          Press <Kbd>Cmd/Ctrl</Kbd>+<Kbd>Shift</Kbd>+<Kbd>S</Kbd> on any page. The popup opens pre-filled
          with the page title. Add intent (what it's for), optionally a date, and pick a space. Hit Save.
        </Faq>
        <Faq q="What's the difference between link, task, and note?">
          They're just categories. Links have a URL and open in a new tab when clicked. Tasks have a
          completion checkbox and the completion animation. Notes are freeform text — no URL required.
        </Faq>
        <Faq q="What are spaces?">
          Spaces are folders for your items — projects, topics, or life areas. Each gets a color and icon.
          The Inbox is always there by default; everything else is yours.
        </Faq>
        <Faq q="Where do I find my saved items?">
          On the new tab: Home shows recent + Today rail; Today view shows what's scheduled today; Upcoming
          groups future items by date; Library groups everything by space.
        </Faq>
      </Section>

      <Section title="Sync & storage">
        <Faq q="What does sign-in add?">
          Cloud sync across devices, up to 500 items (vs. 100 locally), 30 screenshots. All free.
        </Faq>
        <Faq q="What happens if I sign out?">
          Local data stays on your device. Cloud data is retained in your account for when you sign back in.
        </Faq>
        <Faq q="Where's my data stored?">
          Without sign-in: <Code>chrome.storage.sync</Code> (local, Chrome-encrypted, up to 100KB). With
          sign-in: Supabase Postgres + Supabase Storage, TLS in transit and at rest, row-level security.
        </Faq>
      </Section>

      <Section title="Screenshots">
        <Faq q="How do screenshots work?">
          Click the Screenshot button inside the save popup, or right-click on a page →
          <em>Save to Tabgrove with screenshot</em>. You can capture the full tab or select a region.
          Up to 5 screenshots per item.
        </Faq>
        <Faq q="Does Tabgrove take screenshots automatically?">
          No. Every screenshot is user-initiated. There is no background capture.
        </Faq>
        <Faq q="How many screenshots can I take?">
          Up to 30 total. Screenshots are stored in Supabase when you're signed in, so the limit helps keep
          the service sustainable.
        </Faq>
      </Section>

      <Section title="Privacy & security">
        <Faq q="Does Tabgrove read my browsing activity?">
          No. The extension only reads the active tab's title and URL when you explicitly trigger the
          save popup. The optional history permission is off by default; if enabled, it reads your top
          sites locally for the shortcuts row — nothing leaves your device.
        </Faq>
        <Faq q="Is my data encrypted?">
          Yes. Local data lives in Chrome's encrypted <Code>chrome.storage.sync</Code>. Signed-in data is in
          Supabase with TLS in transit and encryption at rest.
        </Faq>
        <Faq q="What permissions does the extension need?">
          Storage (to save items), Identity (for sign-in), activeTab (to read the current tab when you save),
          contextMenus (for right-click save), scripting (for the screenshot region overlay). History is
          optional.
        </Faq>
        <Faq q="How do I delete my account?">
          Without sign-in: uninstall the extension. If you signed in: email{" "}
          <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">
            support@tabgrove.com
          </a>{" "}
          and we'll delete your Supabase account and all synced data.
        </Faq>
      </Section>

      <Section title="Troubleshooting">
        <Faq q="My items aren't syncing between devices">
          Sync requires sign-in. If you're signed in and something looks stale, try signing out and back in
          to trigger a full re-hydrate.
        </Faq>
        <Faq q="I can't install — Chrome Web Store says the extension is unavailable">
          The extension may be region-locked or in review. Email support and we'll help.
        </Faq>
      </Section>

      <div className="rounded-2xl border border-border bg-surface p-8 text-center">
        <h2 className="font-display text-xl font-semibold">Still need help?</h2>
        <p className="mt-2 text-text-secondary">
          Email{" "}
          <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">
            support@tabgrove.com
          </a>
          . We read everything.
        </p>
      </div>
    </div>
  )
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="space-y-4">
    <h2 className="font-display text-2xl font-semibold">{title}</h2>
    <div className="space-y-3">{children}</div>
  </section>
)

const Faq = ({ q, children }: { q: string; children: ReactNode }) => (
  <details className="group rounded-xl border border-border bg-surface p-5 [&_summary::-webkit-details-marker]:hidden">
    <summary className="flex cursor-pointer items-center justify-between gap-4 font-medium">
      <span>{q}</span>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="shrink-0 text-text-muted transition-transform group-open:rotate-180"
      >
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </summary>
    <div className="mt-3 text-sm leading-relaxed text-text-secondary">{children}</div>
  </details>
)

const Kbd = ({ children }: { children: ReactNode }) => (
  <kbd className="mx-0.5 rounded border border-border bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-text">
    {children}
  </kbd>
)

const Code = ({ children }: { children: ReactNode }) => (
  <code className="rounded bg-elevated px-1.5 py-0.5 font-mono text-xs text-text">{children}</code>
)
