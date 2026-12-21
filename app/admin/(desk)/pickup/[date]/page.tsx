import type { Metadata } from "next"
import { Suspense } from "react"

import { LoadingState } from "@/components/loading-state"
import { PickupSheet } from "@/components/pickup-sheet"

export const metadata: Metadata = { title: "Pickup sheet" }

export default function PickupDatePage() {
  return (
    <Suspense fallback={<LoadingState label="Building the pickup sheet" />}>
      <PickupSheet />
    </Suspense>
  )
}
