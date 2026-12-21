import type { Metadata } from "next"
import { connection } from "next/server"
import { Suspense } from "react"

import { LoadingState } from "@/components/loading-state"
import { PublicSale } from "@/components/public-sale"
import { getCatalog } from "@/lib/db"

export const metadata: Metadata = {
  title: "Order ham",
  description:
    "Place a ham sale order with the Shakespeare Optimist Club. Bone-in or Black Forest ham, $20. Sauerkraut, $5. Pickup January 13 or January 20, 2027.",
}

export default function HomePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading the ham sale" />}>
      <SaleLoader />
    </Suspense>
  )
}

async function SaleLoader() {
  await connection()
  const catalog = await getCatalog(false)
  return (
    <PublicSale
      initial={{
        ...catalog,
        settings: { ...catalog.settings, adminEmail: "" },
        members: catalog.members.map((member) => ({ ...member, email: null })),
      }}
    />
  )
}
