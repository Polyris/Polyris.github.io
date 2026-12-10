// @vitest-environment node
import { describe, expect, it } from "vitest"
import { findBrokenLinks } from "../../scripts/links/broken-links"

const page = (file: string, body: string) => ({ file, html: `<html><body>${body}</body></html>` })

const FILES = new Set([
  "index.html",
  "404.html",
  "docs/index.html",
  "docs/features/dsl/index.html",
  "docs-assets/docs/architecture/engine.svg",
  "icon.png",
])

const DSL = page("docs/features/dsl/index.html", '<h2 id="trigger-rules">Trigger rules</h2>')

function check(body: string) {
  return findBrokenLinks([page("docs/index.html", `<h1 id="top">Docs</h1>${body}`), DSL], FILES)
}

describe("findBrokenLinks", () => {
  it("accepts links to pages, with or without the trailing slash, and to files", () => {
    const report = check(
      '<a href="/docs/features/dsl/">a</a><a href="/docs/features/dsl">b</a>' +
        '<a href="/">c</a><a href="/404">d</a><a href="/docs-assets/docs/architecture/engine.svg">e</a>' +
        '<a href="/icon.png?v=1">f</a>',
    )
    expect(report).toEqual({ checked: 6, broken: [] })
  })

  it("accepts anchors the target page has, on another page or the same one", () => {
    const report = check(
      '<a href="/docs/features/dsl/#trigger-rules">a</a><a href="#top">b</a><a href="features/dsl/#trigger-rules">c</a>',
    )
    expect(report).toEqual({ checked: 3, broken: [] })
  })

  it("leaves external links alone", () => {
    const report = check(
      '<a href="https://github.com/Polyris/polyris">a</a><a href="mailto:x@example.com">b</a><a href="//cdn.example.com/x">c</a>',
    )
    expect(report).toEqual({ checked: 0, broken: [] })
  })

  it("reports a link to no page or file", () => {
    expect(check('<a href="/docs/features/gone/">a</a>').broken).toEqual([
      "docs/index.html: /docs/features/gone/ — no page or file",
    ])
  })

  it("reports a malformed %-escape and keeps a second # in the anchor", () => {
    expect(check('<a href="/docs/100%/">a</a><a href="#top#more">b</a>').broken).toEqual([
      "docs/index.html: /docs/100%/ — malformed %-escape",
      'docs/index.html: #top#more — no element with id "top#more"',
    ])
  })

  it("reports an anchor no element has, on another page or the same one", () => {
    expect(
      check('<a href="/docs/features/dsl/#gone">a</a><a href="#nowhere">b</a>').broken,
    ).toEqual([
      'docs/index.html: /docs/features/dsl/#gone — no element with id "gone"',
      'docs/index.html: #nowhere — no element with id "nowhere"',
    ])
  })
})
