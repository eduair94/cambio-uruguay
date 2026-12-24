// Firebase's auth helper pages (/__/auth/handler, /__/auth/iframe…) proxied from the project's
// Firebase Hosting domain, so Google sign-in runs first-party: see utils/firebaseAuthDomain.ts.
import { firebaseAuthUpstream } from '../../../../utils/firebaseAuthDomain'
import { patientFetch } from '../../../utils/patientFetch'

export default defineEventHandler(event => {
  if (event.method !== 'GET' && event.method !== 'HEAD') {
    setResponseHeader(event, 'allow', 'GET, HEAD')
    throw createError({ statusCode: 405, statusMessage: 'Method Not Allowed' })
  }
  const upstream = firebaseAuthUpstream(useRuntimeConfig(event).public.firebase?.authDomain)
  if (!upstream) throw createError({ statusCode: 404, statusMessage: 'Not found' })
  // The helper pages need nothing from the reader's request but the URL: the site's cookies
  // (consent, language, Clarity…) stay here.
  const headers = getProxyRequestHeaders(event)
  delete headers.cookie
  delete headers.authorization
  // event.path keeps the /__/auth prefix and the query string the SDK put there.
  return sendProxy(event, `https://${upstream}${event.path}`, {
    fetchOptions: { method: event.method, headers },
    fetch: patientFetch as typeof fetch,
  })
})
