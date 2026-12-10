"use client"

import type { Separator } from "fumadocs-core/page-tree"

// A section name in the docs sidebar, styled as the landing page labels its sections.
export function SidebarSeparator({ item }: { item: Separator }) {
  return (
    <p className="text-brand mt-6 mb-1.5 px-2 text-xs font-semibold tracking-widest uppercase">
      {item.name}
    </p>
  )
}
