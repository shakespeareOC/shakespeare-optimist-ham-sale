import type { Metadata } from "next"
import { Suspense } from "react"

import { LoadingState } from "@/components/loading-state"
import { EditSale } from "@/components/sale-entry"

export const metadata: Metadata = { title: "Edit order" }

export default function EditOrderPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading order" />}>
      <EditSale />
    </Suspense>
  )
}
