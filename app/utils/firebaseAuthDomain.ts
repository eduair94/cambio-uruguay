// Firebase signs in with Google through a helper page served from `authDomain`. With the default
// `<project>.firebaseapp.com` that page is a third-party site, and browsers that block third-party
// storage (Brave, Safari, Firefox, Chrome with partitioning) break the sign-in: the popup opens and
// never hands the session back. Serving the helper from our own domain (server/routes/__/auth)
// makes it first-party. Google only accepts the handler URLs registered on the OAuth client, so a
// host belongs here only after `https://<host>/__/auth/handler` is listed there.
export const FIRST_PARTY_AUTH_HOSTS: readonly string[] = ['cambio-uruguay.com']

/** The authDomain the SDK should use on this host: the host itself when it serves /__/auth. */
export function firebaseAuthDomainFor(
  configured: string | undefined,
  host: string
): string | undefined {
  return FIRST_PARTY_AUTH_HOSTS.includes(host.toLowerCase()) ? host.toLowerCase() : configured
}

/** Where /__/auth is proxied to: the project's own Firebase Hosting domain, nothing else. */
export function firebaseAuthUpstream(configured: string | undefined): string | null {
  const domain = (configured || '').trim().toLowerCase()
  return /^[a-z0-9-]+\.(?:firebaseapp\.com|web\.app)$/.test(domain) ? domain : null
}
