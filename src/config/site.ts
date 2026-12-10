export const siteConfig = {
  name: "Polyris",
  description:
    "Open-source data pipeline orchestration for AWS teams. Define workflows in Python, run them on Step Functions in your own account, and monitor runs in one console.",
  url: "https://polyris.io",
  // The site's card image (app/opengraph-image.tsx): a page that sets its own
  // openGraph loses the inherited one, so it names this.
  ogImage: "/opengraph-image",
  github: "https://github.com/Polyris/polyris",
  // /docs is generated from the polyris docs (scripts/docs/prepare.ts). A page's
  // URL comes from its section and file name in polyris' docs/README.md, so
  // prepare.ts stops the build when one of these is not a page any more.
  docs: "/docs/",
  quickstart: "/docs/getting-started/quickstart/",
  docsPages: {
    architecture: "/docs/architecture/architecture/",
    dsl: "/docs/features/dsl/",
    console: "/docs/operations/ui/",
  },
  tryItNow: "https://github.com/Polyris/polyris#try-it-locally-no-aws",
  // What the platform's daily telemetry ping sends. Every polyris release prints
  // https://polyris.io/telemetry (polyris/telemetry.py, LINK) for good: /telemetry
  // leads here, so the docs can move without breaking that link.
  telemetry: "https://github.com/Polyris/polyris/blob/main/docs/reference/TELEMETRY.md",
  install:
    "curl -fsSL https://github.com/Polyris/polyris/releases/latest/download/install.sh | bash",
  nav: [
    { label: "Docs", href: "/docs/" },
    { label: "GitHub", href: "https://github.com/Polyris/polyris" },
  ],
} as const
