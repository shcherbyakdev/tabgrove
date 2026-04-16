import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Terms of Service — Tabgrove",
  description: "Terms governing your use of Tabgrove, the daily command center extension.",
}

export default function TermsPage() {
  return (
    <article className="prose-tabgrove mx-auto max-w-3xl space-y-6 text-text-secondary">
      <header className="space-y-2 pb-4">
        <h1 className="font-display text-4xl font-bold tracking-tight text-text">Terms of Service</h1>
        <p className="text-sm text-text-muted">Last updated: 2026-04-16</p>
      </header>

      <Section title="1. Agreement">
        <p>
          These Terms of Service ("Terms") govern your use of Tabgrove, a Chrome browser extension and
          accompanying web service operated by Andrii Shcherbiak ("we", "us"). By installing or using
          Tabgrove you agree to these Terms. If you don't agree, don't use the service.
        </p>
      </Section>

      <Section title="2. What Tabgrove is">
        <p>
          Tabgrove is a browser extension that replaces the Chrome new-tab page with a personal dashboard
          for capturing and reviewing links, tasks, and notes. A paid "Pro" tier adds cross-device cloud
          sync via Supabase.
        </p>
      </Section>

      <Section title="3. Accounts and sign-in">
        <p>
          Free-plan use requires no account. Pro requires sign-in with Google (OAuth). You are responsible
          for keeping your Google account secure; a compromised Google account compromises your Tabgrove
          account. One person per account; don't share credentials.
        </p>
      </Section>

      <Section title="4. Free and Pro plans">
        <ul>
          <li>
            <strong>Free</strong> — local-only, no account required, limited to 30 items, 20 spaces,
            10 screenshots.
          </li>
          <li>
            <strong>Pro</strong> — $3/month or $28/year USD. Adds cross-device cloud sync, unlimited
            items, 500 screenshots, priority support.
          </li>
        </ul>
        <p>
          Plan features and pricing may change with notice posted on this page and in the extension. Price
          changes don't affect the current billing period.
        </p>
      </Section>

      <Section title="5. Billing">
        <p>
          Pro subscriptions are billed in advance through Stripe. You authorise recurring charges on the
          payment method you provide until you cancel. Cancel at any time from Settings → Plan & Billing,
          which opens the Stripe Customer Portal. Cancellation takes effect at the end of the current
          billing period.
        </p>
        <p>
          We use Stripe Tax to calculate and collect applicable sales tax, VAT, or GST; taxes are added to
          the displayed price where required.
        </p>
      </Section>

      <Section title="6. Refunds">
        <p>
          If you believe you were charged in error, or you're unhappy within 7 days of a payment, email{" "}
          <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">support@tabgrove.com</a>{" "}
          and we'll issue a pro-rated refund for the current period, no questions asked. After 7 days,
          cancellation stops future billing but does not refund the current period.
        </p>
      </Section>

      <Section title="7. Acceptable use">
        <p>You agree not to:</p>
        <ul>
          <li>Use Tabgrove to store illegal content or content that infringes third-party rights.</li>
          <li>Attempt to access other users' data, reverse-engineer our security, or overload the service.</li>
          <li>Resell, sublicense, or distribute Tabgrove or its code.</li>
        </ul>
        <p>
          We may suspend or terminate accounts that violate this section; where possible we'll give notice
          first.
        </p>
      </Section>

      <Section title="8. Your content, your data">
        <p>
          You retain full ownership of everything you save in Tabgrove. We claim no license over your items
          beyond what's necessary to store and display them back to you. Free-plan data lives in Chrome's
          encrypted storage on your device; Pro-plan data lives in our Supabase database under strict
          row-level access controls.
        </p>
      </Section>

      <Section title="9. Our intellectual property">
        <p>
          The Tabgrove name, logo, website, extension code, and marketing materials are our intellectual
          property. These Terms grant you a personal, non-transferable, non-exclusive licence to use the
          extension for its intended purpose. No other rights are granted.
        </p>
      </Section>

      <Section title="10. Service availability">
        <p>
          We aim for the service to be available and reliable but we make no uptime guarantee. Free-plan
          functionality is entirely local and works offline. Pro sync depends on Supabase and may be
          briefly unavailable during maintenance or incidents.
        </p>
      </Section>

      <Section title="11. Disclaimers">
        <p>
          Tabgrove is provided "as is" and "as available". To the maximum extent permitted by law we
          disclaim all warranties, express or implied, including merchantability, fitness for a particular
          purpose, and non-infringement. We don't warrant that the service will be uninterrupted,
          error-free, or free of data loss — <strong>keep your own backups of anything you cannot afford
          to lose</strong>.
        </p>
      </Section>

      <Section title="12. Limitation of liability">
        <p>
          To the maximum extent permitted by applicable law, our total aggregate liability to you for any
          claim arising from or relating to the service is capped at the greater of (a) the amount you
          paid us in the twelve months preceding the claim, or (b) USD $50. We are not liable for
          indirect, incidental, consequential, special, or punitive damages, or for loss of data, profits,
          revenue, goodwill, or business opportunity.
        </p>
      </Section>

      <Section title="13. Indemnity">
        <p>
          You agree to indemnify and hold us harmless from any claim arising out of your misuse of the
          service, your violation of these Terms, or your infringement of another party's rights.
        </p>
      </Section>

      <Section title="14. Governing law and disputes">
        <p>
          These Terms are governed by the laws of the Republic of Poland, without regard to its
          conflict-of-laws rules. Any dispute not resolved through good-faith discussion shall be
          brought before the competent courts of the Republic of Poland. If you are a consumer
          resident in the European Union, the United Kingdom, or another jurisdiction with
          mandatory consumer-protection laws, nothing in this section deprives you of rights you
          have under those laws.
        </p>
      </Section>

      <Section title="15. Changes to these Terms">
        <p>
          We may update these Terms to reflect changes to the service or for legal reasons. Material
          changes will be announced via the extension and this page's "Last updated" date. Continued use
          after changes constitutes acceptance. If you don't accept an update, stop using the service and
          — for Pro users — cancel your subscription.
        </p>
      </Section>

      <Section title="16. Contact">
        <p>
          Questions about these Terms:{" "}
          <a href="mailto:support@tabgrove.com" className="text-accent hover:underline">support@tabgrove.com</a>.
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
