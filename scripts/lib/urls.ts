/** A URL with a scheme (https:, mailto:) or a protocol-relative one (//host): it leaves the site. */
export function isExternalUrl(url: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith("//")
}

/** `decode(value)`, or null when the value holds a malformed escape such as a lone `%`. */
export function tryDecode(
  value: string,
  decode: (value: string) => string = decodeURIComponent,
): string | null {
  try {
    return decode(value)
  } catch {
    return null
  }
}
