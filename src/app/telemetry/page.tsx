import type { Metadata } from "next"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { siteConfig } from "@/config/site"

const TITLE = "Telemetry"
const DESCRIPTION =
  "What the Polyris platform's daily telemetry ping sends, and how to turn it off."
// The site's card image (app/opengraph-image.tsx): a page that sets its own openGraph loses the inherited one.
const IMAGE = "/opengraph-image"

// Its own card: a link unfurler that does not follow the refresh shows this page, not the home page.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    url: "/telemetry/",
    title: `${TITLE} | Polyris`,
    description: DESCRIPTION,
    siteName: "Polyris",
    images: IMAGE,
  },
  twitter: {
    card: "summary_large_image",
    title: `${TITLE} | Polyris`,
    description: DESCRIPTION,
    images: IMAGE,
  },
}

// The stable link every polyris release prints with its telemetry notice
// (polyris/telemetry.py, LINK). It leads at once to the docs page that lists
// every field the ping carries; only that target changes if the docs move. A
// static export has no server redirect, so the page refreshes to it, and shows
// the link for a browser that does not follow the refresh.
export default function Telemetry() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <meta httpEquiv="refresh" content={`0;url=${siteConfig.telemetry}`} />
      <h1 className="text-xl font-semibold">{TITLE}</h1>
      <p className="text-muted-foreground">{DESCRIPTION}</p>
      <Button nativeButton={false} variant="outline" render={<Link href={siteConfig.telemetry} />}>
        Read the telemetry docs
      </Button>
    </main>
  )
}
