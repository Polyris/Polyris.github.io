// @vitest-environment node
import { describe, expect, it } from "vitest"
import { type RepoFiles, transformDocs } from "../../scripts/docs/transform"
import { docsVersion } from "@/lib/docs/config"

const REPO_URL = "https://github.com/Polyris/polyris"
const OPTIONS = { repoUrl: REPO_URL, version: docsVersion("v9.9.9", { latest: true }) }
const BLOB = `${REPO_URL}/blob/v9.9.9`

const INDEX = `# polyris Documentation

Start with the [README](../README.md) and the [QUICKSTART.md](getting-started/QUICKSTART.md).

## Getting started

| Document | What you get |
|----------|--------------|
| [QUICKSTART.md](getting-started/QUICKSTART.md) | Install the platform |

## Features

| Document | Description |
|----------|-------------|
| [DSL.md](features/DSL.md) | The Python DSL: \`DAG\`, task types |
| [GLOSSARY.md](../GLOSSARY.md) | The terms |

## Contributing

| Document | Description |
|----------|-------------|
| [DEVELOPMENT.md](tools/DEVELOPMENT.md) | Tests and checks |
`

const DSL = `# Python DSL reference

Intro, see the [glossary](../../GLOSSARY.md#a-run) and [retries](#retries).

## Contents

- [Retries](#retries)

## Retries

\`[not a link](nowhere.md)\` stays as code.

- [Quickstart](../getting-started/QUICKSTART.md "Install")
- [Deploy code](../../polyris/deploy.py#L10)
- [Examples](../../examples/)
- [Index](../README.md)
- [External](https://aws.amazon.com/step-functions/)
- [Ref link][dev]

![The engine](engine.svg)

[dev]: ../tools/DEVELOPMENT.md
`

const QUICKSTART = `# Quickstart

## Install it

Install it. The terms: [GLOSSARY.md](../../GLOSSARY.md), [GLOSSARY.md#a-run](../../GLOSSARY.md#a-run),
[../../GLOSSARY.md#a-run](../../GLOSSARY.md#a-run), [DSL.md § Retries](../features/DSL.md#retries),
[DSL.md → Retries, then more](../features/DSL.md#retries) and [DEVELOPMENT.md](../tools/DEVELOPMENT.md).
`

function repo(files: Record<string, string>): RepoFiles {
  return {
    paths: new Set(Object.keys(files)),
    read: (p) => {
      if (!(p in files)) throw new Error(`no ${p}`)
      return files[p]
    },
  }
}

const BASE = {
  "docs/README.md": INDEX,
  "README.md": "# polyris\n",
  "GLOSSARY.md": "# Glossary\n\n## A run\n\nOne execution of a pipeline.\n",
  "docs/getting-started/QUICKSTART.md": QUICKSTART,
  "docs/features/DSL.md": DSL,
  "docs/features/engine.svg": "<svg/>",
  "docs/tools/DEVELOPMENT.md": "# Development\n",
  "docs/CLAUDE.md": "# How to write the docs\n",
  "docs/decisions/adr-1-alerts.md": "# ADR 1\n",
  "polyris/deploy.py": "",
  "examples/hello/dag.py": "",
}

// A quickstart variant: it links what the cases below need.
function quickstart(body: string) {
  return withFile("docs/getting-started/QUICKSTART.md", `# Quickstart\n\n${body}\n`)
}

function file(result: ReturnType<typeof transformDocs>, path: string): string {
  const found = result.files.find((f) => f.path === path)
  if (!found) throw new Error(`no output ${path}`)
  return found.content
}

function withFile(path: string, content: string) {
  return transformDocs(repo({ ...BASE, [path]: content }), OPTIONS)
}

