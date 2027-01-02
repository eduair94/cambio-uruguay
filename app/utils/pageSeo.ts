// The head of a page (title, description, canonical, social tags, breadcrumb and JSON-LD) built from
// one small object. `composables/usePageSeo.ts` registers it; everything that can be wrong is decided
// here, where a unit test can look at it.
//
// WHY IT EXISTS (2026-12-22). 366 pages wrote `useSeoMeta` by hand and 352 their own JSON-LD: the same
// title in four fields, the same address in three, the same breadcrumb list with its positions typed
// one by one. Each copy was a chance to leave one behind when a title changed.
//
// PURE module: no Vue or Nuxt, relative imports only.

import { SITE_URL } from './authorEntity'

/** One step of the trail: `path` is app-relative; the last step (this page) needs none. */
export interface PageCrumb {
  readonly label: string
  readonly path: string
}

/** Something the page cites. Extra fields in a catalogue's own source type are fine. */
export interface PageSource {
  readonly label: string
  readonly url: string
  /** Who publishes it, shown after the link. */
  readonly publisher?: string
}

/** What a page says about itself to search engines and social networks. */
export interface PageSeo {
  /** App-relative path, e.g. `/renovar-cedula-de-identidad-uruguay`. */
  readonly path: string
  /** The `<title>`, WITHOUT the brand: it is added here. */
  readonly title: string
  /** The meta description, up to 155 characters, with the answer first. */
  readonly description: string
  /** The page's name in the breadcrumb; the title when missing. */
  readonly crumb?: string
  /** The pages between the home and this one. Only a parent the page also shows the reader. */
  readonly parents?: readonly PageCrumb[]
  /** `article` (default) for a page that explains; `website` for a tool, an index or a directory. */
  readonly type?: 'article' | 'website'
  /** ISO day the content was last checked: `dateModified` of the article. Without it, no article. */
  readonly verifiedAt?: string
  /** ISO instant it was published. With it the article is a `NewsArticle`: only for dated news. */
  readonly publishedAt?: string
  /** ISO instant of its last change, when it is not the day it was checked. */
  readonly updatedAt?: string
  /** Emitted as `citation` of the article. */
  readonly sources?: readonly PageSource[]
  /** Extra JSON-LD nodes (a Dataset, an ItemList…), after the trail and the article. */
  readonly graph?: readonly Readonly<Record<string, unknown>>[]
  readonly keywords?: readonly string[]
  /** The text on the social card when it should differ from the title and description. */
  readonly card?: { readonly title?: string; readonly subtitle?: string; readonly tag?: string }
  /** The site's image instead of a card with the title: one page per record, and a bot would draw them all. */
  readonly fixedImage?: boolean
  /** With `fixedImage`, the picture itself: the cover of the video the page is about. */
  readonly image?: string
  /** Only for a page that must stay out of the index. */
  readonly robots?: string
}

const BRAND = 'Cambio Uruguay'

/** The absolute address of a page. The home has no trailing slash, like every other canonical. */
export function pageUrl(path: string): string {
  return path === '/' ? SITE_URL : `${SITE_URL}${path}`
}

/** The `<title>` as published. The same rule as app.vue's `titleTemplate`. */
export function pageTitle(title: string): string {
  return /cambio uruguay/i.test(title) ? title : `${title} | ${BRAND}`
}

/** The whole trail, home first and this page last: what the reader sees and what the JSON-LD says. */
export function pageTrail(page: PageSeo): PageCrumb[] {
  return [
    { label: BRAND, path: '/' },
    ...(page.parents ?? []),
    { label: page.crumb ?? page.title, path: page.path },
  ]
}

export function breadcrumbNode(trail: readonly PageCrumb[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((crumb, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: crumb.label,
      item: pageUrl(crumb.path),
    })),
  }
}

function articleNode(page: PageSeo) {
  return {
    '@type': page.publishedAt ? 'NewsArticle' : 'Article',
    headline: page.title,
    description: page.description,
    inLanguage: 'es-UY',
    ...(page.publishedAt
      ? {
          datePublished: page.publishedAt,
          image: `${SITE_URL}/__og-image__/image${page.path}/og.png`,
          author: { '@type': 'Organization', name: BRAND, url: SITE_URL },
        }
      : {}),
    dateModified: page.updatedAt ?? page.verifiedAt,
    mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl(page.path) },
    publisher: { '@type': 'Organization', name: BRAND, url: SITE_URL },
    ...(page.sources?.length
      ? {
          citation: page.sources.map(source => ({
            '@type': 'CreativeWork',
            name: source.label,
            url: source.url,
          })),
        }
      : {}),
  }
}

/** The page's JSON-LD. The FAQ is not here: `FaqSection` emits its own `FAQPage`. */
export function pageJsonLd(page: PageSeo) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbNode(pageTrail(page)),
      ...(page.verifiedAt && (page.type ?? 'article') === 'article' ? [articleNode(page)] : []),
      ...(page.graph ?? []),
    ],
  }
}

/** The nine tags `useSeoMeta` takes. */
export function pageMeta(page: PageSeo) {
  return {
    title: pageTitle(page.title),
    description: page.description,
    ogTitle: page.title,
    ogDescription: page.description,
    ogType: page.type ?? 'article',
    ogUrl: pageUrl(page.path),
    twitterCard: 'summary_large_image',
    twitterTitle: page.title,
    twitterDescription: page.description,
  } as const
}
