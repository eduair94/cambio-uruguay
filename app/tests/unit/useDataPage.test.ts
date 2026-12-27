import { afterEach, describe, expect, it, vi } from 'vitest'
import { useDataPage } from '../../composables/useDataPage'

// Nuxt's context is gone after the `await` of a composable: a helper that needs it throws, and a page
// without data answered 500 instead of the redirect.
let inside = true
const navigateTo = vi.fn(async () => {
  if (!inside) throw new Error('[nuxt] instance unavailable')
})
function nuxt(found: unknown, error: unknown = null) {
  inside = true
  vi.stubGlobal('navigateTo', navigateTo)
  vi.stubGlobal('createError', (input: object) => Object.assign(new Error('page'), input))
  vi.stubGlobal('useNuxtApp', () => ({
    runWithContext: (run: () => unknown) => {
      inside = true
      return run()
    },
  }))
  vi.stubGlobal('useFetch', async () => {
    await Promise.resolve()
    inside = false
    return { data: { value: found }, error: { value: error } }
  })
}
const fallback = (keys: Readonly<Record<string, string>>) => ({ path: `/lista/${keys.marca}` })

afterEach(() => {
  vi.unstubAllGlobals()
  navigateTo.mockClear()
})

describe('useDataPage', () => {
  it('sends the page that ran out of data to its directory', async () => {
    nuxt({ keys: { marca: 'james' }, page: null, groups: [] })
    // Unit tests run as the browser (vitest.config.ts), where the page keeps waiting while the router
    // replaces it: an error there would cover the directory it is going to.
    const settled = vi.fn()
    useDataPage('/x', fallback).then(settled, settled)
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(settled).not.toHaveBeenCalled()
    expect(navigateTo).toHaveBeenCalledWith(
      { path: '/lista/james' },
      { redirectCode: 302, replace: true }
    )
  })

  it.each([
    [404, 404],
    [500, 503],
  ])('an API that answers %i is a %i', async (statusCode, expected) => {
    nuxt(null, { statusCode })
    await expect(useDataPage('/x', fallback)).rejects.toMatchObject({ statusCode: expected })
    expect(navigateTo).not.toHaveBeenCalled()
  })
})
