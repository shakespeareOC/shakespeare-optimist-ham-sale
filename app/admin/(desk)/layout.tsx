import { AdminShell } from "@/components/admin-shell"

export default function DeskLayout({ children }: LayoutProps<"/admin">) {
  return <AdminShell>{children}</AdminShell>
}
