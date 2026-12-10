import { defineConfig } from "fumadocs-mdx/config"
import { CODE_THEME } from "./src/lib/code-theme"

// Fumadocs MDX options for /docs (content/docs).
export default defineConfig({
  mdxOptions: {
    // Code blocks look like the landing page's editor panels, in both themes.
    rehypeCodeOptions: { themes: { light: CODE_THEME, dark: CODE_THEME } },
  },
})
