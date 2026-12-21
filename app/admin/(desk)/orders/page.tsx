import type { Metadata } from "next"

import { OrdersManager } from "@/components/orders-manager"

export const metadata: Metadata = { title: "Orders" }

export default function OrdersPage() {
  return <OrdersManager />
}
