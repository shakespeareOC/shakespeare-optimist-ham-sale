import type { Metadata } from "next"

import { Dashboard } from "@/components/dashboard"

export const metadata: Metadata = { title: "Member desk" }

export default function DeskPage() {
  return <Dashboard />
}
