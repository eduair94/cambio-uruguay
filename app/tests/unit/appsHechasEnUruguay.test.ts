// /apps-hechas-en-uruguay y sus fichas. Desde el 1/12/2026 los DATOS viven en la base del app
// (`hechasenuyapps`) y sus reglas editoriales (ningún usuario de Reddit, ningún perfil personal de
// GitHub, ninguna persona como "quien la publica", los escalones de «hecho en Uruguay») se aplican al
// escribir: classes/apps-uy/validate.ts y tests/appsuy/validate.test.ts en la raíz. Acá queda lo del
// app: los ayudantes puros (con fichas de prueba) y que las dos páginas lean la API con los `rel` y
// el SEO que se decidieron.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  HECHAS_EN_UY_CATEGORIES,
  HECHAS_EN_UY_GENRES,
  HECHAS_EN_UY_PLATFORM_ICONS,
  HECHAS_EN_UY_PLATFORM_LABELS,
  HECHAS_EN_UY_THREAD,
  type HechaEnUy,
  hechasEnUyFacts,
  hechasEnUyLinks,
  hechasEnUyPriceLine,
  hechasEnUyReviewsLine,
  hechasEnUyShortName,
  hechasEnUyStudio,
  hechasEnUyVerifiedAt,
} from '../../utils/appsHechasEnUruguay'

const APP = join(__dirname, '..', '..')
const INDEX_SRC = readFileSync(join(APP, 'pages', 'apps-hechas-en-uruguay', 'index.vue'), 'utf8')
const FICHA_SRC = readFileSync(join(APP, 'pages', 'apps-hechas-en-uruguay', '[slug].vue'), 'utf8')
const GAMES_SRC = readFileSync(join(APP, 'pages', 'juegos-hechos-en-uruguay.vue'), 'utf8')
const component = (name: string) =>
  readFileSync(join(APP, 'components', 'appsHechas', `${name}.vue`), 'utf8')
const CARD_SRC = component('AppsHechasCard')
const DIRECTORY_SRC = component('AppsHechasDirectory')
const SUBMIT_SRC = component('AppsHechasSubmit')
const FORM_SRC = component('AppsHechasForm')
const UTILES_SRC = readFileSync(join(APP, 'pages', 'apps-utiles-uruguay.vue'), 'utf8')
const MODULE_SRC = readFileSync(join(APP, 'utils', 'appsHechasEnUruguay.ts'), 'utf8')
const BACKEND_TYPES = readFileSync(join(APP, '..', 'classes', 'apps-uy', 'types.ts'), 'utf8')

function item(patch: Partial<HechaEnUy> = {}): HechaEnUy {
  return {
    id: 'subtitio',
    name: 'Subtitio',
    url: 'https://subtitio.com/',
    platforms: ['web'],
    category: 'herramientas',
    what: 'Traduce subtítulos con IA.',
    tagline: 'que traduce subtítulos con IA',
    uruguayBy: 'hilo',
    origin: 'Su web no dice de dónde es.',
    source: 'https://subtitio.com/',
    verifiedAt: '2026-11-20',
    ...patch,
  }
}

const FIXTURES: HechaEnUy[] = [
  item(),
  item({
    id: 'carpincho',
    name: 'Carpincho',
    url: 'https://superapp.uy/',
    platforms: ['web', 'android', 'ios'],
    android: { id: 'com.carpincho.app' },
    ios: { id: '6759762265' },
    category: 'dia-a-dia',
    tagline: 'con el dólar y la nafta del día',
    verifiedAt: '2026-11-25',
  }),
  item({
    id: 'clara-bienestar-digital',
    name: 'Clara: Bienestar Digital',
    url: undefined,
    platforms: ['android'],
    android: { id: 'com.martin.kidsscreentimer' },
    category: 'dia-a-dia',
    price: 'Gratis en Google Play.',
  }),
  item({ id: 'kiosko', name: 'Kiosko.uy', category: 'negocios', price: '$ 1.000 + IVA por mes.' }),
  item({
    id: 'firmauy',
    name: 'FirmaUY',
    category: 'codigo-abierto',
    platforms: ['biblioteca'],
    verifiedAt: '2026-12-01',
  }),
  item({ id: 'mapa-en-clave', name: 'El mapa en clave', category: 'juegos' }),
]

