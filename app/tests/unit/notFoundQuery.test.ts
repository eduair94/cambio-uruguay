import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { notFoundSuggestions, slugToQuery } from '../../utils/notFoundQuery'
import type { SearchDoc } from '../../utils/siteNav'
import { fold } from '../../utils/siteNav'

const doc = (to: string, title: string, keywords: string[] = []): SearchDoc => ({
  id: `page:${to}`,
  type: 'page',
  section: 'x',
  title,
  description: '',
  icon: 'mdi-file',
  to,
  keywords,
  _slug: fold(to.split('/').pop() ?? ''),
  _title: fold(title),
  _hay: fold(`${title} ${keywords.join(' ')}`),
})

describe('slugToQuery: the words of a dead URL', () => {
  it('keeps the topic words, in order, without locale, ids, numbers or stop words', () => {
    expect(slugToQuery('/alquileres-en-pocitos-2')).toBe('alquileres pocitos')
    expect(slugToQuery('/en/casa/brou/euro')).toBe('casa brou euro')
    expect(slugToQuery('/autos-usados-uruguay/MLU-123456789')).toBe('autos usados mlu')
    expect(slugToQuery('/guia_del_dolar.html?utm_source=x#top')).toBe('guia dolar')
    expect(slugToQuery('/Cotizaci%C3%B3n-del-d%C3%B3lar')).toBe('cotización dólar')
  })

  it('says nothing for the root or a path made only of noise', () => {
    expect(slugToQuery('/')).toBe('')
    expect(slugToQuery('/2024/11/05')).toBe('')
    expect(slugToQuery('/a1b2c3d4e5f6')).toBe('')
  })

  it('stops at five words', () => {
    expect(slugToQuery('/uno-dos-tres-cuatro-cinco-seis-siete').split(' ')).toHaveLength(5)
  })
})

describe('notFoundSuggestions: pages for those words', () => {
  const docs = [
    doc('/alquileres-uruguay', 'Alquileres en Uruguay', ['alquiler', 'alquileres']),
    doc('/barrios/pocitos', 'Pocitos: alquileres y servicios'),
    doc('/dolar-hoy', 'Dólar hoy', ['dolar']),
    { ...doc('/x', 'Alquileres externos'), to: undefined, href: 'https://example.com' },
  ]

  it('offers the whole phrase first, then each word, never twice and never a page-less doc', () => {
    const titles = notFoundSuggestions('alquileres pocitos', docs).map(d => d.to)
    expect(titles[0]).toBe('/barrios/pocitos')
    expect(titles).toContain('/alquileres-uruguay')
    expect(new Set(titles).size).toBe(titles.length)
    expect(titles).not.toContain(undefined)
  })

  it('respects the limit and returns nothing for an empty query', () => {
    expect(notFoundSuggestions('alquileres pocitos', docs, 1)).toHaveLength(1)
    expect(notFoundSuggestions('', docs)).toEqual([])
  })
})

describe('the 404 renders inside the site', () => {
  const errorPage = readFileSync(resolve(__dirname, '../../error.vue'), 'utf8')
  const view = readFileSync(resolve(__dirname, '../../components/NotFoundView.vue'), 'utf8')

  it('wraps only the 404 in the layout; other failures keep the bare page', () => {
    expect(errorPage).toMatch(/<DefaultLayout v-else-if="notFound">[\s\S]*<NotFoundView/)
    expect(errorPage).toMatch(/<main v-else class="error-page">/)
  })

  it('keeps the page around the 404 still while the next one loads', () => {
    // <NuxtLayout> hands the layout the live route: its menu and related pages changed under a 404
    // that was still on screen.
    expect(errorPage).not.toMatch(/<NuxtLayout\s/)
    expect(errorPage).toContain('const openedAt = useRouter().currentRoute.value')
    // Nuxt clears the error before the next page is ready; without `ads: false` the ad column
    // opened beside the 404 (measured live, 2026-12-24).
    expect(errorPage).toContain(
      'provide(PageRouteSymbol, { ...openedAt, meta: { ...openedAt.meta, ads: false } })'
    )
    expect(errorPage).toMatch(/<NuxtLoadingIndicator \/>[\s\S]*<NotFoundView/)
  })

  it('searches and links without reloading', () => {
    expect(view).toMatch(/@submit\.prevent="search"/)
    expect(view).toMatch(/navigateTo\(\{ path: localePath\('\/buscar'\)/)
    expect(view).not.toMatch(/<a\s[^>]*href=/)
  })

  it('keeps the dark-theme ink of the bare page inside :global()', () => {
    expect(errorPage).not.toMatch(/:global\(html\[data-theme='dark'\]\) \./)
    expect(errorPage).toContain(":global(html[data-theme='dark'] .error-page)")
  })
})
