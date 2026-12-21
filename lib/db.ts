import "server-only"

import fs from "fs"
import path from "path"
import Database from "better-sqlite3"
import { connection } from "next/server"

import { isOrderingOpen, sumCents } from "@/lib/format"
import { FieldError } from "@/lib/http-error"
import type {
  Catalog,
  IncomingPayment,
  Member,
  MemberTotal,
  Order,
  OrderItem,
  OrderList,
  OrderPatch,
  OrderQuery,
  OrderWrite,
  PickupTotal,
  Product,
  ProductTotal,
  Settings,
  Stats,
  StoredEmail,
} from "@/lib/types"

type Sql = Database.Database

type ProductRow = {
  id: string
  name: string
  description: string
  price_cents: number
  active: number
  sort_order: number
}

type MemberRow = {
  id: string
  name: string
  email: string | null
  active: number
  created_at: string
}

type SettingsRow = {
  club_name: string
  contact_name: string
  contact_phone: string
  location: string
  order_deadline: string
  pickup_dates: string
  admin_email: string
  etransfer_email: string
  notify_customer: number
}

type OrderRow = {
  id: string
  order_number: number
  customer_name: string
  phone: string
  email: string | null
  pickup_date: string
  member_id: string | null
  member_name: string | null
  notes: string
  approval_status: string
  decided_at: string | null
  payment_choice: string | null
  notify_events: number
  paid: number
  payment_method: string | null
  picked_up: number
  source: string
  created_at: string
  updated_at: string
}

type ItemRow = {
  id: string
  order_id: string
  product_id: string | null
  product_name: string
  unit_price_cents: number
  quantity: number
}

let database: Sql | null = null

async function getDb() {
  await connection()
  if (database) return database
  const dbPath = process.env.SQLITE_PATH?.trim() || "/tmp/ham-sale.db"
  fs.mkdirSync(path.dirname(dbPath), { recursive: true })
  const next = new Database(dbPath)
  next.pragma("journal_mode = WAL")
  next.pragma("foreign_keys = ON")
  next.pragma("busy_timeout = 5000")
  migrate(next)
  database = next
  return next
}

function migrate(db: Sql) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      price_cents INTEGER NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_number INTEGER NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      pickup_date TEXT NOT NULL,
      member_id TEXT,
      member_name TEXT,
      notes TEXT NOT NULL DEFAULT '',
      paid INTEGER NOT NULL DEFAULT 0,
      payment_method TEXT,
      picked_up INTEGER NOT NULL DEFAULT 0,
      source TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id TEXT,
      product_name TEXT NOT NULL,
      unit_price_cents INTEGER NOT NULL,
      quantity INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      club_name TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      location TEXT NOT NULL,
      order_deadline TEXT NOT NULL,
      pickup_dates TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      sender_name TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      memo TEXT NOT NULL DEFAULT '',
      paid_on TEXT NOT NULL,
      order_id TEXT,
      match_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS outbox (
      id TEXT PRIMARY KEY,
      to_address TEXT NOT NULL,
      subject TEXT NOT NULL,
      html TEXT NOT NULL,
      body_text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_pickup ON orders(pickup_date);
    CREATE INDEX IF NOT EXISTS idx_orders_member ON orders(member_id);
    CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);
  `)

  ensureSaleColumns(db)

  const existing = db.prepare("SELECT id FROM app_settings WHERE id = 1").get()
  if (existing) {
    tidySaleDefaults(db)
    return
  }

  const now = new Date().toISOString()
  const seed = db.transaction(() => {
    db.prepare(
      `INSERT INTO app_settings (
        id, club_name, contact_name, contact_phone, location, order_deadline, pickup_dates,
        admin_email, etransfer_email, notify_customer
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    ).run(
      "Shakespeare Optimist Club",
      "Gary W",
      "519-272-9140",
      "Shakespeare Optimist Hall",
      "2027-01-13T23:59:59-05:00",
      JSON.stringify(["2027-01-13", "2027-01-20"]),
      process.env.ADMIN_EMAIL?.trim() || "",
      process.env.ETRANSFER_EMAIL?.trim() || "",
    )

    const insertProduct = db.prepare(
      `INSERT INTO products (id, name, description, price_cents, active, sort_order, created_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`,
    )
    insertProduct.run(crypto.randomUUID(), "Bone-in Ham", "About 2–3 lb", 2000, 1, now)
    insertProduct.run(crypto.randomUUID(), "Boneless / Black Forest Ham", "About 2–3 lb", 2000, 2, now)
    insertProduct.run(
      crypto.randomUUID(),
      "Sauerkraut",
      "From Tavistock Men’s Club",
      500,
      3,
      now,
    )

    const insertMember = db.prepare(
      `INSERT INTO members (id, name, email, active, created_at) VALUES (?, ?, ?, 1, ?)`,
    )
    insertMember.run(crypto.randomUUID(), "Gary W", null, now)
    insertMember.run(crypto.randomUUID(), "Trevor Glaab", null, now)
    insertMember.run(crypto.randomUUID(), "Jeremy Witzel", null, now)
    insertMember.run(crypto.randomUUID(), "Jeff Skubowius", null, now)
  })
  seed()
  applyApproverEmails(db)
}

