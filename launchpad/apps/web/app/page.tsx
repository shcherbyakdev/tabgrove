import type { ReactNode } from "react"

export default function HomePage() {
  return (
    <div className="space-y-24">
      <Hero />
      <Features />
      <Pricing />
      <FaqTeaser />
      <Cta />
    </div>
  )
}

const Hero = () => (
  <section className="space-y-8 pt-8 text-center sm:pt-12">
    <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs text-text-secondary">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
      Chrome extension · MVP live soon
    </div>
    <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight sm:text-7xl">
      Open a tab.
      <br />
      <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
        Know what matters today.
      </span>
    </h1>
    <p className="mx-auto max-w-2xl text-base text-text-secondary sm:text-lg">
      Launchpad replaces your Chrome new tab with a daily command center. Save links, tasks, and notes
      with context — then actually return to them.
    </p>
    <div className="flex items-center justify-center gap-3 pt-2">
      <a
        href="https://chrome.google.com/webstore/detail/launchpad"
        className="rounded-full bg-accent px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-hover hover:shadow-lg hover:shadow-accent/30"
      >
        Install free
      </a>
      <a
        href="#features"
        className="rounded-full border border-border px-6 py-3 text-sm font-semibold text-text-secondary transition-colors hover:border-border-hover hover:text-text"
      >
        See how it works
      </a>
    </div>
  </section>
)

const Features = () => (
  <section id="features" className="space-y-12">
    <div className="text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-text-muted">What makes it different</p>
      <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
        A planner that lives where you already work
      </h2>
    </div>
    <div className="grid gap-6 sm:grid-cols-2">
      <FeatureCard
        title="Capture takes 2 seconds, not 20"
        body="Cmd+Shift+S opens a pre-filled popup. Add intent and a scheduled date before you forget why you saved it. Way more useful than a browser bookmark."
      />
      <FeatureCard
        title="Your new tab is actionable"
        body="See what's due today the moment you open a tab. Not a clock. Not a wallpaper. Not an empty search bar."
      />
      <FeatureCard
        title="Context lives with the item"
        body="Every saved item can have intent notes and screenshots. Open it three days later and immediately remember why it mattered."
      />
      <FeatureCard
        title="Local-first, sync when you want it"
        body="Free users' data never leaves their browser. Sign in for cross-device sync. No account required to get full value."
      />
    </div>
  </section>
)

const FeatureCard = ({ title, body }: { title: string; body: string }) => (
  <div className="rounded-2xl border border-border bg-surface p-6">
    <h3 className="font-display text-lg font-semibold">{title}</h3>
    <p className="mt-2 text-sm text-text-secondary leading-relaxed">{body}</p>
  </div>
)

const Pricing = () => (
  <section className="space-y-10">
    <div className="text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-text-muted">Pricing</p>
      <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
        Free to start. Pro when you need sync.
      </h2>
    </div>
    <div className="mx-auto grid max-w-3xl gap-6 sm:grid-cols-2">
      <PlanCard
        name="Free"
        price="$0"
        blurb="Everything local, forever"
        bullets={[
          "All core features",
          "Up to 30 items",
          "Up to 20 spaces",
          "10 screenshots",
          "Light + dark themes",
        ]}
      />
      <PlanCard
        name="Pro"
        price="$3/mo"
        priceSub="or $28/year"
        blurb="Unlock cloud sync"
        accent
        bullets={[
          "Cross-device cloud sync",
          "Unlimited items",
          "500 screenshots",
          "Priority support",
          "Everything in Free",
        ]}
      />
    </div>
  </section>
)

const PlanCard = ({
  name,
  price,
  priceSub,
  blurb,
  bullets,
  accent,
}: {
  name: string
  price: string
  priceSub?: string
  blurb: string
  bullets: string[]
  accent?: boolean
}) => (
  <div
    className={`flex flex-col gap-5 rounded-2xl border p-6 ${
      accent ? "border-accent/40 bg-accent-subtle" : "border-border bg-surface"
    }`}
  >
    <div>
      <p className="font-mono text-xs uppercase tracking-widest text-text-muted">{name}</p>
      <p className="mt-2 font-display text-3xl font-bold">
        {price}
        {priceSub && <span className="ml-2 text-sm font-normal text-text-muted">{priceSub}</span>}
      </p>
      <p className="mt-1 text-sm text-text-secondary">{blurb}</p>
    </div>
    <ul className="space-y-2 text-sm">
      {bullets.map((b) => (
        <li key={b} className="flex items-start gap-2.5">
          <Check /> <span className="text-text-secondary">{b}</span>
        </li>
      ))}
    </ul>
  </div>
)

const Check = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-accent">
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

const FaqTeaser = () => (
  <section className="mx-auto max-w-3xl space-y-8">
    <div className="text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-text-muted">Common questions</p>
      <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
        Answers before you install
      </h2>
    </div>
    <div className="space-y-3">
      <FaqItem
        q="Does Launchpad read my browsing history?"
        a="No. Launchpad only accesses the title and URL of a tab when you explicitly trigger the save popup. The optional history permission (off by default) lets you surface your most-visited sites as shortcuts, and nothing leaves your device."
      />
      <FaqItem
        q="What happens when I uninstall?"
        a="Local data (free plan) is removed with the extension. If you signed in for Pro sync, your Supabase data stays in your account until you request deletion via support@launchpad.app."
      />
      <FaqItem
        q="Is my data encrypted?"
        a="Free-tier data lives in Chrome's built-in encrypted storage. Pro sync uses Supabase with TLS in transit and at rest."
      />
      <FaqItem
        q="Can I cancel Pro anytime?"
        a="Yes. Click Manage subscription in Settings to open the Stripe billing portal. Cancellation is immediate at period end; no retention games."
      />
    </div>
    <div className="text-center">
      <a href="/support" className="text-sm text-accent hover:underline">See all FAQ →</a>
    </div>
  </section>
)

const FaqItem = ({ q, a }: { q: ReactNode; a: ReactNode }) => (
  <details className="group rounded-xl border border-border bg-surface p-5 [&_summary::-webkit-details-marker]:hidden">
    <summary className="flex cursor-pointer items-center justify-between font-semibold">
      <span>{q}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-text-muted transition-transform group-open:rotate-180">
        <polyline points="6 9 12 15 18 9" />
      </svg>
    </summary>
    <p className="mt-3 text-sm text-text-secondary leading-relaxed">{a}</p>
  </details>
)

const Cta = () => (
  <section className="rounded-2xl border border-accent/30 bg-gradient-to-br from-indigo-500/10 to-purple-500/5 p-10 text-center">
    <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Reclaim your new tab</h2>
    <p className="mx-auto mt-3 max-w-xl text-text-secondary">
      Free, takes 10 seconds to install, and works immediately. Sign in later if you want sync.
    </p>
    <a
      href="https://chrome.google.com/webstore/detail/launchpad"
      className="mt-6 inline-block rounded-full bg-accent px-8 py-3 text-sm font-semibold text-white transition-all hover:bg-accent-hover hover:shadow-lg hover:shadow-accent/30"
    >
      Install Launchpad free
    </a>
  </section>
)
