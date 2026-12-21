import Link from "next/link"

export function OptimistMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <polygon
        points="32.00,2.00 53.21,10.79 62.00,32.00 53.21,53.21 32.00,62.00 10.79,53.21 2.00,32.00 10.79,10.79"
        fill="#0B2F6B"
      />
      <polygon
        points="32.00,9.00 48.26,15.74 55.00,32.00 48.26,48.26 32.00,55.00 15.74,48.26 9.00,32.00 15.74,15.74"
        fill="#FFD000"
      />
      <polygon
        points="32.00,17.00 42.61,21.39 47.00,32.00 42.61,42.61 32.00,47.00 21.39,42.61 17.00,32.00 21.39,21.39"
        fill="#0B2F6B"
      />
      <circle cx="32" cy="32" r="6" fill="#FFD000" />
    </svg>
  )
}

export function ClubLockup({ href = "/", light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="flex min-w-0 items-center gap-3">
      <span className="rounded-xl bg-white p-1 shadow-sm">
        <OptimistMark className="h-11 w-11" />
      </span>
      <span className="min-w-0">
        <span className={`block truncate text-sm font-extrabold leading-tight ${light ? "text-white" : "text-navy"}`}>
          Shakespeare Optimist Club
        </span>
        <span className={`block text-xs font-semibold ${light ? "text-gold" : "text-muted-foreground"}`}>
          Shakespeare, Ontario
        </span>
      </span>
    </Link>
  )
}
