import { DocsLayout } from "fumadocs-ui/layouts/notebook"
import { RootProvider } from "fumadocs-ui/provider/next"
import type { ReactNode } from "react"
import DocsSearchDialog from "@/components/docs/search-dialog"
import { SidebarSeparator } from "@/components/docs/sidebar-separator"
import { ContactDialog } from "@/components/marketing/contact-dialog"
import { SiteLogo } from "@/components/marketing/site-logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { siteConfig } from "@/config/site"
import { DOCS_VERSIONS, docsReleaseUrl, LATEST_DOCS } from "@/lib/docs/config"
import { source } from "@/lib/docs/source"

// With older versions, Fumadocs opens the sidebar with a menu of them (the folders of
// content/docs); alone, the latest names its release there.
const HAS_OLDER_VERSIONS = DOCS_VERSIONS.length > 1

function DocsNavTitle() {
  return (
    <>
      <SiteLogo priority />
      <span className="text-muted-foreground font-normal">Docs</span>
    </>
  )
}

function DocsRelease() {
  return (
    <a
      href={docsReleaseUrl(LATEST_DOCS)}
      target="_blank"
      rel="noopener noreferrer"
      className="text-muted-foreground hover:text-foreground px-2 font-mono text-xs transition-colors"
    >
      polyris {LATEST_DOCS.tag}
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
        tabs={HAS_OLDER_VERSIONS ? undefined : false}
        sidebar={{
          banner: HAS_OLDER_VERSIONS ? undefined : <DocsRelease />,
          components: { Separator: SidebarSeparator },
        }}
      >
        {children}
      </DocsLayout>
    </RootProvider>
  )
}