describe('ayudantes del módulo (sin datos propios)', () => {
  it('el módulo ya no lleva la lista: viene de la base', () => {
    expect(MODULE_SRC).not.toMatch(/export const HECHAS_EN_UY\b/)
    expect(MODULE_SRC).not.toMatch(
      /https:\/\/(?!www\.reddit\.com\/r\/CharruaDevs\/|store\.steampowered\.com\/app\/)[a-z0-9.-]+\.[a-z]{2,}\//i
    )
  })

  it('las categorías del app son las mismas que valida el backend', () => {
    for (const category of HECHAS_EN_UY_CATEGORIES)
      expect(BACKEND_TYPES).toContain(`"${category.id}"`)
    for (const genre of HECHAS_EN_UY_GENRES) expect(BACKEND_TYPES).toContain(`"${genre.id}"`)
    for (const p of Object.keys(HECHAS_EN_UY_PLATFORM_LABELS))
      expect(BACKEND_TYPES).toContain(`"${p}"`)
    for (const icon of Object.values(HECHAS_EN_UY_PLATFORM_ICONS))
      expect(icon).toMatch(/^mdi-[a-z0-9-]+$/)
  })

  it('los botones de tienda se arman con los ayudantes de apps útiles', () => {
    const { stores } = hechasEnUyLinks(FIXTURES[1]!)
    expect(stores.map(s => s.href)).toEqual([
      'https://play.google.com/store/apps/details?id=com.carpincho.app',
      'https://apps.apple.com/uy/app/id6759762265',
    ])
    for (const fixture of FIXTURES) {
      for (const link of [...hechasEnUyLinks(fixture).site, ...hechasEnUyLinks(fixture).stores]) {
        expect(link.icon).toMatch(/^mdi-[a-z0-9-]+$/)
        expect(link.ariaLabel).toContain(fixture.name)
      }
    }
  })

  it('un juego de Steam lleva el botón de su ficha, sin parámetros de seguimiento', () => {
    const { stores } = hechasEnUyLinks(item({ url: undefined, steam: { id: '246420' } }))
    expect(stores.map(store => store.href)).toEqual(['https://store.steampowered.com/app/246420/'])
  })

  it('la línea de datos dice de qué es y dónde se usa', () => {
    expect(hechasEnUyFacts(item({ platforms: ['web', 'android'] }))).toBe(
      'Herramientas y creatividad\u00A0· Web\u00A0· Android'
    )
    expect(
      hechasEnUyFacts(item({ category: 'juegos', genre: 'rol', platforms: ['windows'] }))
    ).toBe('Rol\u00A0· Windows')
  })

  it('el precio: el de lista en Steam, y nada cuando el proyecto no publica uno', () => {
    const steam = (listPriceUyu: number | null, state = 'disponible' as const) => ({
      steamInfo: { state, listPriceUyu },
    })
    expect(hechasEnUyPriceLine({ priceKind: 'pago', ...steam(1234) })).toBe('$ 1.234 en Steam')
    expect(
      hechasEnUyPriceLine({ priceKind: 'freemium', android: { id: 'a.b' }, ...steam(142) })
    ).toBe('Gratis en Android, $ 142 en Steam')
    expect(hechasEnUyPriceLine({ priceKind: 'freemium' })).toBe('Gratis, con parte paga')
    expect(hechasEnUyPriceLine({ priceKind: 'gratis', ...steam(null) })).toBe('Gratis')
    expect(hechasEnUyPriceLine({ priceKind: null })).toBe('')
    // Un juego que no salió no tiene precio aunque Steam lo adelante.
    expect(
      hechasEnUyPriceLine({
        priceKind: 'pago',
        steamInfo: { state: 'proximamente', listPriceUyu: 300 },
      })
    ).toBe('Todavía no salió')
  })

  it('las reseñas y el estudio, en palabras', () => {
    expect(hechasEnUyReviewsLine({ count: 17693, percentPositive: 97 })).toBe(
      '97 % positivas en Steam (17.693 reseñas)'
    )
    expect(hechasEnUyReviewsLine({ count: 1, percentPositive: 100 })).toContain('(1 reseña)')
    expect(hechasEnUyReviewsLine(null)).toBe('')
    expect(hechasEnUyStudio({ publisher: 'Pomelo Games, según su web' })).toBe('Pomelo Games')
    expect(hechasEnUyStudio({})).toBeNull()
    expect(hechasEnUyShortName(FIXTURES[2]!)).toBe('Clara')
  })

  it('la última revisión es la más reciente de las fichas', () => {
    expect(hechasEnUyVerifiedAt(FIXTURES)).toBe('2026-12-01')
    expect(hechasEnUyVerifiedAt([])).toBe('')
  })
})

