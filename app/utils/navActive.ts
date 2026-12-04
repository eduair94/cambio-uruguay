import { LOCALE_PREFIX_RE } from '~/utils/locales'

/**
 * Whether a navigation entry (`path`, already localized) is the section the reader is in.
 *
 * A prefix test alone marked `/comparar` active on `/comparar-portales-de-alquiler-uruguay`
 * (site audit, 2026-12-04): the match has to end at a path segment, not in the middle of one.
 */
export function isNavPathActive(currentPath: string, path: string): boolean {
  if (path === '/') {
    // The home in any locale: `/`, `/es`, `/en`, `/fr`…
    return (
      currentPath === '/' ||
      currentPath === '/es' ||
      currentPath.replace(LOCALE_PREFIX_RE, '') === ''
    )
  }
  const base = path.endsWith('/') ? path.slice(0, -1) : path
  return currentPath === base || currentPath.startsWith(`${base}/`)
}
