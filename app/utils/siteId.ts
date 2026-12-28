/** Donde cada negocio tiene su página adentro de un sitio que comparten miles. */
const SHARED = /^(?:instagram|facebook|linktr|agora)\.\w+$/

/** De quién es un enlace: el dominio («www.» y «mail.» son el mismo) o, en un sitio compartido, la cuenta. */
export function siteId(url: string): string {
  const { hostname, pathname } = new URL(url)
  const host = hostname.replace(/^(?:www|mail)\./, '')
  return SHARED.test(host) ? `${host}/${pathname.split('/')[1]!.toLowerCase()}` : host
}
