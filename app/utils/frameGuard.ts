import { LOCALE_PREFIX_RE } from './locales'

/** Pages where a click pays, cancels or connects an account, in any language and any letter case (the
 * router matches `/Cuenta` too). */
export function frameGuarded(rawPath: string): boolean {
  const path = (rawPath.split(/[?#]/)[0] || '/').toLowerCase().replace(LOCALE_PREFIX_RE, '')
  return /^\/(?:cuenta|conectar)(?:\/|$)/.test(path)
}
