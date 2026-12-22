import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { keepCanonicalLocales } from '../../server/utils/sitemapLocales'
import {
  AUTO_TRANSLATE_LOCALES,
  announcedLocales,
  canonicalTarget,
  hreflangLocales,
  spanishOgImage,
  untranslatedRedirect,
  decodeEntities,
  fillTemplate,
  hashText,
  htmlSegments,
  isCoreLocalesOnly,
  isEmbargoed,
  isNoindexTranslation,
  isTranslatable,
  keepLeadingPunctuation,
  noindexTags,
  normalizeText,
  scanHtml,
  segmentKey,
  servedTranslations,
  translateHtml,
  translateSegment,
} from '../../utils/autoTranslate'
import { LOCALE_CODES } from '../../utils/locales'
import { ROBOTS_INDEXABLE } from '../../utils/robotsMeta'

const APP = resolve(__dirname, '../..')
// Keys are hashes of TEMPLATES (numbers already replaced by {n}), which is what the job stores.
const memory = (entries: Record<string, string>) =>
  new Map(Object.entries(entries).map(([template, text]) => [hashText(template), text]))

describe('auto-translate: segments and keys', () => {
  it('hashes deterministically, in the same 53-bit space on every runtime', () => {
    expect(hashText('Hoy el dólar está a {0}')).toBe(hashText('Hoy el dólar está a {0}'))
    expect(hashText('a')).not.toBe(hashText('b'))
    expect(hashText('Hoy el dólar está a {0}')).toMatch(/^[0-9a-z]{1,12}$/)
  })

  it('collapses whitespace the way a text node reads', () => {
    expect(normalizeText('  El dólar\n\t hoy  ')).toBe('El dólar hoy')
    expect(normalizeText('a b')).toBe('a b')
  })

  it('translates prose, not codes, figures, links or e-mails', () => {
    expect(isTranslatable('El dólar hoy')).toBe(true)
    expect(isTranslatable('USD')).toBe(false)
    expect(isTranslatable('$U 40,63')).toBe(false)
    expect(isTranslatable('BROU')).toBe(false)
    expect(isTranslatable('https://cambio-uruguay.com/mapa')).toBe(false)
    expect(isTranslatable('hola@cambio-uruguay.com')).toBe(false)
    expect(isTranslatable('x')).toBe(false)
  })

  it('keeps numbers out of the key and puts the live ones back', () => {
    const today = segmentKey('Hoy el dólar está a 40,63 y ayer a 40.10')
    const tomorrow = segmentKey('Hoy el dólar está a 41,02 y ayer a 40,63')
    expect(today.template).toBe('Hoy el dólar está a {0} y ayer a {1}')
    expect(today.hash).toBe(tomorrow.hash)
    expect(today.numbers).toEqual(['40,63', '40.10'])
    expect(fillTemplate('Today {0}, yesterday {1}', tomorrow.numbers)).toBe(
      'Today 41,02, yesterday 40,63'
    )
    expect(fillTemplate('Today {2}', ['1'])).toBeNull()
    expect(segmentKey('Al 02/11/2026 a las 10:30').numbers).toEqual(['02/11/2026', '10:30'])
  })

  it('translates a segment through the memory, or not at all', () => {
    const map = memory({ 'Hoy el dólar está a {0}': 'Today the dollar is at {0}' })
    expect(translateSegment('Hoy el dólar está a 39,90', map)).toBe('Today the dollar is at 39,90')
    expect(translateSegment('Otra frase', map)).toBeNull()
    expect(translateSegment('USD', map)).toBeNull()
  })

  // 2026-11-08: ~1.000 stored rows where Google filled the gap before a link or a figure.
  it('serves in Spanish a stored translation with brackets the Spanish lacks', () => {
    const map = memory({
      'Para cualquier consulta sobre privacidad podés escribirnos a':
        'Para qualquer dúvida sobre privacidade, escreva para [inserir endereço de e-mail aqui].',
      'Y si ya te lo retuvieron, el paso a paso está en':
        'If they have already held it, the step-by-step guide is at [link missing].',
      'Ver la nota [{0}] abajo': 'See note [{0}] below',
    })
    expect(
      translateSegment('Para cualquier consulta sobre privacidad podés escribirnos a', map)
    ).toBeNull()
    expect(translateSegment('Y si ya te lo retuvieron, el paso a paso está en', map)).toBeNull()
    expect(translateSegment('Ver la nota [1] abajo', map)).toBe('See note [1] below')
  })
})

