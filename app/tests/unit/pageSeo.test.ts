import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  pageJsonLd,
  pageMeta,
  pageTitle,
  pageTrail,
  pageUrl,
  type PageSeo,
} from '../../utils/pageSeo'

// What `usePageSeo()` writes, by value. `seoContract.test.ts` stops grepping the pages that use it
// (there is nothing in them to grep), so this file is what holds their head.

const PAGE: PageSeo = {
  path: '/renovar-la-cedula',
  title: 'Renovar la cédula',
  crumb: 'Cómo renovar la cédula',
  description: 'Se agenda por internet.',
  verifiedAt: '2026-12-20',
  sources: [{ label: 'La ficha', url: 'https://www.gub.uy/ficha', publisher: 'gub.uy' }],
}

describe('pageMeta', () => {
  it('writes the nine tags every page carries', () => {
    expect(pageMeta(PAGE)).toEqual({
      title: 'Renovar la cédula | Cambio Uruguay',
      description: 'Se agenda por internet.',
      ogTitle: 'Renovar la cédula',
      ogDescription: 'Se agenda por internet.',
      ogType: 'article',
      ogUrl: 'https://cambio-uruguay.com/renovar-la-cedula',
      twitterCard: 'summary_large_image',
      twitterTitle: 'Renovar la cédula',
      twitterDescription: 'Se agenda por internet.',
    })
  })

  it('does not repeat a brand the title already says', () => {
    expect(pageTitle('Cambio Uruguay en el diario')).toBe('Cambio Uruguay en el diario')
  })

  it('the home has no trailing slash', () => {
    expect(pageUrl('/')).toBe('https://cambio-uruguay.com')
  })
})

describe('pageJsonLd', () => {
  it('is the trail and the article, with its sources as citations', () => {
    expect(pageJsonLd(PAGE)).toEqual({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            {
              '@type': 'ListItem',
              position: 1,
              name: 'Cambio Uruguay',
              item: 'https://cambio-uruguay.com',
            },
            {
              '@type': 'ListItem',
              position: 2,
              name: 'Cómo renovar la cédula',
              item: 'https://cambio-uruguay.com/renovar-la-cedula',
            },
          ],
        },
        {
          '@type': 'Article',
          headline: 'Renovar la cédula',
          description: 'Se agenda por internet.',
          inLanguage: 'es-UY',
          dateModified: '2026-12-20',
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': 'https://cambio-uruguay.com/renovar-la-cedula',
          },
          publisher: {
            '@type': 'Organization',
            name: 'Cambio Uruguay',
            url: 'https://cambio-uruguay.com',
          },
          citation: [
            { '@type': 'CreativeWork', name: 'La ficha', url: 'https://www.gub.uy/ficha' },
          ],
        },
      ],
    })
  })

  it('a tool or an index carries its trail and its own nodes, without an article', () => {
    const graph = pageJsonLd({
      ...PAGE,
      type: 'website',
      parents: [{ label: 'Trámites', path: '/tramites' }],
      graph: [{ '@type': 'Dataset', name: 'Precios' }],
    })['@graph']
    expect(graph.map(node => (node as { '@type': string })['@type'])).toEqual([
      'BreadcrumbList',
      'Dataset',
    ])
    expect(pageTrail({ ...PAGE, parents: [{ label: 'Trámites', path: '/tramites' }] })).toEqual([
      { label: 'Cambio Uruguay', path: '/' },
      { label: 'Trámites', path: '/tramites' },
      { label: 'Cómo renovar la cédula', path: '/renovar-la-cedula' },
    ])
  })
})

describe('usePageSeo registers all of it', () => {
  const source = (file: string) => readFileSync(join(__dirname, '..', '..', file), 'utf8')

  it('title and tags, canonical, JSON-LD and the social card', () => {
    const composable = source('composables/usePageSeo.ts')
    expect(composable).toMatch(/useSeoMeta\s*\(/)
    for (const tag of Object.keys(pageMeta(PAGE))) expect(composable).toMatch(`${tag}:`)
    expect(composable).toMatch(/rel: 'canonical', href: pageUrl\(/)
    expect(composable).toContain('application/ld+json')
    expect(composable).toContain('pageJsonLd(')
    expect(composable).toContain("defineOgImageComponent('Cambio'")
  })

  it('and ContentPage calls it, with the robots of a view that is not indexed', () => {
    expect(source('components/ContentPage.vue')).toMatch(
      /usePageSeo\(\(\) =>\s*props\.robots \? \{ \.\.\.props\.page, robots: props\.robots \} : props\.page\s*\)/
    )
  })
})
