import type { Metadata, Viewport } from "next"
import "@fontsource/nunito/latin-400.css"
import "@fontsource/nunito/latin-600.css"
import "@fontsource/nunito/latin-700.css"
import "@fontsource/nunito/latin-800.css"
import "@fontsource/anton/latin-400.css"
import "@fontsource/pacifico/latin-400.css"

import { Toaster } from "@/components/toaster"
import "./globals.css"

export const metadata: Metadata = {
  title: {
    default: "Ham Sale",
    template: "%s · Shakespeare Optimist Club",
  },
  description:
    "Order bone-in or Black Forest ham and Tavistock sauerkraut from the Shakespeare Optimist Club in Shakespeare, Ontario. Pickup at the Optimist Hall.",
}

export const viewport: Viewport = {
  themeColor: "#0b2f6b",
  width: "device-width",
  initialScale: 1,
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-CA" className="h-full antialiased">
      <body className="min-h-full bg-cream font-sans text-foreground">
        {children}
        <Toaster />
      </body>
    </html>
  )
}