describe('auto-translate: the HTML', () => {
  const html =
    '<div id="__nuxt"><!--[--><h1 title="Cotización de hoy">El dólar hoy:  <strong>40,63</strong> pesos</h1>' +
    '<p>Hoy el dólar está a 40,63 &amp; sube</p><code>no traducir</code>' +
    '<span translate="no">Cambio Fenix es nombre</span><p class="a notranslate">nada que ver</p>' +
    '<script>var a = "<p>dentro de un script</p>"</script><img alt="Mapa de casas" src="/a.png">' +
    '<p data-notranslate><b>tampoco esto</b> acá</p><br><p>Después del br</p><!--]--></div>'

  it('finds text nodes and translatable attributes, and skips code, scripts and opt-outs', () => {
    expect(htmlSegments(html).map(key => key.template)).toEqual([
      'Cotización de hoy',
      'El dólar hoy:',
      'pesos',
      'Hoy el dólar está a {0} & sube',
      'Mapa de casas',
      'Después del br',
    ])
  })

  it('decodes entities like the DOM does', () => {
    expect(decodeEntities('a &amp; b &#39;c&#39; &#x41; &quot;d&quot; &lt;e&gt;')).toBe(
      'a & b \'c\' A "d" <e>'
    )
  })

  it('replaces what the memory knows, keeps whitespace, and escapes the result', () => {
    const map = memory({
      'Cotización de hoy': "Today's rate",
      'El dólar hoy:': 'The dollar today:',
      'Hoy el dólar está a {0} & sube': 'Today the dollar is at {0} <rising>',
    })
    const result = translateHtml(html, map)
    expect(result.html).toContain('title="Today\'s rate"')
    expect(result.html).toContain('The dollar today:  <strong>40,63</strong> pesos')
    expect(result.html).toContain('<p>Today the dollar is at 40,63 &lt;rising&gt;</p>')
    expect(result.html).toContain('<code>no traducir</code>')
    expect(result.html).toContain('"<p>dentro de un script</p>"')
    expect(Object.keys(result.used)).toHaveLength(3)
    expect(result.translatedChars).toBeLessThan(result.chars)
  })

  it('is a no-op without translations', () => {
    expect(translateHtml(html, new Map()).html).toBe(html)
  })

  it('leaves in Spanish a stored row that invents a bracket, and does not hand it to the browser', () => {
    const page =
      '<p>Escribinos a <a href="mailto:admin@cambio-uruguay.com">admin@cambio-uruguay.com</a></p>'
    const map = memory({ 'Escribinos a': 'Write to us at [email address missing]' })
    const result = translateHtml(page, map)
    expect(result.html).toBe(page)
    expect(result.used).toEqual({})
    expect(result.translatedChars).toBe(0)
  })

  it('puts back the punctuation a sentence cut by a link started with', () => {
    // /pt/descuentos-con-tarjeta-uruguay read "TenguiVocê pode adicionar…" (2026-12-21).
    const page =
      '<p>Los datos son de las apps <a translate="no">Bankos</a> y <a translate="no">Tengui</a>; podés agregar todas</p>'
    const map = memory({
      'Los datos son de las apps': 'Os dados são dos apps',
      '; podés agregar todas': 'Você pode adicionar todas',
    })
    const result = translateHtml(page, map)
    expect(result.html).toContain('>Bankos</a>')
    expect(result.html).toContain('>Tengui</a>; Você pode adicionar todas</p>')
    expect(translateSegment('; podés agregar todas', map)).toBe('; Você pode adicionar todas')
  })

  it('keeps a translation that already has the mark, and leaves other segments alone', () => {
    expect(keepLeadingPunctuation(', y más', ', and more')).toBe(', and more')
    expect(keepLeadingPunctuation('. Seguí', 'Keep going')).toBe('. Keep going')
    expect(keepLeadingPunctuation('Hola', 'Hello')).toBe('Hello')
    expect(keepLeadingPunctuation('¿Qué?', 'What?')).toBe('What?')
  })

  it('never reads a piece of a tag as text', () => {
    for (const piece of scanHtml(html)) {
      expect(html.slice(piece.start, piece.end)).not.toMatch(/[<>]/)
    }
  })
})