describe("transformDocs", () => {
  const result = transformDocs(repo(BASE), OPTIONS)

  it("reports no problems for a consistent repo", () => {
    expect(result.errors).toEqual([])
  })

  it("builds the sidebar from the index's sections, leaving out Contributing", () => {
    expect(JSON.parse(file(result, "meta.json"))).toEqual({
      title: "9.9 (latest)",
      root: "version",
      pages: [
        "index",
        "---Getting started---",
        "...getting-started",
        "---Features---",
        "...features",
      ],
    })
    expect(JSON.parse(file(result, "features/meta.json"))).toEqual({
      title: "Features",
      pages: ["dsl", "glossary"],
    })
    expect(result.files.map((f) => f.path)).not.toContain("contributing/development.md")
  })

  it("keeps only the index's introduction, under the sidebar name Overview", () => {
    expect(file(result, "index.md")).toBe(
      `---\ntitle: "Overview"\nsource: "docs/README.md"\n---\n\n` +
        `Start with the [README](${BLOB}/README.md) and the ` +
        `[Quickstart](/docs/getting-started/quickstart/).\n\n`,
    )
  })

  it("moves the title into the frontmatter, with the index's description and section", () => {
    expect(file(result, "features/dsl.md")).toMatch(
      /^---\ntitle: "Python DSL reference"\ndescription: "The Python DSL: DAG, task types"\nsection: "Features"\nsource: "docs\/features\/DSL.md"\n---\n\nIntro,/,
    )
  })

  it("drops the Contents list that opens a page, and keeps the rest", () => {
    const dsl = file(result, "features/dsl.md")
    expect(dsl).not.toContain("## Contents")
    expect(dsl).toContain("## Retries")
  })

  it("keeps a Contents heading that is not the opening list, and what follows the list", () => {
    const page = file(
      withFile(
        "docs/features/DSL.md",
        "# Python DSL reference\n\n## Contents\n\n- [Retries](#retries)\n\n### Retries\n\nRetry a task.\n\n" +
          "## Packaging\n\n## Contents\n\nThe archive holds platform.zip.\n",
      ),
      "features/dsl.md",
    )
    expect(page).not.toContain("- [Retries](#retries)")
    expect(page).toContain("### Retries [#retries]\n\nRetry a task.")
    expect(page).toContain("## Contents [#contents-1]\n\nThe archive holds platform.zip.")
  })

  it("gives every kept heading its GitHub anchor as an explicit id", () => {
    expect(file(result, "features/dsl.md")).toContain("## Retries [#retries]")
  })

  it("keeps GitHub's numbering of repeated headings, the dropped title included", () => {
    const repeated = transformDocs(
      repo({
        ...BASE,
        "docs/features/DSL.md":
          "# Configuration\n\n## Slack\n\n### Configuration\n\n## Email\n\n### Configuration\n",
        "docs/getting-started/QUICKSTART.md":
          "# Quickstart\n\nSee [Slack's](../features/DSL.md#configuration-1).\n",
      }),
      OPTIONS,
    )
    expect(repeated.errors).toEqual([])
    const page = file(repeated, "features/dsl.md")
    expect(page).toContain("## Slack [#slack]\n\n### Configuration [#configuration-1]")
    expect(page).toContain("## Email [#email]\n\n### Configuration [#configuration-2]")
  })

  it("leads links to published pages to their URL here, anchors kept", () => {
    const dsl = file(result, "features/dsl.md")
    expect(dsl).toContain("[glossary](/docs/features/glossary/#a-run)")
    expect(dsl).toContain('[Quickstart](/docs/getting-started/quickstart/ "Install")')
    expect(dsl).toContain("[Index](/docs/)")
    expect(dsl).toContain("[retries](#retries)")
  })

  it("names a published page by its title where the link text is its file name", () => {
    const quickstart = file(result, "getting-started/quickstart.md")
    expect(quickstart).toContain("[Glossary](/docs/features/glossary/)")
    expect(
      quickstart.match(/\[Glossary § A run\]\(\/docs\/features\/glossary\/#a-run\)/g),
    ).toHaveLength(2)
    expect(quickstart).toContain("[Python DSL reference § Retries](/docs/features/dsl/#retries)")
    expect(quickstart).toContain(
      "[Python DSL reference → Retries, then more](/docs/features/dsl/#retries)",
    )
    expect(quickstart).toContain(`[DEVELOPMENT.md](${BLOB}/docs/tools/DEVELOPMENT.md)`)
  })

  it("leads links to the rest of the repo to GitHub at the tag", () => {
    const dsl = file(result, "features/dsl.md")
    expect(dsl).toContain(`[Deploy code](${BLOB}/polyris/deploy.py#L10)`)
    expect(dsl).toContain("[Examples](https://github.com/Polyris/polyris/tree/v9.9.9/examples)")
    expect(dsl).toContain(`[dev]: ${BLOB}/docs/tools/DEVELOPMENT.md`)
  })

  it("leaves external links and code alone", () => {
    const dsl = file(result, "features/dsl.md")
    expect(dsl).toContain("[External](https://aws.amazon.com/step-functions/)")
    expect(dsl).toContain("`[not a link](nowhere.md)`")
  })

  it("keeps a reference's definition that sat in a cut part", () => {
    const index = transformDocs(
      repo({
        ...BASE,
        "docs/README.md": INDEX.replace(
          "Start with the [README](../README.md)",
          "Start with the [README][readme]",
        ).concat("\n[readme]: ../README.md\n"),
      }),
      OPTIONS,
    )
    expect(index.errors).toEqual([])
    expect(file(index, "index.md")).toContain(`Start with the [README][readme]`)
    expect(file(index, "index.md")).toContain(`[readme]: <${BLOB}/README.md>`)
  })

  it("treats an image's reference definition as an image", () => {
    const page = quickstart("![The engine][engine]\n\n[engine]: ../features/engine.svg")
    expect(page.errors).toEqual([])
    expect(file(page, "getting-started/quickstart.md")).toContain(
      "[engine]: /docs-assets/docs/features/engine.svg",
    )
    expect(page.assets).toContainEqual({
      from: "docs/features/engine.svg",
      to: "docs-assets/docs/features/engine.svg",
    })
  })

  it("encodes the path of a file it links on GitHub", () => {
    const page = transformDocs(
      repo({
        ...BASE,
        "examples/my dag (v2).py": "",
        "docs/getting-started/QUICKSTART.md":
          "# Quickstart\n\n[the example](../../examples/my%20dag%20(v2).py)\n",
      }),
      OPTIONS,
    )
    expect(page.errors).toEqual([])
    expect(file(page, "getting-started/quickstart.md")).toContain(
      `[the example](${BLOB}/examples/my%20dag%20%28v2%29.py)`,
    )
  })

  it("checks anchors into GitHub Markdown and into the sections /docs shows", () => {
    const page = quickstart(
      "[a](../../README.md#polyris) [b](../../README.md#nope) [c](../README.md#features) [d](../README.md#contributing)",
    )
    expect(page.errors).toEqual([
      'docs/getting-started/QUICKSTART.md: "../../README.md#nope" — README.md has no heading #nope',
      'docs/getting-started/QUICKSTART.md: "../README.md#contributing" — /docs has no heading #contributing',
    ])
    expect(file(page, "getting-started/quickstart.md")).toContain("[c](/docs/#features)")
  })

  it("reports an anchor to a heading the site drops", () => {
    expect(
      quickstart("[t](../features/DSL.md#python-dsl-reference) [c](../features/DSL.md#contents)")
        .errors,
    ).toEqual([
      'docs/getting-started/QUICKSTART.md: "../features/DSL.md#python-dsl-reference" — docs/features/DSL.md has no heading #python-dsl-reference',
      'docs/getting-started/QUICKSTART.md: "../features/DSL.md#contents" — docs/features/DSL.md has no heading #contents',
    ])
  })

  it("reports a malformed %-escape instead of crashing", () => {
    expect(quickstart("[g](../../100%.md) [h](#100%-coverage)").errors).toEqual([
      'docs/getting-started/QUICKSTART.md: "../../100%.md" has a malformed %-escape',
      'docs/getting-started/QUICKSTART.md: "#100%-coverage" — docs/getting-started/QUICKSTART.md has no heading #100%-coverage',
    ])
  })

  it("copies images into public and points at them", () => {
    expect(file(result, "features/dsl.md")).toContain(
      "![The engine](/docs-assets/docs/features/engine.svg)",
    )
    expect(result.assets).toEqual([
      { from: "docs/features/engine.svg", to: "docs-assets/docs/features/engine.svg" },
    ])
  })

  it("reports a link to a path that does not exist at the tag", () => {
    const broken = withFile(
      "docs/getting-started/QUICKSTART.md",
      "# Quickstart\n\n[Gone](GONE.md)\n",
    )
    expect(broken.errors).toEqual([
      'docs/getting-started/QUICKSTART.md: "GONE.md" does not exist at v9.9.9',
    ])
  })

  it("reports a link that leaves the repository", () => {
    const broken = withFile(
      "docs/getting-started/QUICKSTART.md",
      "# Quickstart\n\n[Up](../../../x.md)\n",
    )
    expect(broken.errors).toEqual([
      'docs/getting-started/QUICKSTART.md: "../../../x.md" leads outside the repository',
    ])
  })

  it("reports an anchor that names no heading, on another page or the same one", () => {
    const broken = withFile(
      "docs/getting-started/QUICKSTART.md",
      "# Quickstart\n\n[Term](../../GLOSSARY.md#a-walk) and [here](#nowhere)\n",
    )
    expect(broken.errors).toEqual([
      'docs/getting-started/QUICKSTART.md: "../../GLOSSARY.md#a-walk" — GLOSSARY.md has no heading #a-walk',
      'docs/getting-started/QUICKSTART.md: "#nowhere" — docs/getting-started/QUICKSTART.md has no heading #nowhere',
    ])
  })

  it("reports a .md file under docs/ that is neither in the index nor unpublished on purpose", () => {
    const broken = withFile("docs/how-to/new-guide.md", "# A new guide\n")
    expect(broken.errors).toEqual([
      "docs/how-to/new-guide.md is not in docs/README.md: list it there, or add it to UNPUBLISHED in scripts/docs/transform.ts",
    ])
  })

  it("reports a page without a title and an index entry without a file", () => {
    const broken = transformDocs(
      repo({
        ...BASE,
        "docs/README.md": `${INDEX}\n## Reference\n\n| Doc | What |\n|--|--|\n| [CLI.md](reference/CLI.md) | Commands |\n`,
        "docs/getting-started/QUICKSTART.md": "Install it.\n",
      }),
      OPTIONS,
    )
    expect(broken.errors).toEqual([
      'docs/getting-started/QUICKSTART.md: no "# Title" heading',
      'docs/README.md: "reference/CLI.md" does not exist at v9.9.9',
    ])
  })
})

describe("transformDocs for an older version", () => {
  const INSTALLER = `curl -fsSL ${REPO_URL}/releases/latest/download/install.sh`
  const older = (files: Record<string, string> = {}) =>
    transformDocs(repo({ ...BASE, ...files }), {
      repoUrl: REPO_URL,
      version: docsVersion("v9.8.7", { latest: false }),
    })

  it("keeps its links within the version, and on GitHub at its own release", () => {
    const result = older()
    expect(result.errors).toEqual([])
    expect(result.urls).toEqual([
      "/docs/9.8/",
      "/docs/9.8/getting-started/quickstart/",
      "/docs/9.8/features/dsl/",
      "/docs/9.8/features/glossary/",
    ])
    const dsl = file(result, "features/dsl.md")
    expect(dsl).toContain("[glossary](/docs/9.8/features/glossary/#a-run)")
    expect(dsl).toContain("[Index](/docs/9.8/)")
    expect(dsl).toContain(`[Deploy code](${REPO_URL}/blob/v9.8.7/polyris/deploy.py#L10)`)
  })

  it("serves its images apart from the latest version's", () => {
    const result = older()
    expect(file(result, "features/dsl.md")).toContain(
      "![The engine](/docs-assets/9.8/docs/features/engine.svg)",
    )
    expect(result.assets).toEqual([
      { from: "docs/features/engine.svg", to: "docs-assets/9.8/docs/features/engine.svg" },
    ])
  })

  it("installs its own release, unless the command names one", () => {
    const body = `# Quickstart\n\n${INSTALLER} | bash\n${INSTALLER} | POLYRIS_REF=v9.7.0 bash\n`
    const files = { "docs/getting-started/QUICKSTART.md": body }
    const quickstartOf = (result: ReturnType<typeof transformDocs>) =>
      file(result, "getting-started/quickstart.md")

    expect(quickstartOf(older(files))).toContain(
      `${INSTALLER} | POLYRIS_REF=v9.8.7 bash\n${INSTALLER} | POLYRIS_REF=v9.7.0 bash\n`,
    )
    expect(quickstartOf(transformDocs(repo({ ...BASE, ...files }), OPTIONS))).toContain(
      body.slice(14),
    )
  })

  it("accepts a .md file its index misses: a release cannot be corrected", () => {
    expect(older({ "docs/how-to/internal.md": "# Internal\n" }).errors).toEqual([])
  })
})
