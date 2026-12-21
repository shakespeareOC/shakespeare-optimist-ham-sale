"use client"

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-5xl tracking-wide text-navy">TRY AGAIN</h1>
      <p className="mt-2">The sale page hit a snag.</p>
      <button type="button" onClick={reset} className="mt-4 font-extrabold text-navy underline">
        Try again
      </button>
    </div>
  )
}
