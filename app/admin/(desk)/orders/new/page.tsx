import Link from "next/link"

export default function NewSalePage() {
  return (
    <div className="space-y-4">
      <h1 className="font-display text-5xl text-navy">NEW ORDER</h1>
      <p className="text-xl">Use the same order page everyone else uses.</p>
      <Link href="/" className="inline-block rounded-2xl bg-gold px-6 py-4 text-2xl font-extrabold text-navy">
        Open the order form
      </Link>
    </div>
  )
}