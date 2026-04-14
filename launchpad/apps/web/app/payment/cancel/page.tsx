import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Checkout cancelled — Launchpad",
  description: "No charge was made. You can upgrade to Pro any time from the extension settings.",
}

export default function PaymentCancelPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center text-center">
      <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-full bg-elevated">
        <svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-text-muted"
          aria-hidden="true"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </div>

      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
        No charge made
      </h1>

      <p className="mt-4 text-text-secondary">
        You cancelled checkout — your card wasn&apos;t touched. The free tier covers up to 30 items
        and stays free forever.
      </p>

      <p className="mt-6 text-sm text-text-muted">
        If something on the checkout page didn&apos;t work, let us know — we&apos;ll fix it.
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
          Tell us what went wrong
        </a>
      </div>
    </div>
  )
}
