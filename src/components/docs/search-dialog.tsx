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
import { DOCS_SEARCH_ROUTE, docsSearchFile, docsVersionAt } from "@/lib/docs/config"

// The site is a static export, so a version's search index is a file the build
// writes (src/app/api/search/[file]/route.ts) and the browser searches it.
export default function DocsSearchDialog(props: SharedProps) {
  const version = docsVersionAt(usePathname())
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
