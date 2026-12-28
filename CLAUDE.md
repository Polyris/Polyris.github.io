# CLAUDE.md — polyris-app-test

Marketing site + future entry point for the Polyris platform (login, docs).
Read this before writing any code.

---

## Stack (fixed — do not change without discussion)

- **Next.js** (App Router, TypeScript, strict mode)
- **Tailwind CSS** with CSS variables for theming (same token system as `../polyris/ui`)
- **shadcn/ui** for every UI primitive — Button, Input, Card, Dialog, Sheet, etc.
- `clsx` + `tailwind-merge` via a single `cn()` helper
- `lucide-react` for icons
- **Fumadocs** (`fumadocs-core`, `fumadocs-mdx`, `fumadocs-ui` in its Base UI build) for `/docs`
- **Vitest** + Testing Library — unit/component tests (`src/__tests__/`)
- **Playwright** (Chromium) — E2E tests (`e2e/`)
- Node `^22.15.0 || >=23.5.0` (`engines`): what `fumadocs-mdx` needs; CI and deploy use Node 22

Current deployment: static export (`output: "export"`), hosted on GitHub Pages.
Future (not now): full SSR/ISR, auth (Cognito, same as polyris console).

---

## Core principles (adopted from `../polyris/CLAUDE.md`)

1. **No duplication.** `grep` before writing. One source of truth per concept.
2. **Follow existing patterns.** If something is already done one way in this repo
   or in `../polyris/ui`, do it the same way.
3. **Stability first.** Don't break what works. `tsc --noEmit` + `next build`
   - `eslint` must stay green before any commit.
4. **No fix on top of a fix — do it right.** If the solution is unclear, ask first.
5. **Align on architectural decisions.** Routing structure, auth flow, docs
   pipeline, deployment target — explicit approval before implementation.
6. **Finish what you start.** Code + types + lint + build. No half-wired pages.
7. **Asked a question — answer. Asked to do — do.** No jumping to code when
   a question is on the table.
8. **English only** in code, comments, commits, docs.
9. **No stubs or "make it pass" workarounds** in production code. No dummy
   content, no `TODO: wire this later` in shipped routes.
10. **Build must be clean — zero errors, zero warnings.** `tsc`, `eslint`,
    `next build` — all green.
11. **Every fix produces a rule.** After fixing a non-trivial bug, write the
    rule in this file in the same commit.

---

## UI rules — shadcn-first, no custom CSS until forced

**Rule 1 — Use shadcn primitives as-is.**
Every button, input, card, dialog, dropdown, tooltip, badge, etc. comes from
`src/components/ui/*` installed via `npx shadcn@latest add <component>`.
Do not re-implement them. Do not wrap them in a project-specific abstraction
"for consistency" — the shadcn component _is_ the consistency.

**Rule 2 — Style with Tailwind utilities + shadcn tokens, nothing else.**
Allowed: Tailwind classes, `cn()` combinations, shadcn's CSS variables
(`bg-background`, `text-foreground`, `border-border`, `text-muted-foreground`, …).
Forbidden: hand-rolled color hex values in components, raw `style={{ … }}`
objects for anything a utility class covers, `.module.css` files for one-off
styling.

**Rule 3 — Custom components require explicit permission.**
Before building a new component, check: does shadcn have it? Does a shadcn
primitive compose into it in <20 lines? If yes, use that.

If nothing in shadcn fits, **stop and ask the user before writing code.**
State: (a) what the component needs to do, (b) why no shadcn primitive
(or composition of primitives) works, (c) the proposed approach. Wait for
explicit approval. Do not write custom components speculatively, do not
"draft it first and we'll see" — ask first, build after approval.

This applies to any component that is not a direct shadcn install or a thin
composition of installed shadcn primitives. Marketing section components
(Hero, Features, etc.) that are just layouts of shadcn Card/Button/Badge
do **not** need permission — those are compositions, not custom primitives.

