"use client"

import { useStaticSearch } from "fumadocs-core/search/client"
import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
  type SharedProps,
} from "fumadocs-ui/components/dialog/search"
import { usePathname } from "next/navigation"
import {
  DOCS_SEARCH_ROUTE,
  docsSearchFile,
  docsVersionAt,
  type DocsVersion,
} from "@/lib/docs/config"

// Searches the version of the page it opens on. The key gives each version a dialog of its
// own: a kept one would show what it found in another version until this one's index loads.
export default function DocsSearchDialog(props: SharedProps) {
  const version = docsVersionAt(usePathname())
  return <VersionSearchDialog key={version.route} version={version} {...props} />
}

interface VersionSearchDialogProps extends SharedProps {
  version: DocsVersion
}

// The site is a static export, so a version's search index is a file the build
// writes (src/app/api/search/[file]/route.ts) and the browser searches it.
function VersionSearchDialog({ version, ...props }: VersionSearchDialogProps) {
  const search = useStaticSearch({ from: `${DOCS_SEARCH_ROUTE}/${docsSearchFile(version)}` })

  return (
    <SearchDialog {...search} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </SearchDialog>
  )
}
