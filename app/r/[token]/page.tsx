import { Suspense } from "react"

import { DecideClient } from "@/components/decide-client"

export default function DecisionPage() {
  return (
    <Suspense fallback={<p className="p-8 text-3xl font-extrabold text-navy">Saving your answer…</p>}>
      <DecideClient />
    </Suspense>
  )
}
