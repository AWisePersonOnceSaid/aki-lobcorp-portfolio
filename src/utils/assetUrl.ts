/**
 * Resolves public asset paths cleanly for both normal Vite dev/prod hosting
 * and self-contained standalone HTML artifact previews (via window.__INLINE_ASSETS__).
 */
export function assetUrl(path: string): string {
  if (typeof window !== 'undefined') {
    const inlineMap = (
      window as unknown as { __INLINE_ASSETS__?: Record<string, string> }
    ).__INLINE_ASSETS__
    if (inlineMap && inlineMap[path]) {
      return inlineMap[path]
    }
  }
  return path
}
