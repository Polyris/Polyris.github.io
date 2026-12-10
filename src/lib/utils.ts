export { cn } from "cn"

/** A link that leaves the site, and so opens in a new tab. */
export function isExternalHref(href: string): boolean {
  return /^https?:\/\//.test(href)
}
