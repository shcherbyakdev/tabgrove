import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Privacy Policy — Launchpad",
  description: "How Launchpad handles your data. Short version: local-first, never sold, never analyzed.",
}

export default function PrivacyPage() {
  return (
    <article className="prose-launchpad mx-auto max-w-3xl space-y-6 text-text-secondary">
      <header className="space-y-2 pb-4">
        <h1 className="font-display text-4xl font-bold tracking-tight text-text">Privacy Policy</h1>
        <p className="text-sm text-text-muted">Last updated: 2026-04-14</p>
      </header>

      <Section title="The short version">
        <p>
          Launchpad is local-first. Everything you save stays in your browser unless you explicitly sign in
          for cloud sync. We don't sell data, we don't run ads, we don't track you across the web.
        </p>
      </Section>

      <Section title="Data Launchpad collects">
        <ul>
          <li>
            <strong>Items you save.</strong> Title, URL, favicon, intent notes, scheduled dates, and the space
            you place them in. Collected only when you explicitly trigger the save popup (Cmd/Ctrl+Shift+S).
          </li>
          <li>
            <strong>Spaces you create.</strong> Name, color, icon.
          </li>
          <li>
            <strong>Preferences.</strong> Your display name (optional), theme choice, pinned shortcuts.
          </li>
          <li>
            <strong>Screenshots.</strong> Only when you manually capture them. Full-tab or region-select; never
            automatic.
          </li>
          <li>
            <strong>Account data (signed-in users only).</strong> Email address from Google sign-in;
            subscription tier; Stripe customer ID if you upgrade to Pro.
          </li>
        </ul>
      </Section>

      <Section title="Data Launchpad never collects">
        <ul>
          <li>Your general browsing history or activity.</li>
          <li>Page contents outside what you explicitly save.</li>
          <li>Keystrokes, mouse movements, or any behavioral telemetry.</li>
          <li>Analytics events — no Google Analytics, no Mixpanel, nothing.</li>
          <li>Advertising or ad-network data. There are no ads.</li>
        </ul>
      </Section>

      <Section title="The optional history permission">
        <p>
          Launchpad can surface your most-visited sites as one-click shortcuts on the home view. This is
          opt-in: the permission is requested on-demand, only when you enable the feature in Settings. Data
          from <code>chrome.history</code> is read and rendered locally — it never leaves your device.
        </p>
      </Section>

      <Section title="Where your data lives">
        <ul>
          <li>
            <strong>Free plan:</strong> <code>chrome.storage.sync</code> — Chrome's built-in encrypted
            storage. Syncs across your own Chrome profiles via your Google account. 100KB limit.
          </li>
          <li>
            <strong>Pro plan:</strong> Supabase Postgres + Supabase Storage, both TLS-encrypted in transit
            and at rest. Accessible only with your authenticated session. Row-level security ensures you can
            only read and modify your own data.
          </li>
        </ul>
      </Section>

      <Section title="Third parties we use">
        <ul>
          <li>
            <strong>Google</strong> for OAuth sign-in (Pro accounts). Governed by Google's privacy policy.
          </li>
          <li>
            <strong>Supabase</strong> for authenticated cloud sync (Pro accounts). Hosts the database and
            screenshot storage bucket. See Supabase's privacy policy for processor-level practices.
          </li>
          <li>
            <strong>Stripe</strong> for payment processing (Pro upgrades only). Launchpad never sees or
            stores your card number — that happens entirely on Stripe's checkout and billing portal pages.
          </li>
        </ul>
      </Section>

      <Section title="Your rights">
        <ul>
          <li>
            <strong>Access.</strong> Everything you've saved is always visible in the extension. Free-plan
            data is in <code>chrome.storage.sync</code>; you can export it via Chrome's storage tools.
          </li>
          <li>
            <strong>Deletion.</strong> Uninstalling the extension removes all local data. For Pro users,
            email support@launchpad.app to delete your Supabase account and all synced items.
          </li>
          <li>
            <strong>Portability.</strong> Data export for Pro users is on the roadmap — contact support if
            you need it before it ships.
          </li>
          <li>
            <strong>Corrections.</strong> All fields are directly editable inside the extension.
          </li>
        </ul>
      </Section>

      <Section title="Children">
        <p>
          Launchpad is not intended for users under 13. We don't knowingly collect data from children.
          If you believe a child has provided us data, contact support@launchpad.app and we'll remove it.
        </p>
      </Section>

      <Section title="Changes to this policy">
        <p>
          Material changes will be announced via the extension and this page's "Last updated" date. Continued
          use after changes constitutes acceptance.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Questions, requests, or concerns: <a href="mailto:support@launchpad.app" className="text-accent hover:underline">support@launchpad.app</a>
        </p>
      </Section>
    </article>
  )
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-3">
    <h2 className="font-display text-xl font-semibold text-text">{title}</h2>
    <div className="space-y-3 text-sm leading-relaxed [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_code]:rounded [&_code]:bg-elevated [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_code]:text-text">
      {children}
    </div>
  </section>
)
