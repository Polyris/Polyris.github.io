import { DocsLayout } from "fumadocs-ui/layouts/notebook"
import { RootProvider } from "fumadocs-ui/provider/next"
import type { ReactNode } from "react"
import DocsSearchDialog from "@/components/docs/search-dialog"
import { SidebarSeparator } from "@/components/docs/sidebar-separator"
import { ContactDialog } from "@/components/marketing/contact-dialog"
import { SiteLogo } from "@/components/marketing/site-logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { siteConfig } from "@/config/site"
import { DOCS_REPO_URL, DOCS_TAG } from "@/lib/docs/config"
import { source } from "@/lib/docs/source"

function DocsNavTitle() {
  return (
    <>
      <SiteLogo priority />
      <span className="text-muted-foreground font-normal">Docs</span>
    </>
  )
}

function DocsVersion() {
  return (
    <a
      href={`${DOCS_REPO_URL}/releases/tag/${DOCS_TAG}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-muted-foreground hover:text-foreground px-2 font-mono text-xs transition-colors"
    >
      polyris {DOCS_TAG}
    </a>
  )
}

// The docs keep the site's header: its logo, GitHub, Contact us and theme toggle.
export default function Layout({ children }: { children: ReactNode }) {
  return (
    // The root layout already runs next-themes, which the theme toggle uses.
    <RootProvider theme={{ enabled: false }} search={{ SearchDialog: DocsSearchDialog }}>
      <DocsLayout
        tree={source.getPageTree()}
        nav={{ mode: "top", title: <DocsNavTitle />, url: "/" }}
        links={[
          { text: "GitHub", url: siteConfig.github, external: true },
          { type: "custom", children: <ContactDialog /> },
        ]}
        slots={{ themeSwitch: ThemeToggle }}
        sidebar={{ banner: <DocsVersion />, components: { Separator: SidebarSeparator } }}
      >
        {children}
      </DocsLayout>
    </RootProvider>
  )
}
