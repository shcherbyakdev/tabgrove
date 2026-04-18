import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Success — Tabgrove",
  description: "Action completed successfully.",
}

export default function PaymentSuccessPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center text-center">
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
        All good
      </h1>
      <p className="mt-4 text-text-secondary">
        You can close this tab and return to the extension.
      </p>
      <a
        href="/"
        className="mt-10 rounded-full bg-accent px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
      >
        Back to home
      </a>
    </div>
  )
}
