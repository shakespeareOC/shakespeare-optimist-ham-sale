export function LoadingState({ label }: { label: string }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-8" role="status">
      <p className="text-sm font-bold text-navy">{label}</p>
      <div className="h-24 animate-pulse rounded-2xl bg-white" />
      <div className="h-40 animate-pulse rounded-2xl bg-white" />
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string
  onRetry?: () => void
}) {
  return (
    <div className="rounded-2xl border border-sale-red/30 bg-white p-5" role="alert">
      <p className="font-extrabold text-sale-red">Something got stuck</p>
      <p className="mt-1 text-sm">{message}</p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 text-sm font-extrabold text-navy underline"
        >
          Try again
        </button>
      ) : null}
    </div>
  )
}
