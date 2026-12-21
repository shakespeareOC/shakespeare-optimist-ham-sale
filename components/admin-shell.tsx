"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Suspense, useEffect, useState } from "react"
import {
  CalendarCheck,
  ClipboardList,
  LayoutDashboard,
  Menu,
  type LucideIcon,
} from "lucide-react"

import { ClubLockup } from "@/components/brand"
import { LoadingState } from "@/components/loading-state"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { api } from "@/lib/client"
import { cn } from "@/lib/utils"

const tabs: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Desk", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList },
  { href: "/admin/pickup", label: "Pickup", icon: CalendarCheck },
]

export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [more, setMore] = useState(false)

  useEffect(() => {
    api("/api/auth/me")
      .then(() => setReady(true))
      .catch(() => router.replace("/admin/login"))
  }, [router])

  async function logout() {
    await api("/api/auth/logout", { method: "POST" })
    router.replace("/admin/login")
  }

  return (
    <div className="min-h-full bg-cream">
      {ready ? null : <LoadingState label="Checking the member desk" />}
      <div className={ready ? undefined : "hidden"}>
        <header className="no-print bg-navy text-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
            <ClubLockup href="/admin" light />
            <Suspense fallback={null}>
              <DeskNav onLogout={logout} onMore={() => setMore(true)} />
            </Suspense>
          </div>
          <div className="h-1.5 bg-gold" />
        </header>
        <main className="mx-auto w-full max-w-5xl px-4 py-5 pb-28 md:pb-10">{children}</main>
        <Dialog open={more} onOpenChange={setMore}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Member desk</DialogTitle>
            </DialogHeader>
            <div className="grid gap-2">
            <MoreLink href="/admin/members" onClick={() => setMore(false)}>
              Members
            </MoreLink>
            <MoreLink href="/admin/settings" onClick={() => setMore(false)}>
              Settings
            </MoreLink>
            <MoreLink href="/admin/messages" onClick={() => setMore(false)}>
              Saved emails
            </MoreLink>
              <MoreLink href="/" onClick={() => setMore(false)}>
                Public order page
              </MoreLink>
              <Button type="button" variant="outline" onClick={logout}>
                Log out
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              Anyone with the club password can change orders, prices, and the member list.
            </p>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

function DeskNav({ onLogout, onMore }: { onLogout: () => void; onMore: () => void }) {
  const pathname = usePathname()
  return (
    <>
      <nav className="hidden items-center gap-1 md:flex">
        {tabs.map((tab) => (
          <TopLink key={tab.href} href={tab.href} pathname={pathname}>
            {tab.label}
          </TopLink>
        ))}
        <TopLink href="/admin/members" pathname={pathname}>
          Members
        </TopLink>
        <TopLink href="/admin/settings" pathname={pathname}>
          Settings
        </TopLink>
        <button type="button" onClick={onLogout} className="rounded-full px-3 py-2 text-sm font-bold text-gold">
          Log out
        </button>
      </nav>
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="flex">
          {tabs.map((tab) => {
            const active = isActive(pathname, tab.href)
            const Icon = tab.icon
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-1 flex-col items-center gap-1 px-1 py-2 text-xs font-extrabold",
                  active ? "text-navy" : "text-muted-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
                {tab.label}
              </Link>
            )
          })}
          <button
            type="button"
            onClick={onMore}
            className="flex flex-1 flex-col items-center gap-1 px-1 py-2 text-xs font-extrabold text-muted-foreground"
          >
            <Menu className="h-5 w-5" />
            More
          </button>
        </div>
      </nav>
    </>
  )
}

function isActive(pathname: string, href: string) {
  if (href === "/admin") return pathname === "/admin"
  return pathname === href || pathname.startsWith(`${href}/`)
}

function TopLink({
  href,
  pathname,
  children,
}: {
  href: string
  pathname: string
  children: React.ReactNode
}) {
  const active = isActive(pathname, href)
  return (
    <Link
      href={href}
      className={cn(
        "rounded-full px-3 py-2 text-sm font-bold",
        active ? "bg-gold text-navy" : "text-white",
      )}
    >
      {children}
    </Link>
  )
}

function MoreLink({
  href,
  children,
  onClick,
}: {
  href: string
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className="rounded-xl border bg-secondary px-4 py-3 text-base font-extrabold text-navy"
    >
      {children}
    </Link>
  )
}
