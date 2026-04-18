import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Privacy Policy — Tabgrove",
  description: "How Tabgrove handles your data. Short version: local-first, never sold, never analyzed.",
}

export default function PrivacyPage() {
  return (
    <article className="prose-tabgrove mx-auto max-w-3xl space-y-6 text-text-secondary">
      <header className="space-y-2 pb-4">
        <h1 className="font-display text-4xl font-bold tracking-tight text-text">Privacy Policy</h1>
        <p className="text-sm text-text-muted">Last updated: 2026-04-19</p>
      </header>

      <Section title="The short version">
        <p>
          Tabgrove is local-first. Everything you save stays in your browser unless you explicitly sign in
          for cloud sync. We don't sell data, we don't run ads, we don't track you across the web.
        </p>
      </Section>

      <Section title="Who we are (data controller)">
        <p>
          Tabgrove is operated as a sole proprietorship by Andrii Shcherbiak,
          al. 3 Maja 51B, Kraków, Poland. For any privacy-related request, write
          to <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">support@tabgrove.com</a>.
        </p>
      </Section>

      <Section title="Data Tabgrove collects">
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
            <strong>Account data (signed-in users only).</strong> Email address from Google sign-in
            and subscription tier.
          </li>
        </ul>
      </Section>

      <Section title="Waitlist (pre-launch)">
        <p>
          Before the extension is available on the Chrome Web Store, we collect email addresses via
          a waitlist form on this site. This data is processed separately from the extension:
        </p>
        <ul>
          <li><strong>Purpose:</strong> sending a single notification when the extension launches.</li>
          <li><strong>Legal basis:</strong> your explicit consent (GDPR Art. 6(1)(a)), given via the
            checkbox on the form.</li>
          <li><strong>Data stored:</strong> email address, timestamp, and consent version.</li>
          <li><strong>Retention:</strong> your email is deleted within 30 days after the launch
            notification is sent. If you withdraw consent before launch, we delete it within 14 days.</li>
          <li><strong>Withdrawal:</strong> you can withdraw consent at any time by emailing{" "}
            <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">support@tabgrove.com</a>.
            Withdrawal is as easy as giving consent — one email and we remove your address.</li>
        </ul>
      </Section>

      <Section title="Data Tabgrove never collects">
        <ul>
          <li>Your general browsing history or activity.</li>
          <li>Page contents outside what you explicitly save.</li>
          <li>Keystrokes, mouse movements, or any behavioral telemetry.</li>
          <li>Analytics events — no Google Analytics, no Mixpanel, nothing.</li>
          <li>Advertising or ad-network data. There are no ads.</li>
        </ul>
      </Section>

      <Section title="Legal basis for processing (GDPR)">
        <ul>
          <li>
            <strong>Consent</strong> (Art. 6(1)(a)) — the pre-launch waitlist: you actively opt in by
            checking the consent box. You can withdraw at any time by emailing support.
          </li>
          <li>
            <strong>Contract</strong> (Art. 6(1)(b)) — processing necessary to provide the service you
            signed up for: storing your items and providing cloud sync for signed-in users.
          </li>
          <li>
            <strong>Legitimate interest</strong> (Art. 6(1)(f)) — keeping the service secure (e.g. abuse
            detection on sign-in flows) and responding to your support requests.
          </li>
          <li>
            <strong>Legal obligation</strong> (Art. 6(1)(c)) — compliance with applicable legal and
            regulatory requirements.
          </li>
        </ul>
        <p>
          We do not rely on consent-based tracking because Tabgrove does not track you.
        </p>
      </Section>

      <Section title="The optional history permission">
        <p>
          Tabgrove can surface your most-visited sites as one-click shortcuts on the home view. This is
          opt-in: the permission is requested on-demand, only when you enable the feature in Settings. Data
          from <code>chrome.history</code> is read and rendered locally — it never leaves your device.
        </p>
      </Section>

      <Section title="Where your data lives">
        <ul>
          <li>
            <strong>Without sign-in:</strong> <code>chrome.storage.sync</code> — Chrome's built-in encrypted
            storage. Syncs across your own Chrome profiles via your Google account. 100KB limit.
          </li>
          <li>
            <strong>With sign-in:</strong> Supabase Postgres + Supabase Storage, both TLS-encrypted in transit
            and at rest. Accessible only with your authenticated session. Row-level security ensures you can
            only read and modify your own data.
          </li>
        </ul>
      </Section>

      <Section title="Subprocessors">
        <p>
          When you sign in, the following processors handle your data on our behalf. Each
          operates under its own published data processing terms, which we have accepted, and processes
          data only as needed to provide its service:
        </p>
        <ul>
          <li>
            <strong>Supabase</strong> (Supabase Inc., US) — authenticated database, storage, and edge
            functions. See <a href="https://supabase.com/privacy" className="text-accent hover:underline" target="_blank" rel="noopener noreferrer">supabase.com/privacy</a>.
          </li>
          <li>
            <strong>Google</strong> (Google LLC, US) — OAuth sign-in (email + profile claims only). See <a href="https://policies.google.com/privacy" className="text-accent hover:underline" target="_blank" rel="noopener noreferrer">policies.google.com/privacy</a>.
          </li>
          <li>
            <strong>Vercel</strong> (Vercel, Inc., US) — hosting for this marketing site. Receives standard
            HTTP access logs. See <a href="https://vercel.com/legal/privacy-policy" className="text-accent hover:underline" target="_blank" rel="noopener noreferrer">vercel.com/legal/privacy-policy</a>.
          </li>
          <li>
            <strong>Cloudflare</strong> (Cloudflare, Inc., US) — DNS and edge CDN for <code>tabgrove.com</code>.
            Processes request metadata. See <a href="https://www.cloudflare.com/privacypolicy/" className="text-accent hover:underline" target="_blank" rel="noopener noreferrer">cloudflare.com/privacypolicy</a>.
          </li>
          <li>
            <strong>ImprovMX</strong> (PMXmail SARL, France) — inbound email forwarding for
            <code>support@tabgrove.com</code>. See <a href="https://improvmx.com/privacy/" className="text-accent hover:underline" target="_blank" rel="noopener noreferrer">improvmx.com/privacy</a>.
          </li>
        </ul>
      </Section>

      <Section title="International data transfers">
        <p>
          Our subprocessors are primarily based in the United States. Where your personal data is
          transferred outside the European Economic Area or the United Kingdom, the transfer is protected
          by the European Commission's Standard Contractual Clauses (SCCs), the UK International Data
          Transfer Addendum, or equivalent safeguards as required by applicable law.
        </p>
      </Section>

      <Section title="How long we keep your data">
        <ul>
          <li>
            <strong>Without sign-in:</strong> data lives in your browser until you delete it or uninstall the
            extension. Tabgrove has no server-side copy.
          </li>
          <li>
            <strong>With sign-in:</strong> account data is retained for as long as your account is active. On
            deletion request we remove your database records and storage files within <strong>30 days</strong>.
          </li>
          <li>
            <strong>Support email:</strong> threads are retained for up to 2 years for context; we delete
            on request.
          </li>
        </ul>
      </Section>

      <Section title="Your rights">
        <p>
          Under the GDPR (EU/UK) and CCPA (California), you have the following rights. To exercise any of
          them, email <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">support@tabgrove.com</a> from the address associated with your account.
          We respond within 30 days.
        </p>
        <ul>
          <li>
            <strong>Access.</strong> Everything you've saved is visible in the extension. On request we
            provide a machine-readable copy of any Pro account data we hold.
          </li>
          <li>
            <strong>Erasure ("right to be forgotten").</strong> Free users can uninstall the extension to
            erase local data. Pro users can request full account deletion; we remove database records and
            storage files within 30 days.
          </li>
          <li>
            <strong>Portability.</strong> Pro users can request a CSV or JSON export of their items via
            support email. Native in-app export is on the roadmap.
          </li>
          <li>
            <strong>Rectification.</strong> All user-editable fields are directly modifiable inside the
            extension. Email us for anything else.
          </li>
          <li>
            <strong>Objection / restriction.</strong> You can object to or restrict processing at any time;
            in practice this means cancelling your Pro subscription and/or requesting deletion.
          </li>
          <li>
            <strong>Complaint.</strong> You have the right to lodge a complaint with your local data
            protection authority. For Poland, this is the Urząd Ochrony Danych Osobowych (UODO)
            — <a href="https://uodo.gov.pl" className="text-accent hover:underline" target="_blank" rel="noopener noreferrer">uodo.gov.pl</a>.
            EU/EEA residents may also contact their own national supervisory authority.
          </li>
        </ul>
      </Section>

      <Section title="California (CCPA/CPRA) notice">
        <p>
          <strong>We do not sell or share your personal information</strong> within the meaning of
          California's Consumer Privacy Act. We have never done so and have no plans to. The categories of
          personal information we collect are listed under "Data Tabgrove collects" above. You retain the
          right to know, delete, and opt out of any future sale (which would never happen without your
          explicit consent and an updated policy).
        </p>
      </Section>

      <Section title="Children">
        <p>
          Tabgrove is not intended for users under 13. We don't knowingly collect data from children.
          If you believe a child has provided us data, contact support@tabgrove.com and we'll remove it.
        </p>
      </Section>

      <Section title="Security">
        <p>
          Pro data is served over TLS and encrypted at rest in Supabase. Database access is gated by
          row-level security policies that restrict each user to their own rows. Access to operational
          systems is limited to the solo operator and uses hardware-backed MFA. In the event of a data
          breach affecting your personal data, we will notify you and relevant authorities as required by
          applicable law (within 72 hours under the GDPR).
        </p>
      </Section>

      <Section title="Cookies">
        <p>
          This site does not use tracking or analytics cookies. Cloudflare, our CDN and security
          provider, may set a cookie named <code>__cf_bm</code> on your browser as part of its bot
          management service. This cookie is strictly necessary for the security of the site, expires
          within 30 minutes, and does not track you across other websites. No prior consent is
          required for strictly necessary cookies under the ePrivacy Directive. For details,
          see <a href="https://www.cloudflare.com/privacypolicy/" className="text-accent hover:underline" target="_blank" rel="noopener noreferrer">Cloudflare's privacy policy</a>.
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
          Questions, requests, or concerns: <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">support@tabgrove.com</a>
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
