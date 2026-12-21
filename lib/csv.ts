import { itemsSummary } from "@/lib/format"
import type { Order } from "@/lib/types"

function cell(value: string | number | null | undefined) {
  const text = value == null ? "" : String(value)
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

export function ordersToCsv(orders: Order[]) {
  const header = [
    "order_number",
    "created_at",
    "customer_name",
    "phone",
    "email",
    "pickup_date",
    "member",
    "items",
    "total_cad",
    "approval",
    "payment_choice",
    "notify_events",
    "paid",
    "payment_method",
    "picked_up",
    "notes",
    "source",
  ]
  const lines = orders.map((order) =>
    [
      order.orderNumber,
      order.createdAt,
      order.customerName,
      order.phone,
      order.email,
      order.pickupDate,
      order.memberName,
      itemsSummary(order.items),
      (order.totalCents / 100).toFixed(2),
      order.approvalStatus,
      order.paymentChoice,
      order.notifyEvents ? "yes" : "no",
      order.paid ? "yes" : "no",
      order.paymentMethod ?? "",
      order.pickedUp ? "yes" : "no",
      order.notes,
      order.source,
    ]
      .map(cell)
      .join(","),
  )
  return `\uFEFF${[header.join(","), ...lines].join("\r\n")}\r\n`
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
