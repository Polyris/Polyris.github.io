import { Callout } from "fumadocs-ui/components/callout"
import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock"
import defaultMdxComponents from "fumadocs-ui/mdx"
import type { MDXComponents } from "mdx/types"
import { Children, isValidElement, type ReactElement, type ReactNode } from "react"
import { cn } from "@/lib/utils"

// Prose as the landing page sets its text: bold, tight headings and brand-colored
// links. A heading's own anchor link keeps the heading's color.
export const DOCS_PROSE = cn(
  "prose-headings:font-bold prose-headings:tracking-tight",
  "prose-a:text-brand prose-a:no-underline prose-a:hover:underline",
  "prose-headings:[&_a]:text-inherit prose-headings:[&_a]:hover:no-underline",
)

const WARNING_LEAD = /^(warning|caution|danger)\b/i

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children)
  return Children.toArray(node).map(textOf).join("")
}

/**
 * A blockquote is a warning when its first paragraph opens in bold with
 * Warning, Caution or Danger (`> **Warning:** ...`), else a note.
 */
function calloutType(children: ReactNode): "warn" | "info" {
  const paragraph = Children.toArray(children).find(isValidElement) as
    ReactElement<{ children?: ReactNode }> | undefined
  const lead = paragraph && Children.toArray(paragraph.props.children)[0]
  return isValidElement(lead) && lead.type === "strong" && WARNING_LEAD.test(textOf(lead))
    ? "warn"
    : "info"
}

// How the polyris markdown renders at /docs.
export const docsMdxComponents: MDXComponents = {
  ...defaultMdxComponents,
  // The polyris docs write their notes and warnings as blockquotes.
  blockquote: ({ children }) => <Callout type={calloutType(children)}>{children}</Callout>,
  // Code keeps its shiki theme's background (source.config.ts): the landing
  // page's dark editor panel, in both site themes.
  pre: (props) => (
    <CodeBlock {...props} keepBackground>
      <Pre>{props.children}</Pre>
    </CodeBlock>
  ),
}
