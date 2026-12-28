import { Callout } from "fumadocs-ui/components/callout"
import Link from "next/link"
import { type DocsVersion, docsPageUrl, LATEST_DOCS } from "@/lib/docs/config"

interface OlderVersionNoticeProps {
  version: DocsVersion
  /** The same page in the latest docs, when they still have it */
  latestPage?: { url: string }
}

// Opens every page of an older version, which a link from elsewhere may lead to.
export function OlderVersionNotice({ version, latestPage }: OlderVersionNoticeProps) {
  return (
    <Callout type="warn" title={`These docs are for Polyris ${version.name}`} className="my-0">
      The latest version is {LATEST_DOCS.name}:{" "}
      <Link
        href={docsPageUrl(latestPage?.url ?? LATEST_DOCS.route)}
        className="text-brand font-medium hover:underline"
      >
        {latestPage ? "open this page in its docs" : "open its docs"}
      </Link>
      .
    </Callout>
  )
}
