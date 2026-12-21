import type { Metadata } from "next"

import { PickupIndex } from "@/components/pickup-sheet"

export const metadata: Metadata = { title: "Pickup sheets" }

export default function PickupPage() {
  return <PickupIndex />
}
