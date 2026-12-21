import Link from "next/link"

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-5xl tracking-wide text-navy">PAGE NOT FOUND</h1>
      <p className="mt-2">That page is not part of the ham sale.</p>
      <Link href="/" className="mt-4 inline-block font-extrabold text-navy underline">
        Back to the order form
      </Link>
    </div>
  )
}
