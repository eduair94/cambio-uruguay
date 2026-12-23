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
  HECHAS_EN_UY_PLATFORM_ICONS,
  HECHAS_EN_UY_PLATFORM_LABELS,
  HECHAS_EN_UY_THREAD,
  type HechaEnUy,
  hechasEnUyByCategory,
  hechasEnUyFacts,
  hechasEnUyFaq,
  hechasEnUyLinks,
  hechasEnUyShortName,
  hechasEnUyVerifiedAt,
  hechasEnUyWithStore,
} from '../../utils/appsHechasEnUruguay'

const APP = join(__dirname, '..', '..')
const INDEX_SRC = readFileSync(join(APP, 'pages', 'apps-hechas-en-uruguay', 'index.vue'), 'utf8')
const FICHA_SRC = readFileSync(join(APP, 'pages', 'apps-hechas-en-uruguay', '[slug].vue'), 'utf8')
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

/** Con el tipo de precio que trae la API pública, que es lo que cuenta la pregunta «¿Son gratis?». */
const PRICED = FIXTURES.map((fixture, index) => ({
  ...fixture,
  priceKind: ([null, 'gratis', 'gratis', 'pago', 'codigo-abierto', 'freemium'] as const)[index],
}))

describe('ayudantes del módulo (sin datos propios)', () => {
  it('el módulo ya no lleva la lista: viene de la base', () => {
    expect(MODULE_SRC).not.toMatch(/export const HECHAS_EN_UY\b/)
    expect(MODULE_SRC).not.toMatch(
      /https:\/\/(?!www\.reddit\.com\/r\/CharruaDevs\/)[a-z0-9.-]+\.[a-z]{2,}\//i
    )
  })

  it('las categorías del app son las mismas que valida el backend', () => {
    for (const category of HECHAS_EN_UY_CATEGORIES)
      expect(BACKEND_TYPES).toContain(`"${category.id}"`)
    for (const p of Object.keys(HECHAS_EN_UY_PLATFORM_LABELS))
      expect(BACKEND_TYPES).toContain(`"${p}"`)
    for (const icon of Object.values(HECHAS_EN_UY_PLATFORM_ICONS))
      expect(icon).toMatch(/^mdi-[a-z0-9-]+$/)
  })

  it('agrupa por categoría en el orden de las categorías y omite las vacías', () => {
    const grouped = hechasEnUyByCategory(FIXTURES)
    const order = HECHAS_EN_UY_CATEGORIES.map(c => c.id)
    expect(grouped.map(g => g.category.id)).toEqual(
      order.filter(id => FIXTURES.some(f => f.category === id))
    )
    expect(grouped.flatMap(g => g.items)).toHaveLength(FIXTURES.length)
    expect(hechasEnUyByCategory([])).toEqual([])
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

  it('las preguntas frecuentes se arman con la lista, sin enlaces crudos y sin inventar «gratis»', () => {
    const faq = hechasEnUyFaq(PRICED)
    const queApps = faq.find(f => f.id === 'que-apps')!.answer
    const sonGratis = faq.find(f => f.id === 'son-gratis')!.answer
    for (const fixture of FIXTURES) {
      expect(queApps).toContain(`${hechasEnUyShortName(fixture)}, ${fixture.tagline}`)
    }
    expect(sonGratis).toContain(
      'De las 6 de la lista: 3 son gratis; 1 tiene una parte paga; 1 es paga; y 1 no publica un precio.'
    )
    for (const f of faq) {
      expect(f.answer).not.toMatch(/https?:\/\/|<[a-z]/i)
      expect(f.question.endsWith('?'), f.id).toBe(true)
    }
    expect(hechasEnUyShortName(FIXTURES[2]!)).toBe('Clara')
  })

  it('una categoría con muchas apps nombra tres y cuenta el resto', () => {
    const juegos = Array.from({ length: 7 }, (_, i) =>
      item({ id: `juego-${i}`, name: `Juego ${i}`, category: 'juegos', tagline: 'para jugar' })
    )
    const queApps = hechasEnUyFaq(juegos).find(f => f.id === 'que-apps')!.answer
    expect(queApps).toContain('Juego 2, para jugar; y 4 más.')
    expect(queApps).not.toContain('Juego 3')
  })

  it('la línea de la tarjeta dice el precio y dónde se usa, y calla un precio que no se publica', () => {
    const base = item({ platforms: ['web', 'android'] })
    expect(hechasEnUyFacts({ ...base, priceKind: 'freemium' })).toBe(
      'Gratis, con parte paga · Web · Android'
    )
    expect(hechasEnUyFacts({ ...base, priceKind: null })).toBe('Web · Android')
  })

  it('la última revisión es la más reciente de las fichas', () => {
    expect(hechasEnUyVerifiedAt(FIXTURES)).toBe('2026-12-01')
    expect(hechasEnUyVerifiedAt([])).toBe('')
    expect(hechasEnUyWithStore(FIXTURES)).toBe(2)
  })
})

describe('el índice lee la API', () => {
  it('pide /api/apps-hechas y no lleva una lista escrita a mano', () => {
    expect(INDEX_SRC).toContain("'/api/apps-hechas'")
    expect(INDEX_SRC).toMatch(/v-for="item in group\.items"/)
    expect(INDEX_SRC).toContain('{{ items.length }}')
  })

  it('cada tarjeta lleva a su ficha', () => {
    expect(INDEX_SRC).toContain('`${BASE_PATH}/${item.id}`')
    expect(INDEX_SRC).toMatch(/Cómo funciona/)
    expect(INDEX_SRC).toContain('url: `${canonicalUrl}/${item.id}`')
  })

  it('sin base lo dice y esa respuesta no se indexa', () => {
    expect(INDEX_SRC).toMatch(/v-if="unavailable"/)
    expect(INDEX_SRC).toMatch(/robots: \(\) => \(unavailable\.value \? 'noindex, follow'/)
  })

  it('los enlaces al proyecto llevan sólo noopener; los de tienda, los de apps útiles', () => {
    for (const src of [INDEX_SRC, FICHA_SRC]) {
      const rels = [...src.matchAll(/\srel="([^"]+)"/g)].map(m => m[1])
      expect(rels.length).toBeGreaterThan(0)
      for (const rel of rels)
        expect(['noopener', 'noopener noreferrer nofollow'], rel).toContain(rel)
    }
    const storeBlock = INDEX_SRC.slice(INDEX_SRC.indexOf('linksOf(item).stores"'))
    expect(storeBlock.slice(0, 400)).toMatch(/rel="noopener noreferrer nofollow"/)
    expect(INDEX_SRC).toMatch(/const threadLink = \{[^}]*rel: 'noopener' \}/)
  })

  it('los nombres de los proyectos no se traducen', () => {
    expect(INDEX_SRC).toMatch(/class="ah-card__name" translate="no"/)
    expect(FICHA_SRC).toMatch(/<h1 class="cu-page-title af-title" translate="no">/)
  })

  it('enlaza a apps útiles, y apps útiles le devuelve el enlace', () => {
    expect(INDEX_SRC).toContain("localePath('/apps-utiles-uruguay')")
    expect(UTILES_SRC).toContain("localePath('/apps-hechas-en-uruguay')")
  })

  it('invita a mandar una app por el buzón que ya existe', () => {
    expect(INDEX_SRC).toMatch(/id="manda-tu-app"/)
    expect(INDEX_SRC).toMatch(/<FeedbackForm embedded lock-kind initial-kind="suggestion"/)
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
    expect(INDEX_SRC).toContain('`${localePath(BASE_PATH)}#${category.id}`')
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
    expect(FICHA_SRC).toContain("app.price ?? 'El proyecto no publica un precio.'")
  })
})