function columnNames(db: Sql, table: string) {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((column) => column.name)
}

function ensureSaleColumns(db: Sql) {
  const add = (table: string, name: string, definition: string) => {
    if (!columnNames(db, table).includes(name)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${definition}`)
    }
  }
  add("members", "email", "email TEXT")
  add("orders", "approval_status", "approval_status TEXT NOT NULL DEFAULT 'pending'")
  add("orders", "decided_at", "decided_at TEXT")
  add("orders", "payment_choice", "payment_choice TEXT")
  add("orders", "notify_events", "notify_events INTEGER NOT NULL DEFAULT 0")
  add("app_settings", "admin_email", "admin_email TEXT NOT NULL DEFAULT ''")
  add("app_settings", "etransfer_email", "etransfer_email TEXT NOT NULL DEFAULT ''")
  add("app_settings", "notify_customer", "notify_customer INTEGER NOT NULL DEFAULT 1")
}

function tidySaleDefaults(db: Sql) {
  db.prepare("UPDATE products SET name = 'Boneless / Black Forest Ham' WHERE lower(name) = 'black forest ham'").run()
  const adminEmail = process.env.ADMIN_EMAIL?.trim() || ""
  const etransferEmail = process.env.ETRANSFER_EMAIL?.trim() || ""
  if (etransferEmail) {
    db.prepare(
      `UPDATE app_settings
       SET etransfer_email = ?
       WHERE etransfer_email IS NULL OR etransfer_email = '' OR etransfer_email = 'etransfer@example.com'`,
    ).run(etransferEmail)
  }
  if (adminEmail) {
    db.prepare(
      `UPDATE app_settings
       SET admin_email = ?
       WHERE admin_email IS NULL OR admin_email = '' OR admin_email = 'hamsale@example.com'`,
    ).run(adminEmail)
  }
  renameTreasurerMember(db)
  const now = new Date().toISOString()
  const ensureMember = db.prepare(
    `INSERT INTO members (id, name, email, active, created_at)
     SELECT ?, ?, NULL, 1, ?
     WHERE NOT EXISTS (SELECT 1 FROM members WHERE lower(name) = lower(?))`,
  )
  ensureMember.run(crypto.randomUUID(), "Jeremy Witzel", now, "Jeremy Witzel")
  ensureMember.run(crypto.randomUUID(), "Jeff Skubowius", now, "Jeff Skubowius")
  ensureMember.run(crypto.randomUUID(), "Trevor Glaab", now, "Trevor Glaab")
  applyApproverEmails(db)
}

function renameTreasurerMember(db: Sql) {
  const jeff = db.prepare("SELECT id FROM members WHERE lower(name) = lower(?)").get("Jeff Skubowius")
  if (jeff) return
  const treasurer = db
    .prepare("SELECT id FROM members WHERE lower(name) = lower(?)")
    .get("Optimist Club Treasurer") as { id: string } | undefined
  if (!treasurer) return
  db.prepare("UPDATE members SET name = ? WHERE id = ?").run("Jeff Skubowius", treasurer.id)
  db.prepare(
    `UPDATE orders
     SET member_name = ?
     WHERE member_id = ? OR lower(IFNULL(member_name, '')) = lower(?)`,
  ).run("Jeff Skubowius", treasurer.id, "Optimist Club Treasurer")
}

function parseApproverEmails(): Map<string, string> {
  const raw = process.env.APPROVER_EMAILS_JSON
  if (!raw?.trim()) return new Map()
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return new Map()
    const emails = new Map<string, string>()
    for (const [name, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value !== "string") continue
      const memberName = name.trim()
      const email = value.trim()
      if (!memberName || !email) continue
      emails.set(memberName.toLowerCase(), email)
    }
    return emails
  } catch {
    return new Map()
  }
}

function applyApproverEmails(db: Sql) {
  const emails = parseApproverEmails()
  if (emails.size === 0) return
  const members = db.prepare("SELECT id, name, email FROM members").all() as {
    id: string
    name: string
    email: string | null
  }[]
  const update = db.prepare("UPDATE members SET email = ? WHERE id = ?")
  for (const member of members) {
    if (member.email?.trim()) continue
    const email = emails.get(member.name.trim().toLowerCase())
    if (!email) continue
    update.run(email, member.id)
  }
}

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    priceCents: row.price_cents,
    active: row.active === 1,
    sortOrder: row.sort_order,
  }
}

function mapMember(row: MemberRow): Member {
  return { id: row.id, name: row.name, email: row.email, active: row.active === 1 }
}

function readSettings(db: Sql): Settings {
  const row = db.prepare("SELECT * FROM app_settings WHERE id = 1").get() as SettingsRow
  const pickupDates = JSON.parse(row.pickup_dates) as string[]
  return {
    clubName: row.club_name,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    location: row.location,
    orderDeadline: row.order_deadline,
    pickupDates,
    orderingOpen: isOrderingOpen(row.order_deadline),
    adminEmail: row.admin_email,
    etransferEmail: row.etransfer_email,
    notifyCustomer: row.notify_customer !== 0,
  }
}

function mapItem(row: ItemRow): OrderItem {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    unitPriceCents: row.unit_price_cents,
    quantity: row.quantity,
    lineTotalCents: row.quantity * row.unit_price_cents,
  }
}

const orderSelect = `
  SELECT
    o.id, o.order_number, o.customer_name, o.phone, o.email, o.pickup_date,
    o.member_id, COALESCE(m.name, o.member_name) AS member_name,
    o.notes, o.approval_status, o.decided_at, o.payment_choice, o.notify_events,
    o.paid, o.payment_method, o.picked_up, o.source, o.created_at, o.updated_at
  FROM orders o
  LEFT JOIN members m ON m.id = o.member_id
`

function hydrate(db: Sql, rows: OrderRow[]): Order[] {
  if (rows.length === 0) return []
  const ids = rows.map((row) => row.id)
  const placeholders = ids.map(() => "?").join(",")
  const items = db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`)
    .all(...ids) as ItemRow[]
  const sorts = new Map(
    (db.prepare("SELECT id, sort_order FROM products").all() as { id: string; sort_order: number }[]).map(
      (row) => [row.id, row.sort_order],
    ),
  )
  const grouped = new Map<string, ItemRow[]>()
  for (const item of items) {
    const list = grouped.get(item.order_id) ?? []
    list.push(item)
    grouped.set(item.order_id, list)
  }
  return rows.map((row) => {
    const orderItems = (grouped.get(row.id) ?? [])
      .map(mapItem)
      .sort((a, b) => {
        const aSort = a.productId ? (sorts.get(a.productId) ?? 1000) : 1000
        const bSort = b.productId ? (sorts.get(b.productId) ?? 1000) : 1000
        return aSort - bSort || a.productName.localeCompare(b.productName)
      })
    return {
      id: row.id,
      orderNumber: row.order_number,
      customerName: row.customer_name,
      phone: row.phone,
      email: row.email,
      pickupDate: row.pickup_date,
      memberId: row.member_id,
      memberName: row.member_name,
      notes: row.notes,
      approvalStatus:
        row.approval_status === "approved" || row.approval_status === "declined"
          ? row.approval_status
          : "pending",
      decidedAt: row.decided_at,
      paymentChoice: row.payment_choice === "etransfer" ? "etransfer" : "cash",
      notifyEvents: row.notify_events === 1,
      paid: row.paid === 1,
      paymentMethod: row.payment_method === "cash" || row.payment_method === "etransfer"
        ? row.payment_method
        : null,
      pickedUp: row.picked_up === 1,
      source: row.source === "desk" ? "desk" : "public",
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      items: orderItems,
      totalCents: sumCents(orderItems),
    }
  })
}

function readOrder(db: Sql, id: string): Order | null {
  const row = db.prepare(`${orderSelect} WHERE o.id = ?`).get(id) as OrderRow | undefined
  if (!row) return null
  return hydrate(db, [row])[0] ?? null
}

function requireOrder(db: Sql, id: string): Order {
  const order = readOrder(db, id)
  if (!order) throw new FieldError("That order is no longer on the list.")
  return order
}

function resolveMember(db: Sql, memberId: string | null, allowInactiveId?: string | null) {
  if (!memberId) return { id: null as string | null, name: null as string | null }
  const member = db.prepare("SELECT * FROM members WHERE id = ?").get(memberId) as
    | MemberRow
    | undefined
  if (!member) throw new FieldError("Choose a club member from the list.")
  if (member.active !== 1 && member.id !== allowInactiveId) {
    throw new FieldError("That member is not on the selling list.")
  }
  return { id: member.id, name: member.name }
}

function priceItems(
  db: Sql,
  requested: { productId: string; quantity: number }[],
  existing: OrderItem[],
) {
  const products = db
    .prepare("SELECT * FROM products")
    .all() as ProductRow[]
  return requested.map((item) => {
    const product = products.find((row) => row.id === item.productId)
    const previous = existing.find((line) => line.productId === item.productId)
    if (!product && previous) {
      return {
        productId: previous.productId,
        productName: previous.productName,
        unitPriceCents: previous.unitPriceCents,
        quantity: item.quantity,
      }
    }
    if (!product) throw new FieldError("Choose items from the sale list.")
    if (product.active !== 1 && !previous) {
      throw new FieldError(`${product.name} is not for sale right now.`)
    }
    return {
      productId: product.id,
      productName: previous?.productName ?? product.name,
      unitPriceCents: previous?.unitPriceCents ?? product.price_cents,
      quantity: item.quantity,
    }
  })
}

function replaceItems(
  db: Sql,
  orderId: string,
  items: { productId: string | null; productName: string; unitPriceCents: number; quantity: number }[],
) {
  db.prepare("DELETE FROM order_items WHERE order_id = ?").run(orderId)
  const insert = db.prepare(
    `INSERT INTO order_items (id, order_id, product_id, product_name, unit_price_cents, quantity)
     VALUES (?, ?, ?, ?, ?, ?)`,
  )
  for (const item of items) {
    insert.run(
      crypto.randomUUID(),
      orderId,
      item.productId,
      item.productName,
      item.unitPriceCents,
      item.quantity,
    )
  }
}

export async function getCatalog(includeInactive = false): Promise<Catalog> {
  const db = await getDb()
  const settings = readSettings(db)
  const products = (
    db
      .prepare(
        `SELECT * FROM products ${includeInactive ? "" : "WHERE active = 1"} ORDER BY sort_order, name COLLATE NOCASE`,
      )
      .all() as ProductRow[]
  ).map(mapProduct)
  const members = (
    db
      .prepare(
        `SELECT * FROM members ${includeInactive ? "" : "WHERE active = 1"} ORDER BY name COLLATE NOCASE`,
      )
      .all() as MemberRow[]
  ).map(mapMember)
  return { settings, products, members }
}

export async function getSettings(): Promise<Settings> {
  const db = await getDb()
  return readSettings(db)
}

export async function updateSettings(input: {
  clubName: string
  contactName: string
  contactPhone: string
  location: string
  orderDeadline: string
  pickupDates: string[]
  adminEmail: string
  etransferEmail: string
  notifyCustomer: boolean
}): Promise<Settings> {
  const db = await getDb()
  db.prepare(
    `UPDATE app_settings
     SET club_name = ?, contact_name = ?, contact_phone = ?, location = ?, order_deadline = ?, pickup_dates = ?,
         admin_email = ?, etransfer_email = ?, notify_customer = ?
     WHERE id = 1`,
  ).run(
    input.clubName,
    input.contactName,
    input.contactPhone,
    input.location,
    input.orderDeadline,
    JSON.stringify(input.pickupDates),
    input.adminEmail,
    input.etransferEmail,
    input.notifyCustomer ? 1 : 0,
  )
  return readSettings(db)
}

export async function listProducts(): Promise<Product[]> {
  const db = await getDb()
  return (db.prepare("SELECT * FROM products ORDER BY sort_order, name COLLATE NOCASE").all() as ProductRow[]).map(
    mapProduct,
  )
}

function assertUniqueProductName(db: Sql, name: string, exceptId?: string) {
  const row = db
    .prepare("SELECT id FROM products WHERE lower(name) = lower(?) AND id != ?")
    .get(name, exceptId ?? "") as { id: string } | undefined
  if (row) throw new FieldError("There's already a product with that name.")
}

export async function createProduct(input: {
  name: string
  description: string
  priceCents: number
  active: boolean
}): Promise<Product> {
  const db = await getDb()
  assertUniqueProductName(db, input.name)
  const sort = db.prepare("SELECT COALESCE(MAX(sort_order), 0) + 1 AS n FROM products").get() as {
    n: number
  }
  const id = crypto.randomUUID()
  db.prepare(
    `INSERT INTO products (id, name, description, price_cents, active, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.name,
    input.description,
    input.priceCents,
    input.active ? 1 : 0,
    sort.n,
    new Date().toISOString(),
  )
  return mapProduct(db.prepare("SELECT * FROM products WHERE id = ?").get(id) as ProductRow)
}

export async function updateProduct(
  id: string,
  patch: Partial<{
    name: string
    description: string
    priceCents: number
    active: boolean
    sortOrder: number
  }>,
): Promise<Product> {
  const db = await getDb()
  const current = db.prepare("SELECT * FROM products WHERE id = ?").get(id) as ProductRow | undefined
  if (!current) throw new FieldError("That product is no longer on the list.")
  const name = patch.name ?? current.name
  if (patch.name) assertUniqueProductName(db, patch.name, id)
  db.prepare(
    `UPDATE products
     SET name = ?, description = ?, price_cents = ?, active = ?, sort_order = ?
     WHERE id = ?`,
  ).run(
    name,
    patch.description ?? current.description,
    patch.priceCents ?? current.price_cents,
    (patch.active ?? current.active === 1) ? 1 : 0,
    patch.sortOrder ?? current.sort_order,
    id,
  )
  return mapProduct(db.prepare("SELECT * FROM products WHERE id = ?").get(id) as ProductRow)
}

export async function deleteProduct(id: string) {
  const db = await getDb()
  const result = db.prepare("DELETE FROM products WHERE id = ?").run(id)
  if (result.changes === 0) throw new FieldError("That product is no longer on the list.")
}

export async function listMembers(): Promise<Member[]> {
  const db = await getDb()
  return (
    db.prepare("SELECT * FROM members ORDER BY name COLLATE NOCASE").all() as MemberRow[]
  ).map(mapMember)
}

function assertUniqueMemberName(db: Sql, name: string, exceptId?: string) {
  const row = db
    .prepare("SELECT id FROM members WHERE lower(name) = lower(?) AND id != ?")
    .get(name, exceptId ?? "") as { id: string } | undefined
  if (row) throw new FieldError("There's already a member with that name.")
}

export async function createMember(input: {
  name: string
  email: string | null
  active: boolean
}): Promise<Member> {
  const db = await getDb()
  assertUniqueMemberName(db, input.name)
  const id = crypto.randomUUID()
  db.prepare(`INSERT INTO members (id, name, email, active, created_at) VALUES (?, ?, ?, ?, ?)`).run(
    id,
    input.name,
    input.email,
    input.active ? 1 : 0,
    new Date().toISOString(),
  )
  return mapMember(db.prepare("SELECT * FROM members WHERE id = ?").get(id) as MemberRow)
}

export async function updateMember(
  id: string,
  patch: Partial<{ name: string; email: string | null; active: boolean }>,
): Promise<Member> {
  const db = await getDb()
  const current = db.prepare("SELECT * FROM members WHERE id = ?").get(id) as MemberRow | undefined
  if (!current) throw new FieldError("That member is no longer on the list.")
  if (patch.name) assertUniqueMemberName(db, patch.name, id)
  db.prepare("UPDATE members SET name = ?, email = ?, active = ? WHERE id = ?").run(
    patch.name ?? current.name,
    patch.email !== undefined ? patch.email : current.email,
    (patch.active ?? current.active === 1) ? 1 : 0,
    id,
  )
  return mapMember(db.prepare("SELECT * FROM members WHERE id = ?").get(id) as MemberRow)
}

export async function deleteMember(id: string) {
  const db = await getDb()
  const result = db.prepare("DELETE FROM members WHERE id = ?").run(id)
  if (result.changes === 0) throw new FieldError("That member is no longer on the list.")
}

export async function listOrders(query: OrderQuery): Promise<OrderList> {
  const db = await getDb()
  const where: string[] = []
  const params: unknown[] = []
  if (query.pickupDate) {
    where.push("o.pickup_date = ?")
    params.push(query.pickupDate)
  }
  if (query.memberId === "none") where.push("o.member_id IS NULL")
  else if (query.memberId) {
    where.push("o.member_id = ?")
    params.push(query.memberId)
  }
  if (query.paid === "paid") where.push("o.paid = 1")
  if (query.paid === "unpaid") where.push("o.paid = 0")
  if (query.approval === "pending" || query.approval === "approved" || query.approval === "declined") {
    where.push("o.approval_status = ?")
    params.push(query.approval)
  }
  if (query.pickedUp === "yes") where.push("o.picked_up = 1")
  if (query.pickedUp === "no") where.push("o.picked_up = 0")
  const q = query.q?.trim().replace(/^#/, "")
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, (mark) => `\\${mark}`)}%`
    where.push(`(
      o.customer_name LIKE ? ESCAPE '\\'
      OR o.phone LIKE ? ESCAPE '\\'
      OR IFNULL(o.email, '') LIKE ? ESCAPE '\\'
      OR o.notes LIKE ? ESCAPE '\\'
      OR CAST(o.order_number AS TEXT) LIKE ? ESCAPE '\\'
      OR IFNULL(m.name, '') LIKE ? ESCAPE '\\'
      OR IFNULL(o.member_name, '') LIKE ? ESCAPE '\\'
    )`)
    params.push(like, like, like, like, like, like, like)
  }
  const orderBy =
    query.sort === "name"
      ? "o.customer_name COLLATE NOCASE ASC, o.order_number ASC"
      : "o.created_at DESC"
  const sql = `${orderSelect} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY ${orderBy}`
  const rows = db.prepare(sql).all(...params) as OrderRow[]
  const pickupRows = db.prepare("SELECT DISTINCT pickup_date FROM orders").all() as {
    pickup_date: string
  }[]
  return {
    orders: hydrate(db, rows),
    pickupDates: pickupRows.map((row) => row.pickup_date).sort(),
  }
}

export async function getOrder(id: string): Promise<Order | null> {
  const db = await getDb()
  return readOrder(db, id)
}

export async function createOrder(
  input: OrderWrite,
  options: { source: "public" | "desk" },
): Promise<Order> {
  const db = await getDb()
  const settings = readSettings(db)
  if (options.source === "public" && !settings.orderingOpen) {
    throw new FieldError(
      `Ordering is closed. Questions? Call ${settings.contactName} at ${settings.contactPhone}.`,
    )
  }
  if (!settings.pickupDates.includes(input.pickupDate)) {
    throw new FieldError("Choose a pickup day.")
  }
  const id = db.transaction(() => {
    const member = resolveMember(db, input.memberId)
    const items = priceItems(db, input.items, [])
    const now = new Date().toISOString()
    const orderId = crypto.randomUUID()
    const number = (
      db.prepare("SELECT COALESCE(MAX(order_number), 0) + 1 AS n FROM orders").get() as { n: number }
    ).n
    db.prepare(
      `INSERT INTO orders (
        id, order_number, customer_name, phone, email, pickup_date, member_id, member_name,
        notes, approval_status, payment_choice, notify_events, paid, payment_method, picked_up, source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, 0, NULL, 0, ?, ?, ?)`,
    ).run(
      orderId,
      number,
      input.customerName,
      input.phone,
      input.email,
      input.pickupDate,
      member.id,
      member.name,
      input.notes,
      input.paymentChoice,
      input.notifyEvents ? 1 : 0,
      options.source,
      now,
      now,
    )
    replaceItems(db, orderId, items)
    return orderId
  }).immediate()
  return readOrder(db, id) as Order
}

export async function updateOrder(id: string, patch: OrderPatch): Promise<Order> {
  const db = await getDb()
  const settings = readSettings(db)
  db.transaction(() => {
    const current = requireOrder(db, id)
    if (patch.pickupDate && !settings.pickupDates.includes(patch.pickupDate)) {
      const stillUsed = current.pickupDate === patch.pickupDate
      if (!stillUsed) throw new FieldError("Choose a pickup day.")
    }
    const member =
      patch.memberId !== undefined
        ? resolveMember(db, patch.memberId, current.memberId)
        : { id: current.memberId, name: current.memberName }
    let paid = current.paid
    let paymentMethod = current.paymentMethod
    if (patch.paid !== undefined) {
      paid = patch.paid
      if (paid) {
        paymentMethod = patch.paymentMethod ?? current.paymentMethod ?? current.paymentChoice
        if (!paymentMethod) throw new FieldError("Choose cash or e-transfer.")
      } else {
        paymentMethod = null
      }
    } else if (patch.paymentMethod !== undefined && paid) {
      if (!patch.paymentMethod) throw new FieldError("Choose cash or e-transfer.")
      paymentMethod = patch.paymentMethod
    }
    db.prepare(
      `UPDATE orders SET
        customer_name = ?, phone = ?, email = ?, pickup_date = ?, member_id = ?, member_name = ?,
        notes = ?, paid = ?, payment_method = ?, picked_up = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      patch.customerName ?? current.customerName,
      patch.phone ?? current.phone,
      patch.email !== undefined ? patch.email : current.email,
      patch.pickupDate ?? current.pickupDate,
      member.id,
      member.name,
      patch.notes ?? current.notes,
      paid ? 1 : 0,
      paymentMethod,
      (patch.pickedUp ?? current.pickedUp) ? 1 : 0,
      new Date().toISOString(),
      id,
    )
    if (patch.items) {
      const items = priceItems(db, patch.items, current.items)
      replaceItems(db, id, items)
    }
  }).immediate()
  return readOrder(db, id) as Order
}

export async function deleteOrder(id: string) {
  const db = await getDb()
  const result = db.prepare("DELETE FROM orders WHERE id = ?").run(id)
  if (result.changes === 0) throw new FieldError("That order is no longer on the list.")
}

export async function getStats(): Promise<Stats> {
  const db = await getDb()
  const settings = readSettings(db)
  const orders = hydrate(db, db.prepare(`${orderSelect} ORDER BY o.created_at ASC`).all() as OrderRow[])
  const products = (
    db.prepare("SELECT * FROM products ORDER BY sort_order, name COLLATE NOCASE").all() as ProductRow[]
  ).map(mapProduct)

  const productTotals = new Map<string, ProductTotal & { sort: number }>()
  for (const product of products) {
    productTotals.set(product.id, {
      productId: product.id,
      name: product.name,
      quantity: 0,
      totalCents: 0,
      sort: product.sortOrder,
    })
  }
  const pickupTotals = new Map<string, PickupTotal>()
  for (const date of settings.pickupDates) {
    pickupTotals.set(date, { date, orderCount: 0, totalCents: 0, unpaidCents: 0 })
  }
  const memberTotals = new Map<string, MemberTotal>()

  let totalCents = 0
  let paidCents = 0
  let unpaidCents = 0
  let pendingCount = 0

  for (const order of orders) {
    if (order.approvalStatus === "pending") pendingCount += 1
    if (order.approvalStatus !== "approved") continue
    totalCents += order.totalCents
    if (order.paid) paidCents += order.totalCents
    else unpaidCents += order.totalCents

    const pickup = pickupTotals.get(order.pickupDate) ?? {
      date: order.pickupDate,
      orderCount: 0,
      totalCents: 0,
      unpaidCents: 0,
    }
    pickup.orderCount += 1
    pickup.totalCents += order.totalCents
    if (!order.paid) pickup.unpaidCents += order.totalCents
    pickupTotals.set(order.pickupDate, pickup)

    const memberKey = order.memberId ?? "none"
    const member = memberTotals.get(memberKey) ?? {
      memberId: order.memberId,
      name: order.memberName ?? "No member",
      orderCount: 0,
      totalCents: 0,
    }
    member.orderCount += 1
    member.totalCents += order.totalCents
    member.name = order.memberName ?? "No member"
    memberTotals.set(memberKey, member)

    for (const item of order.items) {
      const key = item.productId ?? `name:${item.productName}`
      const current = productTotals.get(key) ?? {
        productId: item.productId,
        name: item.productName,
        quantity: 0,
        totalCents: 0,
        sort: 1000,
      }
      current.quantity += item.quantity
      current.totalCents += item.lineTotalCents
      const known = item.productId ? products.find((product) => product.id === item.productId) : undefined
      if (known) current.name = known.name
      productTotals.set(key, current)
    }
  }

  return {
    orderCount: orders.filter((order) => order.approvalStatus === "approved").length,
    totalCents,
    paidCents,
    unpaidCents,
    pendingCount,
    products: [...productTotals.values()]
      .sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name))
      .map((product) => ({
        productId: product.productId,
        name: product.name,
        quantity: product.quantity,
        totalCents: product.totalCents,
      })),
    pickups: [...pickupTotals.values()].sort((a, b) => a.date.localeCompare(b.date)),
    members: [...memberTotals.values()].sort(
      (a, b) => b.totalCents - a.totalCents || b.orderCount - a.orderCount || a.name.localeCompare(b.name),
    ),
    orderingOpen: settings.orderingOpen,
    orderDeadline: settings.orderDeadline,
    adminEmail: settings.adminEmail,
    etransferEmail: settings.etransferEmail,
    emailMode: process.env.RESEND_API_KEY && process.env.EMAIL_FROM
      ? "resend"
      : process.env.SMTP_HOST && process.env.EMAIL_FROM
        ? "smtp"
        : "outbox",
    location: settings.location,
    contactName: settings.contactName,
    contactPhone: settings.contactPhone,
    clubName: settings.clubName,
  }
}

export async function decideOrder(id: string, action: "approve" | "decline"): Promise<Order> {
  const db = await getDb()
  const current = requireOrder(db, id)
  if (current.approvalStatus === "pending") {
    db.prepare(
      `UPDATE orders SET approval_status = ?, decided_at = ?, updated_at = ? WHERE id = ?`,
    ).run(action === "approve" ? "approved" : "declined", new Date().toISOString(), new Date().toISOString(), id)
  }
  return requireOrder(db, id)
}

export async function markOrderPaid(id: string): Promise<Order> {
  const db = await getDb()
  const current = requireOrder(db, id)
  if (current.approvalStatus === "declined") {
    throw new FieldError("That order was declined.")
  }
  db.prepare(
    `UPDATE orders SET paid = 1, payment_method = ?, updated_at = ? WHERE id = ?`,
  ).run(current.paymentChoice, new Date().toISOString(), id)
  return requireOrder(db, id)
}

export async function saveOutbox(message: { to: string; subject: string; html: string; text: string }) {
  const db = await getDb()
  const id = crypto.randomUUID()
  db.prepare(
    `INSERT INTO outbox (id, to_address, subject, html, body_text, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, message.to, message.subject, message.html, message.text, new Date().toISOString())
  return id
}

export async function listOutbox(): Promise<StoredEmail[]> {
  const db = await getDb()
  const rows = db
    .prepare("SELECT * FROM outbox ORDER BY created_at DESC LIMIT 30")
    .all() as {
    id: string
    to_address: string
    subject: string
    html: string
    body_text: string
    created_at: string
  }[]
  return rows.map((row) => ({
    id: row.id,
    toAddress: row.to_address,
    subject: row.subject,
    html: row.html,
    text: row.body_text,
    createdAt: row.created_at,
  }))
}

export async function getOutbox(id: string): Promise<StoredEmail | null> {
  const db = await getDb()
  const row = db.prepare("SELECT * FROM outbox WHERE id = ?").get(id) as
    | {
        id: string
        to_address: string
        subject: string
        html: string
        body_text: string
        created_at: string
      }
    | undefined
  if (!row) return null
  return {
    id: row.id,
    toAddress: row.to_address,
    subject: row.subject,
    html: row.html,
    text: row.body_text,
    createdAt: row.created_at,
  }
}

export async function insertPayment(input: {
  senderName: string
  amountCents: number
  memo: string
  paidOn: string
  orderId: string | null
  matchNote: string
}): Promise<string> {
  const db = await getDb()
  const id = crypto.randomUUID()
  db.prepare(
    `INSERT INTO payments (id, sender_name, amount_cents, memo, paid_on, order_id, match_note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.senderName,
    input.amountCents,
    input.memo,
    input.paidOn,
    input.orderId,
    input.matchNote,
    new Date().toISOString(),
  )
  return id
}

export async function listPayments(): Promise<IncomingPayment[]> {
  const db = await getDb()
  const rows = db
    .prepare(
      `SELECT p.*, o.order_number, o.customer_name
       FROM payments p
       LEFT JOIN orders o ON o.id = p.order_id
       ORDER BY p.created_at DESC`,
    )
    .all() as {
    id: string
    sender_name: string
    amount_cents: number
    memo: string
    paid_on: string
    order_id: string | null
    match_note: string
    created_at: string
    order_number: number | null
    customer_name: string | null
  }[]
  return rows.map((row) => ({
    id: row.id,
    senderName: row.sender_name,
    amountCents: row.amount_cents,
    memo: row.memo,
    paidOn: row.paid_on,
    orderId: row.order_id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    matchNote: row.match_note,
    createdAt: row.created_at,
  }))
}

export async function attachPayment(paymentId: string, orderId: string): Promise<IncomingPayment> {
  const db = await getDb()
  const payment = db.prepare("SELECT * FROM payments WHERE id = ?").get(paymentId) as { order_id: string | null } | undefined
  if (!payment) throw new FieldError("That payment is not on the list.")
  if (payment.order_id) throw new FieldError("That payment is already matched.")
  await markOrderPaid(orderId)
  db.prepare("UPDATE payments SET order_id = ?, match_note = 'Matched by hand.' WHERE id = ?").run(orderId, paymentId)
  const all = await listPayments()
  const found = all.find((item) => item.id === paymentId)
  if (!found) throw new FieldError("That payment is not on the list.")
  return found
}