**Rule 4 — Layout = Tailwind flex/grid. Spacing = Tailwind scale.**
No arbitrary pixel values (`w-[137px]`) unless matching a design asset.
Use the scale (`gap-4`, `p-6`, `space-y-8`).

**Exception — `/docs` uses Fumadocs UI** (approved 2026-12-10): its notebook layout, sidebar,
version menu, table of contents, search dialog and page components, themed from the shadcn tokens by
`fumadocs-ui/css/shadcn.css`. Use them only for `/docs`; everything else on the site stays
shadcn. The docs must look like the landing page: the header carries the site's own
`SiteLogo`, `ContactDialog` and `ThemeToggle`, section labels use the landing's
`text-brand … tracking-widest uppercase`, and code blocks use the landing's code theme
(`src/lib/code-theme.ts`).

**Rule 5 — Dark mode works out of the box.**
Every page must render correctly in light and dark. Verify by toggling
`class="dark"` on `<html>` before declaring a page done.

---

## Project structure (initial)

```
polyris-docs.json       # the polyris repo and the tags /docs is built from, one per version
scripts/docs/
  releases.mjs          # pure: picks those tags from polyris' releases
  pin-releases.mjs      # writes them to polyris-docs.json (docs-sync.yml runs it)
  prepare.ts            # downloads polyris at those tags, writes content/docs (predev, prebuild)
  transform.ts          # pure: sidebar from docs/README.md, titles, link rewriting, checks
scripts/links/
  check-links.ts        # postbuild: every internal link of out/ leads to a page and anchor
  broken-links.ts       # pure: the check itself
source.config.ts        # Fumadocs MDX options (the code theme)
content/docs/           # GENERATED, gitignored — never edit
src/
  app/
    layout.tsx          # root layout, fonts, theme provider
    page.tsx            # landing page
    docs/               # /docs: Fumadocs layout and [[...slug]] page
    api/search/[file]/  # static search index of each docs version
    (marketing)/        # future marketing routes (pricing, about)
    (platform)/         # future: login, dashboard
  components/
    ui/                 # shadcn primitives — do not edit by hand
    docs/               # /docs pieces: home cards, sidebar labels, markdown components, search
    marketing/          # landing-specific sections (Hero, Features, CTA)
  lib/
    utils.ts            # cn() and friends
    docs/               # Fumadocs source loader, sections, docs versions and URLs
    code-theme.ts       # the shiki theme of every code panel (landing and /docs)
    dag-code.ts         # Python DSL code sample used in FeaturesShowcase
  __tests__/            # Vitest unit/component tests
e2e/                    # Playwright E2E tests
```

Marketing sections (Hero, Features, Pricing, CTA, Footer) are plain
components composing shadcn primitives — not a design system.

---

## Copy rules — what NOT to say

**Rule 6 — No competitor names.** Never mention specific competitors (Airflow, MWAA, Prefect,
Dagster, etc.) by name in any user-facing copy. Describe the problem space in neutral terms
("traditional orchestrators", "always-on schedulers") without naming the vendor. This rule
covers the site's own copy. `/docs` renders polyris' docs, which follow polyris'
`docs/CLAUDE.md`: a published page names another tool only to map its concepts for a reader
moving from it; comparisons stay in polyris' README, which the site does not publish.

**Rule 7 — Cost figures come only from the polyris README.** Publish an estimate only
as the polyris README's _Cost_ section states it, with its "as of" date and labeled an
estimate (`ORCHESTRATION_ESTIMATE` and `ESTIMATE_AS_OF` in `features.tsx`). Do not compute
figures in code, do not invent scenarios, and do not claim "free" or "within the AWS Free
Tier". When the README's numbers change, update the constants in the same change.