describe('auto-translate: what a translated page may claim', () => {
  it('reserves a page with the semantics of the change log', () => {
    const routes = ['/historico/*', '/guias/', '/', '/en/retirar-efectivo-uruguay']
    expect(isEmbargoed('/historico/brou', routes)).toBe(true)
    expect(isEmbargoed('/historico', routes)).toBe(false)
    expect(isEmbargoed('/guias', routes)).toBe(true)
    expect(isEmbargoed('/guias/una', routes)).toBe(true)
    expect(isEmbargoed('/', routes)).toBe(true)
    expect(isEmbargoed('/mapa', routes)).toBe(false)
    expect(isEmbargoed('/retirar-efectivo-uruguay', routes)).toBe(true)
  })

  it('announces English and Portuguese everywhere, an extra locale only where it has copy', () => {
    const none = { translated: [], embargoed: false }
    expect(announcedLocales('/guias/una', none)).toEqual(['en', 'pt'])
    expect(announcedLocales('/mapa', none)).toContain('fr')
    expect(announcedLocales('/guias/una', { translated: ['fr', 'en'], embargoed: false })).toEqual([
      'en',
      'pt',
      'fr',
    ])
    expect(announcedLocales('/guias/una', { translated: ['fr'], embargoed: true })).toEqual([
      'en',
      'pt',
    ])
  })

  it('points the canonical at a Portuguese translation, at Spanish for every other one', () => {
    const translated = { translated: ['en', 'fr', 'pt'], embargoed: false }
    const none = { translated: [], embargoed: false }
    // Since 2026-12-01 only Portuguese translations are pages of their own: the English and extra
    // ones took Spanish searches from Uruguay (CANONICAL_TRANSLATION_LOCALES).
    expect(canonicalTarget('pt', '/guias/una', translated)).toBe('self')
    expect(canonicalTarget('en', '/guias/una', translated)).toBe('spanish')
    expect(canonicalTarget('fr', '/guias/una', translated)).toBe('spanish')
    // A page written in vue-i18n keeps its own word, translated or not.
    expect(canonicalTarget('en', '/historico/brou/usd', translated)).toBe('keep')
    expect(canonicalTarget('fr', '/mapa', translated)).toBe('keep')
    expect(canonicalTarget('es', '/guias/una', translated)).toBe('keep')
    // English and Portuguese of a Spanish-prose page: Spanish, whatever the page declared.
    expect(canonicalTarget('pt', '/guias/una', none)).toBe('spanish')
    expect(canonicalTarget('en', '/indicadores/unidad-reajustable', none)).toBe('spanish')
    // …but a localized page, or one written in vue-i18n whose canonical is pending, keeps its word.
    expect(canonicalTarget('en', '/historico/brou/usd', none)).toBe('keep')
    expect(canonicalTarget('pt', '/dolar/rivera', none)).toBe('keep')
    expect(canonicalTarget('en', '/', none)).toBe('keep')
    // A reserved page keeps exactly what it had.
    expect(canonicalTarget('pt', '/guias/una', { translated: [], embargoed: true })).toBe('keep')
    expect(canonicalTarget('de', '/guias/una', none)).toBe('spanish')
    expect(canonicalTarget('de', '/mapa', none)).toBe('keep')
    expect(canonicalTarget('en', '/guias/una', { translated: ['en'], embargoed: true })).toBe(
      'keep'
    )
  })

  it('names in hreflang only the English and Portuguese URLs that are canonical of themselves', () => {
    const none = { translated: [], embargoed: false }
    // Spanish prose: /en and /pt canonicalise to Spanish, so they are not alternates.
    expect(hreflangLocales('/convertir/200-reales-a-pesos-uruguayos', none)).toEqual([])
    expect(hreflangLocales('/guias/una', none)).toEqual([])
    // Machine-translated: only Portuguese is announced (CANONICAL_TRANSLATION_LOCALES).
    expect(hreflangLocales('/guias/una', { translated: ['en'], embargoed: false })).toEqual([])
    expect(hreflangLocales('/guias/una', { translated: ['en', 'pt'], embargoed: false })).toEqual([
      'pt',
    ])
    // Localized families and nav pages, and the vue-i18n pages whose canonical is pending.
    expect(hreflangLocales('/historico/brou/usd', none)).toEqual(['en', 'pt'])
    expect(hreflangLocales('/cotizacion/real', none)).toEqual(['en', 'pt'])
    expect(hreflangLocales('/dolar/rivera', none)).toEqual(['en', 'pt'])
    expect(hreflangLocales('/', none)).toEqual(['en', 'pt'])
    // A reserved page keeps the set it had: English and Portuguese, no machine-translated extra.
    expect(hreflangLocales('/guias/una', { translated: ['fr'], embargoed: true })).toEqual([
      'en',
      'pt',
    ])
    // Extra locales follow the same rule as before.
    expect(hreflangLocales('/mapa', none)).toContain('fr')
    expect(hreflangLocales('/guias/una', { translated: ['fr'], embargoed: false })).toEqual([])
  })

  // 2026-12-21: a canonical is a hint, and Google ignored it: it kept showing /ca/dolar/montevideo
  // or /vi/fecha-de-cobro-bps-uruguay to people searching in Spanish from Uruguay.
  it('keeps out of the index every translation whose canonical is the Spanish page', () => {
    const translated = { translated: ['en', 'fr', 'pt'], embargoed: false }
    const reserved = { translated: ['en', 'fr', 'pt'], embargoed: true }
    const none = { translated: [], embargoed: false }
    expect(isNoindexTranslation('fr', '/guias/una', translated)).toBe(true)
    expect(isNoindexTranslation('en', '/guias/una', translated)).toBe(true)
    expect(isNoindexTranslation('fr', '/dolar/montevideo', translated)).toBe(true)
    // A row of the change log measures the Spanish URL, so its extra translations leave too;
    // English keeps the head it had, as everywhere else on a reserved page.
    expect(isNoindexTranslation('fr', '/guias/una', reserved)).toBe(true)
    expect(isNoindexTranslation('en', '/guias/una', reserved)).toBe(false)
    // Spanish, and the pages written in vue-i18n.
    expect(isNoindexTranslation('es', '/guias/una', translated)).toBe(false)
    expect(isNoindexTranslation('en', '/dolar/montevideo', translated)).toBe(false)
    expect(isNoindexTranslation('en', '/', none)).toBe(false)
    expect(isNoindexTranslation('fr', '/mapa', none)).toBe(false)
    // Portuguese never: with the translation memory down its pages read as untranslated, and that
    // must not take them out of the index.
    expect(isNoindexTranslation('pt', '/guias/una', translated)).toBe(false)
    expect(isNoindexTranslation('pt', '/guias/una', none)).toBe(false)
  })

  it('never offers in hreflang a URL that it keeps out of the index', () => {
    const paths = ['/', '/guias/una', '/dolar/montevideo', '/mapa', '/avanzado', '/pizarra']
    for (const path of paths) {
      for (const embargoed of [false, true]) {
        const state = { translated: [...AUTO_TRANSLATE_LOCALES], embargoed }
        for (const locale of hreflangLocales(path, state)) {
          expect(isNoindexTranslation(locale, path, state), `${locale} ${path}`).toBe(false)
        }
      }
    }
  })

  it('says noindex without a canonical that contradicts it', () => {
    const tags = [
      { tag: 'title', textContent: 'Una', props: {} },
      { tag: 'meta', props: { name: 'robots', content: ROBOTS_INDEXABLE } },
      { tag: 'meta', props: { property: 'og:url', content: 'https://cambio-uruguay.com/una' } },
      { tag: 'link', props: { rel: 'canonical', href: 'https://cambio-uruguay.com/una' } },
      { tag: 'link', props: { rel: 'icon', href: '/favicon.ico' } },
    ]
    const out = noindexTags(tags)
    expect(out.map(tag => tag.props.name ?? tag.props.property ?? tag.props.rel)).toEqual([
      undefined,
      'robots',
      'og:url',
      'icon',
    ])
    expect(out[1]!.props.content).toBe('noindex, follow')
    // A page that already asked for something stricter keeps its word.
    const strict = [{ tag: 'meta', props: { name: 'robots', content: 'noindex, nofollow' } }]
    expect(noindexTags(strict)[0]!.props.content).toBe('noindex, nofollow')
  })

  it('sends an extra locale that does not have the page to the Spanish one, unrendered', () => {
    const none = { translated: [], embargoed: false }
    expect(untranslatedRedirect('fr', '/autos-usados-uruguay/ml-1', none)).toBe(
      '/autos-usados-uruguay/ml-1'
    )
    expect(untranslatedRedirect('fr', '/guias/una', { translated: ['fr'], embargoed: false })).toBe(
      null
    )
    // Reserved by the change log but translated: rendered (canonical to Spanish), not redirected.
    expect(untranslatedRedirect('fr', '/guias/una', { translated: ['fr'], embargoed: true })).toBe(
      null
    )
    expect(untranslatedRedirect('fr', '/guias/una', { translated: [], embargoed: true })).toBe(
      '/guias/una'
    )
    expect(canonicalTarget('fr', '/guias/una', { translated: ['fr'], embargoed: true })).toBe(
      'spanish'
    )
    // vue-i18n pages are whole in every locale; English and Portuguese always answered.
    expect(untranslatedRedirect('fr', '/pizarra', none)).toBe(null)
    expect(untranslatedRedirect('en', '/guias/una', none)).toBe(null)
    expect(untranslatedRedirect('es', '/guias/una', none)).toBe(null)
  })

  it('serves a store branch translated only in English and Portuguese', () => {
    const local = '/descuentos-con-tarjeta-uruguay/local/axion-011'
    expect(isCoreLocalesOnly(local)).toBe(true)
    // The brand page, the hub and every other family keep all their locales.
    expect(isCoreLocalesOnly('/descuentos-con-tarjeta-uruguay/marca/axion')).toBe(false)
    expect(isCoreLocalesOnly('/descuentos-con-tarjeta-uruguay')).toBe(false)
    expect(isCoreLocalesOnly('/guias/una')).toBe(false)

    const all = ['en', 'pt', 'fr', 'ja', 'ar']
    expect(servedTranslations(local, all)).toEqual(['en', 'pt'])
    expect(servedTranslations('/guias/una', all)).toEqual(all)

    // What the middleware does with it: the extra locale goes to the Spanish page unrendered, and
    // Portuguese keeps its own canonical and its place in the language menu.
    const state = { translated: servedTranslations(local, all), embargoed: false }
    expect(untranslatedRedirect('ja', local, state)).toBe(local)
    expect(untranslatedRedirect('pt', local, state)).toBe(null)
    expect(canonicalTarget('pt', local, state)).toBe('self')
    expect(announcedLocales(local, state)).toEqual(['en', 'pt'])
  })

  it('shares the Spanish image in the extra locales, and keeps the English one', () => {
    const base = 'https://cambio-uruguay.com/__og-image__/image'
    expect(spanishOgImage(`${base}/de/guias/una/og.png`)).toBe(`${base}/guias/una/og.png`)
    expect(spanishOgImage(`${base}/ja/og.png`)).toBe(`${base}/og.png`)
    expect(spanishOgImage(`${base}/en/guias/una/og.png`)).toBe(`${base}/en/guias/una/og.png`)
    // A page whose own slug starts like a locale code is not one.
    expect(spanishOgImage(`${base}/frontera/rivera/og.png`)).toBe(`${base}/frontera/rivera/og.png`)
  })

  it('translates into every locale of the site but Spanish, each once', () => {
    for (const code of AUTO_TRANSLATE_LOCALES) expect(LOCALE_CODES).toContain(code)
    expect(AUTO_TRANSLATE_LOCALES).not.toContain('es')
    expect(new Set(AUTO_TRANSLATE_LOCALES).size).toBe(AUTO_TRANSLATE_LOCALES.length)
    expect([...AUTO_TRANSLATE_LOCALES].sort()).toEqual(
      LOCALE_CODES.filter(code => code !== 'es').sort()
    )
  })
})

