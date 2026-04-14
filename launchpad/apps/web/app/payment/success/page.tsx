import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "You're in — Launchpad Pro",
  description: "Welcome to Launchpad Pro. Your account is now syncing across devices.",
}

export default function PaymentSuccessPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center text-center">
      <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-success-subtle">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-success"
          aria-hidden="true"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      </div>

      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
        You&apos;re in — welcome to Pro
      </h1>

      <p className="mt-4 text-text-secondary">
        Your subscription is active. Open a new tab — your Pro features are unlocked and your data
        is syncing across devices.
      </p>

      <p className="mt-6 text-sm text-text-muted">
        It can take up to 10 seconds for the extension to pick up the change. If you don&apos;t see
        Pro status in your settings, refresh the new tab once.
      </p>

      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        <a
          href="/"
          className="rounded-full bg-accent px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          Back to home
        </a>
        <a
          href="/support"
          className="rounded-full border border-border px-5 py-2 text-sm text-text-secondary transition-colors hover:border-border-hover hover:text-text"
        >
          Need help?
        </a>
      </div>
    </div>
  )
}
