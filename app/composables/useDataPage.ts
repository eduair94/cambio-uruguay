import type { DataPageResponse } from '~/utils/dataPage'
import type { JsonPage } from '~/utils/jsonPage'

/**
 * The «página de datos» of an address, for its route file. An address that never had one is a 404; one
 * that ran out of data goes to `fallback` (its directory), because it was indexed and has readers; and a
 * base that does not answer is a 503, so nobody indexes the gap.
 */
export async function useDataPage(
  path: string,
  fallback: (keys: Readonly<Record<string, string>>) => {
    path: string
    query?: Record<string, string>
  }
): Promise<DataPageResponse & { page: JsonPage }> {
  // Outside a component nothing restores Nuxt's context after an `await`, and `navigateTo` needs it.
  const nuxtApp = useNuxtApp()
  const { data, error } = await useFetch<DataPageResponse>('/api/data-pages', {
    key: `data-page-${path}`,
    query: { path },
  })
  const found = data.value
  if (!found) {
    const missing = error.value?.statusCode === 404
    throw createError({
      statusCode: missing ? 404 : 503,
      statusMessage: missing ? 'Page Not Found' : 'Service Unavailable',
      fatal: true,
    })
  }
  if (!found.page) {
    await nuxtApp.runWithContext(() =>
      navigateTo(fallback(found.keys), { redirectCode: 302, replace: true })
    )
    // In the browser the directory is already taking this page's place: an error here would cover it. On
    // the server the answer is the redirect, and the error only stops the rest of the page.
    if (import.meta.client) return new Promise<never>(() => {})
    throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
  }
  return { ...found, page: found.page }
}