**Rule 15 — Product facts come from `../polyris`, not from memory.** Code samples
(`src/lib/dag-code.ts`), mock CLI output, architecture diagrams and links into the polyris
repo must match the current release: decorator names from `docs/features/DSL.md`, CLI lines
from `polyris/deploy.py`, the run model from `docs/architecture/ARCHITECTURE.md`, README
anchors from the README's headings. When polyris ships a minor release, re-check them.

---

## Docs rules (`/docs`)

**Rule 17 — The docs are polyris' docs, generated at build time.** Their only source is
`../polyris/docs` (and `GLOSSARY.md`) at the tags in `polyris-docs.json`. `content/docs/` and
`public/docs-assets/` are written by `npm run docs:prepare` and gitignored: never edit or
commit them. To change a page, change it in polyris. A release's docs publish themselves:
`.github/workflows/docs-sync.yml` checks the polyris releases on an hourly schedule, which
GitHub often runs hours late, and, when the site builds on the new ones with every docs check
and passes the E2E tests, commits their tags to `main` and deploys; no token is involved. When
an E2E test fails only because polyris renamed a page or a section, the pull request that
corrects the test also sets the new tags in `polyris-docs.json`: CI tests the docs at the pinned
tags. To keep a release's docs off the site, add its tag to `skip` there: the next run takes the
release before it. To preview docs not yet released: `POLYRIS_DOCS_DIR=../polyris npm run dev`.

**Rule 22 — One version of the docs per polyris minor version.** `/docs/` is polyris' newest
release (`tag`). When a new minor version takes its place, the version it follows moves to
`/docs/<minor>/` and stays there, at its own last release (`older`). `docs-sync.yml` keeps both
with `scripts/docs/pin-releases.mjs`; a version that never was the latest here does not join, so
a release whose docs fail the checks cannot hold back the ones after it. To stop serving an old
version, remove it from `older`. The version menu is Fumadocs' own: `prepare.ts` writes each
version to a folder with `"root": "version"`, and the menu shows once there are two. An older
version is kept for its readers, not for search engines: every page opens with a notice that
leads to the latest page made from the same polyris file, is `noindex`, and is not in the
sitemap; its search covers only itself, and its install commands name its release. To see the
menu while there is one version, set `"older": ["v1.3.2"]` in `polyris-docs.json` and do not
commit it; `ci.yml` does the same to build and test two versions.

**Rule 18 — The sidebar is `docs/README.md`.** Each `## Section` with a table of links is a
group, each row a page, URL `/docs/<section>/<file-name>/`; the row's second column is the
page's description. Every other `.md` file under `docs/` fails the build unless it is in
`UNPUBLISHED` (`transform.ts`): files polyris keeps out of the index on purpose, for people
working on polyris itself. A new page therefore never misses the site unnoticed; add a file
to `UNPUBLISHED` only when it is not written for users. Only the latest version is checked for
this: an older release can no longer be corrected. The `Contributing` section stays on
GitHub (`EXCLUDED_SECTIONS`). `/docs` itself shows the index's introduction
and then the sections as cards, never the index's tables of file names. A link whose text is a
published page's file name (`DSL.md`, `DSL.md#trigger-rules`) reads as the page's title
(`Python DSL reference § Trigger rules`): the docs never show `.md` names of their own pages.
Every kept heading gets the anchor GitHub gives it as an explicit id (`## Retries [#retries]`),
numbered over the whole file, so a link written for GitHub opens the same heading here.

**Rule 19 — A broken docs link fails the build; fix it in polyris.** `transform.ts` rejects
a link to a path missing at the tag, and an anchor its target lacks: a heading a published page
keeps, a section `/docs` shows, or a heading of a Markdown file the link leads to on GitHub. Do not loosen the
check or skip a file to make the build pass: fix the link in polyris; until a release has the
fix, the site stays at the one before. An older version's release can no longer be corrected:
add its tag to `skip` in `polyris-docs.json`. The site's own links into the docs live in `siteConfig`
(`docs`, `quickstart`, `docsPages`), and `prepare.ts` fails the build when one is not a page
of the latest version: add a new one there, never as a literal in a component. After
`next build`, `postbuild` checks every internal link of `out/` as rendered (pages, files and
anchor ids), so a change in how Fumadocs makes anchors, or a broken link anywhere on the site,
also stops the build.

