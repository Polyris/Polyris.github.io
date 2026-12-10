import { Callout } from "fumadocs-ui/components/callout"
import { CodeBlock, Pre } from "fumadocs-ui/components/codeblock"
import defaultMdxComponents from "fumadocs-ui/mdx"
import type { MDXComponents } from "mdx/types"
import { cn } from "@/lib/utils"

// Prose as the landing page sets its text: bold, tight headings and brand-colored
// links. A heading's own anchor link keeps the heading's color.
export const DOCS_PROSE = cn(
  "prose-headings:font-bold prose-headings:tracking-tight",
  "prose-a:text-brand prose-a:no-underline prose-a:hover:underline",
  "prose-headings:[&_a]:text-inherit prose-headings:[&_a]:hover:no-underline",
)

// How the polyris markdown renders at /docs.
export const docsMdxComponents: MDXComponents = {
  ...defaultMdxComponents,
  // The polyris docs write their notes as blockquotes.
  blockquote: ({ children }) => <Callout>{children}</Callout>,
  // Code keeps its shiki theme's background (source.config.ts): the landing
  // page's dark editor panel, in both site themes.
  pre: (props) => (
    <CodeBlock {...props} keepBackground>
      <Pre>{props.children}</Pre>
    </CodeBlock>
  ),
}