describe('las dos listas leen la misma API', () => {
  it('ninguna lleva una lista escrita a mano ni baja la colección entera', () => {
    expect(INDEX_SRC).toContain("useAppsHechasDirectory('apps')")
    expect(GAMES_SRC).toContain("useAppsHechasDirectory('juegos')")
    for (const src of [INDEX_SRC, GAMES_SRC]) {
      expect(src).toContain('<AppsHechasDirectory :directory="directory"')
      expect(src).toContain('{{ summary.total }}')
    }
    expect(DIRECTORY_SRC).toContain('useInfiniteFeed<AppsHechasCard>')
  })

  it('cada tarjeta y el índice de la A a la Z llevan a la ficha', () => {
    expect(CARD_SRC).toContain('`${HECHAS_EN_UY_PATH}/${props.app.id}`')
    expect(CARD_SRC).toContain('Ver ficha')
    expect(DIRECTORY_SRC).toContain('v-for="app in payload.summary.index"')
    expect(INDEX_SRC).toContain('url: `${canonicalUrl}/${item.id}`')
  })

  it('sin base lo dice; esa respuesta y una vista filtrada no se indexan', () => {
    expect(DIRECTORY_SRC).toMatch(/v-if="payload\.unavailable"/)
    expect(INDEX_SRC).toMatch(
      /robots: \(\) => \(unavailable\.value \|\| isView\.value \? 'noindex, follow'/
    )
    expect(GAMES_SRC).toContain("robots: indexable.value ? ROBOTS_INDEXABLE : 'noindex, follow'")
  })

  it('los enlaces al proyecto llevan sólo noopener; los de tienda, los de apps útiles', () => {
    for (const src of [CARD_SRC, FICHA_SRC]) {
      const rels = [...src.matchAll(/\srel="([^"]+)"/g)].map(m => m[1])
      expect(rels.length).toBeGreaterThan(0)
      for (const rel of rels)
        expect(['noopener', 'noopener noreferrer nofollow'], rel).toContain(rel)
    }
    const storeBlock = CARD_SRC.slice(CARD_SRC.indexOf('links.stores"'))
    expect(storeBlock.slice(0, 400)).toMatch(/rel="noopener noreferrer nofollow"/)
    expect(INDEX_SRC).toMatch(/const threadLink = \{[^}]*rel: 'noopener' \}/)
  })

  it('las imágenes de Steam se piden sin decir de qué página vienen', () => {
    for (const src of [CARD_SRC, FICHA_SRC]) expect(src).toContain('referrerpolicy="no-referrer"')
  })

  it('los nombres de los proyectos no se traducen', () => {
    expect(CARD_SRC).toMatch(/class="ah-card__name" translate="no"/)
    expect(FICHA_SRC).toMatch(/<h1 class="cu-page-title af-title" translate="no">/)
  })

  it('enlaza a apps útiles, y apps útiles le devuelve el enlace', () => {
    expect(INDEX_SRC).toContain("localePath('/apps-utiles-uruguay')")
    expect(UTILES_SRC).toContain("localePath('/apps-hechas-en-uruguay')")
  })

  it('invita a mandar una app por el buzón que ya existe', () => {
    for (const src of [INDEX_SRC, GAMES_SRC]) expect(src).toContain('<AppsHechasSubmit')
    expect(SUBMIT_SRC).toMatch(/id="manda-tu-app"/)
    expect(SUBMIT_SRC).toContain('<AppsHechasForm')
    expect(SUBMIT_SRC).toContain('localePath(PUBLISH_APP_PATH)')
    expect(FORM_SRC).toMatch(/<FeedbackForm\s+embedded\s+lock-kind\s+initial-kind="suggestion"/)
  })

  it('la description dice para qué sirven y no lleva un conteo que quede viejo', () => {
    const description = INDEX_SRC.match(/const description =\s*'([^']+)'/)?.[1] ?? ''
    expect(description.length).toBeGreaterThan(100)
    expect(description.length).toBeLessThanOrEqual(155)
    expect(description).not.toMatch(
      /\d|\by (?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez) más\b/
    )
  })

  it('los atajos salen de las categorías que tienen apps', () => {
    expect(INDEX_SRC).toMatch(/const taskLinks = computed\(/)
    expect(INDEX_SRC).toContain('?tema=${id}#lista')
  })

  it('el JSON-LD del índice lista las fichas y no inventa nodos de software ni un FAQPage', () => {
    expect(INDEX_SRC).toContain("'@type': 'BreadcrumbList'")
    expect(INDEX_SRC).toContain("'@type': 'ItemList'")
    expect(INDEX_SRC).not.toMatch(
      /'@type': '(?:SoftwareApplication|WebApplication|MobileApplication|FAQPage)'|aggregateRating/
    )
  })

  it('la única referencia a Reddit es el hilo', () => {
    expect(HECHAS_EN_UY_THREAD.url.startsWith('https://www.reddit.com/r/CharruaDevs/')).toBe(true)
    expect(INDEX_SRC).not.toMatch(/reddit\.com/)
    expect(FICHA_SRC).not.toMatch(/reddit\.com/)
  })
})