## React component rules

**Rule 16 — A `Button` that renders a link sets `nativeButton={false}`.**
shadcn's `Button` is Base UI's, which expects a native `<button>`. With
`render={<Link … />}` it renders an `<a>`, and Base UI warns in the console
unless the Button says so: `<Button nativeButton={false} render={<Link … />}>`.

**Rule 8 — Clean up all timers.**
Every `setTimeout` or `setInterval` inside a component must be stored in a
`useRef` and cancelled in a `useEffect` cleanup. Also cancel before scheduling
a new one (prevents stale callbacks from racing). Pattern:

```ts
const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
// before setting: if (timerRef.current) clearTimeout(timerRef.current)
// on unmount:     useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])
```

**Rule 9 — No IIFEs in component bodies.**
If you need to compute a value with a `switch`/`if`, write a named pure function
outside the component and call it in JSX. `(() => { ... })()` inside render is
a code smell — it hides logic, can't be tested in isolation, and obscures intent.

**Rule 10 — String constants belong outside components.**
Repeated string literals (font families, URLs, labels) must be extracted to a
named `const` at module scope or in `src/lib/`. Inline template literals longer
than ~5 lines (e.g. multi-line code samples) belong in `src/lib/`, not in page
or component files.

---

## Licensing

**Rule 21 — A font ships with its license.** Every font the site serves, including one that
`next/font` downloads, has its copyright line in `public/fonts/OFL.txt`; a font under another
license gets its own license file there. The site's code is Apache 2.0 (`LICENSE`), copyright
Quintagroup Software OÜ; the README's _License_ section says what that does not cover.

---

## Commit / PR hygiene

- One logical change per commit.
- Commit message: imperative, English, ≤72 chars subject line.
- Before any commit: `npm run lint && npm run typecheck && npm run build && npm run test:run`.

---

## Testing rules

**Rule 11 — Explicit vitest imports in every test file.**
Always import `describe`, `it`, `expect`, etc. from `"vitest"` explicitly — do not rely on globals
even though `globals: true` is set in vitest config. TypeScript will not catch missing global
imports until `tsc` is run against a vitest-aware tsconfig.

**Rule 12 — E2E webServer uses `npm run dev`.**
`playwright.config.ts` uses `npm run dev` (not `npm run start`) as the webServer command.
`next start` requires a Node.js server and breaks with `output: "export"`. `npm run dev` works
for both the current static export and the future full SSR setup — do not change this to
`next start` until `output: "export"` is removed from `next.config.ts`.

**Rule 13 — E2E tests assert content, not containers.**
Playwright tests must check visible, meaningful content (headings, labels, button text) —
not bare structural elements like `<main>` or `<section>` that are always present regardless
of whether child components rendered correctly.
Do not quote the text of polyris' docs (a card's description, a paragraph): any release may
reword it.

**Rule 20 — E2E on the dev server: warm up, then retry clicks.** `npm run dev` compiles a
route on its first request, and a click during hydration is lost. Request the routes a test
opens in `beforeAll`, and wrap a click that navigates or opens a dialog in
`expect(async () => { click; expect result }).toPass()` (see `e2e/docs.spec.ts`). When a page
could show something stale until a request ends, delay that request in the test (`page.route`,
see `e2e/docs-versions.spec.ts`): on a fast machine the request wins, and the bug shows only in
CI and to readers on a slow connection.

**Rule 14 — Scope Playwright locators to their container.**
Never use a bare `page.getByRole("link", { name: "X" })` when the same text appears in
multiple DOM regions (nav, hero, footer). Scope it: `page.getByRole("navigation").getByRole("link", …)`.
Unscoped locators trigger strict-mode violations the moment a second matching element exists.