describe('auto-translate: the sitemap', () => {
  const spanish = (path: string) => ({
    loc: path,
    changefreq: 'weekly',
    alternatives: [
      { hreflang: 'es-ES', href: path },
      { hreflang: 'en-US', href: `/en${path}` },
      { hreflang: 'pt-PT', href: `/pt${path}` },
      { hreflang: 'x-default', href: path },
    ],
  })

  it('adds the Portuguese translation of a Spanish-only page, and no other one', () => {
    const urls = keepCanonicalLocales([spanish('/guias/una'), { loc: '/de/guias/una' }], {
      pages: new Map([['/guias/una', ['en', 'fr', 'pt']]]),
      isEmbargoed: () => false,
    })
    // English and the extra locales canonicalise to Spanish (CANONICAL_TRANSLATION_LOCALES).
    expect(urls.map(url => url.loc)).toEqual(['/guias/una', '/pt/guias/una'])
    const hreflangs = (url: unknown) =>
      (url as { alternatives?: Array<{ hreflang: string }> }).alternatives?.map(
        alternative => alternative.hreflang
      )
    expect(hreflangs(urls[0])).toEqual(['es-ES', 'pt-PT', 'x-default'])
    expect(hreflangs(urls[1])).toEqual(['es-ES', 'pt-PT', 'x-default'])
    expect((urls[1] as { changefreq?: string }).changefreq).toBe('weekly')
  })

  it('drops a translated extra URL that a source listed: it is not canonical of itself', () => {
    const urls = keepCanonicalLocales(
      [spanish('/guias/una'), { loc: '/fr/guias/una', alternatives: spanish('/x').alternatives }],
      { pages: new Map([['/guias/una', ['fr']]]), isEmbargoed: () => false }
    )
    expect(urls.map(url => url.loc)).toEqual(['/guias/una'])
  })

  // The memory translates the TEXT of a Spanish-only page too; its /en or /fr URL is still a 404.
  // Measured 2026-11-09: the five budget pages of used cars in the sitemap of every language.
  it('never lists a translation of a route that exists only in Spanish', () => {
    const path = '/autos-usados-uruguay/hasta-6000-dolares'
    const urls = keepCanonicalLocales([spanish(path), { loc: `/en${path}` }], {
      pages: new Map([[path, ['en', 'pt', 'fr']]]),
      isEmbargoed: () => false,
    })
    expect(urls.map(url => url.loc)).toEqual([path])
    expect(
      (urls[0] as { alternatives?: Array<{ hreflang: string }> }).alternatives?.map(
        alternative => alternative.hreflang
      )
    ).toEqual(['es-ES', 'x-default'])
  })

  it('leaves a reserved page exactly as it was', () => {
    const urls = keepCanonicalLocales([spanish('/guias/una'), { loc: '/en/guias/una' }], {
      pages: new Map([['/guias/una', ['en', 'fr']]]),
      isEmbargoed: () => true,
    })
    expect(urls.map(url => url.loc)).toEqual(['/guias/una'])
  })
})

describe('auto-translate: wiring', () => {
  it('translates the HTML in app:rendered, before the payload and the head are written', () => {
    const plugin = readFileSync(join(APP, 'plugins/auto-translate.ts'), 'utf8')
    expect(plugin).toContain("nuxtApp.hooks.hook('app:rendered'")
    expect(plugin).toContain("head.hooks.hook('tags:resolve'")
    expect(plugin).toContain('new MutationObserver')
  })
})
