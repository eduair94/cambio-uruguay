import type { MaybeRefOrGetter } from 'vue'
import { pageJsonLd, pageMeta, pageUrl, type PageSeo } from '~/utils/pageSeo'

/**
 * Title, description, canonical, social card and JSON-LD of a page, from one object
 * (`utils/pageSeo.ts` says what each field does).
 *
 *     usePageSeo({ path: '/x', title: 'X en Uruguay', description: '…', verifiedAt: '2026-12-22' })
 *
 * An editorial page does not call it: `<ContentPage>` does. It is for the pages with their own
 * layout (a directory, a dashboard). Pass a getter when a field depends on data that loads.
 */
export function usePageSeo(input: MaybeRefOrGetter<PageSeo>) {
  const page = computed(() => toValue(input))
  const meta = computed(() => pageMeta(page.value))

  if (page.value.fixedImage)
    defineOgImage(
      page.value.image
        ? { url: page.value.image }
        : { url: '/img/og.png', width: 1536, height: 1024 }
    )
  else
    defineOgImageComponent('Cambio', {
      title: () => page.value.card?.title ?? page.value.title,
      subtitle: () => page.value.card?.subtitle ?? page.value.description,
      tag: () => page.value.card?.tag ?? '',
    })

  useSeoMeta({
    title: () => meta.value.title,
    description: () => meta.value.description,
    ogTitle: () => meta.value.ogTitle,
    ogDescription: () => meta.value.ogDescription,
    ogType: () => meta.value.ogType,
    ogUrl: () => meta.value.ogUrl,
    twitterCard: 'summary_large_image',
    twitterTitle: () => meta.value.twitterTitle,
    twitterDescription: () => meta.value.twitterDescription,
  })

  useHead(() => ({
    link: [{ rel: 'canonical', href: pageUrl(page.value.path) }],
    // Only when the page has them: an empty `robots` would replace the site-wide one with nothing.
    meta: [
      ...(page.value.keywords?.length
        ? [{ name: 'keywords', content: page.value.keywords.join(', ') }]
        : []),
      ...(page.value.robots ? [{ name: 'robots', content: page.value.robots }] : []),
    ],
    // The key: without one unhead matches a <script> by its content, and a node that differs
    // between the server and the browser would leave two of them (see useFaqSchema).
    script: [
      {
        key: 'page-jsonld',
        type: 'application/ld+json',
        innerHTML: JSON.stringify(pageJsonLd(page.value)),
      },
    ],
  }))

  return { canonicalUrl: computed(() => pageUrl(page.value.path)) }
}
