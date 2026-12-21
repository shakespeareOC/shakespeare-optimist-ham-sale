export type Product = {
  id: string
  name: string
  description: string
  priceCents: number
  active: boolean
  sortOrder: number
}

export type Member = {
  id: string
  name: string
  email: string | null
  active: boolean
}

export type ApprovalStatus = "pending" | "approved" | "declined"

export type Settings = {
  clubName: string
  contactName: string
  contactPhone: string
  location: string
  orderDeadline: string
  pickupDates: string[]
  orderingOpen: boolean
  adminEmail: string
  etransferEmail: string
  notifyCustomer: boolean
}

export type Catalog = {
  settings: Settings
  products: Product[]
  members: Member[]
}

export type OrderItem = {
  id: string
  productId: string | null
  productName: string
  unitPriceCents: number
  quantity: number
  lineTotalCents: number
}

export type PaymentMethod = "cash" | "etransfer"

export type Order = {
  id: string
  orderNumber: number
  customerName: string
  phone: string
  email: string | null
  pickupDate: string
  memberId: string | null
  memberName: string | null
  notes: string
  approvalStatus: ApprovalStatus
  decidedAt: string | null
  paymentChoice: PaymentMethod
  notifyEvents: boolean
  paid: boolean
  paymentMethod: PaymentMethod | null
  pickedUp: boolean
  source: "public" | "desk"
  createdAt: string
  updatedAt: string
  items: OrderItem[]
  totalCents: number
}

export type OrderQuery = {
  q?: string
  pickupDate?: string
  memberId?: string
  paid?: string
  pickedUp?: string
  approval?: string
  sort?: string
}

export type OrderList = {
  orders: Order[]
  pickupDates: string[]
}

export type ProductTotal = {
  productId: string | null
  name: string
  quantity: number
  totalCents: number
}

export type PickupTotal = {
  date: string
  orderCount: number
  totalCents: number
  unpaidCents: number
}

export type MemberTotal = {
  memberId: string | null
  name: string
  orderCount: number
  totalCents: number
}

export type Stats = {
  orderCount: number
  totalCents: number
  paidCents: number
  unpaidCents: number
  products: ProductTotal[]
  pickups: PickupTotal[]
  members: MemberTotal[]
  pendingCount: number
  orderingOpen: boolean
  orderDeadline: string
  adminEmail: string
  etransferEmail: string
  emailMode: "resend" | "smtp" | "outbox"
  location: string
  contactName: string
  contactPhone: string
  clubName: string
}

export type OrderWrite = {
  customerName: string
  phone: string
  email: string | null
  pickupDate: string
  memberId: string | null
  notes: string
  paymentChoice: PaymentMethod
  notifyEvents: boolean
  items: { productId: string; quantity: number }[]
}

export type IncomingPayment = {
  id: string
  senderName: string
  amountCents: number
  memo: string
  paidOn: string
  orderId: string | null
  orderNumber: number | null
  customerName: string | null
  matchNote: string
  createdAt: string
}

export type StoredEmail = {
  id: string
  toAddress: string
  subject: string
  html: string
  text: string
  createdAt: string
}

export type OrderPatch = {
  customerName?: string
  phone?: string
  email?: string | null
  pickupDate?: string
  memberId?: string | null
  notes?: string
  items?: { productId: string; quantity: number }[]
  paid?: boolean
  paymentMethod?: PaymentMethod | null
  pickedUp?: boolean
}