describe('la ficha', () => {
  it('tiene exactamente un H1', () => {
    expect(FICHA_SRC.match(/<h1\b/g)).toHaveLength(1)
  })

  it('lee su API y da 404 a lo que no existe o está oculto, 503 sin base', () => {
    expect(FICHA_SRC).toContain('`/api/apps-hechas/${slug}`')
    expect(FICHA_SRC).toMatch(/statusCode: status/)
    expect(FICHA_SRC).toMatch(/=== 503 \? 503 : 404/)
  })

  it('redirige un slug con mayúsculas o barras a la URL única', () => {
    expect(FICHA_SRC).toMatch(/redirectCode: 301/)
    expect(FICHA_SRC).toMatch(/\.toLowerCase\(\)/)
  })

  it('dibuja los pasos con StepList, las preguntas con FaqSection y las fuentes con su fecha', () => {
    expect(FICHA_SRC).toMatch(/<StepList :steps="app\.howItWorks"/)
    expect(FICHA_SRC).toMatch(/<FaqSection/)
    expect(FICHA_SRC).toMatch(/v-for="source in app\.sources"/)
    expect(FICHA_SRC).toMatch(/source\.readAt/)
  })

  it('SEO: título y descripción de los ayudantes, canonical literal, JSON-LD y noindex si está caída', () => {
    expect(FICHA_SRC).toContain('fichaTitle(app.value)')
    expect(FICHA_SRC).toContain('fichaDescription(app.value)')
    expect(FICHA_SRC).toContain('const canonicalUrl = `${SITE}${BASE_PATH}/${slug}`')
    expect(FICHA_SRC).toContain('fichaAppNode(app.value!, canonicalUrl, SITE)')
    expect(FICHA_SRC).toContain("'@type': 'BreadcrumbList'")
    expect(FICHA_SRC).toMatch(/robots: \(\) => \(app\.value\?\.stale \? 'noindex, follow'/)
  })

  it('un precio sólo si el proyecto lo publica', () => {
    expect(FICHA_SRC).toContain("'El proyecto no publica un precio.'")
  })

  it('un juego cuelga de la lista de juegos', () => {
    expect(FICHA_SRC).toContain('path: JUEGOS_HECHOS_EN_UY_PATH')
    expect(FICHA_SRC).toContain(':to="localePath(hub.path)"')
    expect(FICHA_SRC).toContain('item: `${SITE}${hub.value.path}`')
  })
})
