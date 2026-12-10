import type { Metadata } from "next"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { siteConfig } from "@/config/site"

export const metadata: Metadata = { title: "Telemetry" }

// The stable link every polyris release prints with its telemetry notice
// (polyris/telemetry.py, LINK). It leads at once to the docs page that lists
// every field the ping carries; only that target changes if the docs move. A
// static export has no server redirect, so the page refreshes to it, and shows
// the link for a browser that does not follow the refresh.
export default function Telemetry() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <meta httpEquiv="refresh" content={`0;url=${siteConfig.telemetry}`} />
      <h1 className="text-xl font-semibold">Telemetry</h1>
      <p className="text-muted-foreground">
        What the platform&apos;s daily ping sends, and how to turn it off.
      </p>
      <Button nativeButton={false} variant="outline" render={<Link href={siteConfig.telemetry} />}>
        Read the telemetry docs
      </Button>
    </main>
  )
}
