import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getGuide } from '../../utils/guides'
import {
  ABOUT_PAGE,
  OWN_CHANNEL,
  OWN_VIDEOS,
  currentOwnVideos,
  isCurrent,
  ownVideoFor,
  ownVideoLength,
  ownVideoThumbnail,
  ownVideoUrl,
} from '../../utils/ownVideos'

const HERE = dirname(fileURLToPath(import.meta.url))
const APP = resolve(HERE, '../..')
const GUIDE_PAGE = resolve(APP, 'pages/guias/[slug].vue')

function read(file: string): string {
  return readFileSync(file, 'utf8')
}

function pageFile(route: string): string | undefined {
  const asFile = resolve(APP, 'pages', `${route.slice(1)}.vue`)
  const asIndex = resolve(APP, 'pages', route.slice(1), 'index.vue')
  if (existsSync(asFile)) return asFile
  if (existsSync(asIndex)) return asIndex
  return undefined
}

// Los videos que se reemplazaron: los del 18/12/2026 (voz nueva) quedaron privados en YouTube y los dos
// últimos, corregidos antes de salir, se borraron. En los dos casos el reproductor es un cuadro roto.
const REPLACED = ['i-m2yQM1vnU', 'S6ygw_dTjVM', 'krHa8O8Ldvc', 'TNYmxjLtXzE', 'TyLLvgcHMJk']

describe('the registry of the channel’s own videos', () => {
  it('lists real YouTube ids, once each, with a date, a length and a page', () => {
    const ids = OWN_VIDEOS.map(v => v.videoId)
    expect(new Set(ids).size).toBe(ids.length)
    for (const v of OWN_VIDEOS) {
      expect(v.videoId).toMatch(/^[\w-]{11}$/)
      expect(REPLACED, `${v.videoId} quedó privado`).not.toContain(v.videoId)
      expect(v.publishedAt, v.videoId).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(v.title.trim(), v.videoId).not.toBe('')
      // Un Short: más de 60 segundos no se publica (regla de la tarea que los hace).
      expect(v.seconds, v.videoId).toBeGreaterThan(5)
      expect(v.seconds, v.videoId).toBeLessThanOrEqual(60)
      expect(v.page, v.videoId).toMatch(/^\/[a-z0-9/-]+$/)
      expect(v.readLabel.trim(), v.videoId).not.toBe('')
    }
  })

  it('keeps the hook to a line and the summary to a sentence', () => {
    // Van al lado de una portada de 88 px en un teléfono: un gancho largo deja de ser un gancho.
    for (const v of OWN_VIDEOS) {
      expect(v.hook.length, `${v.videoId}: gancho`).toBeGreaterThan(15)
      expect(v.hook.length, `${v.videoId}: gancho`).toBeLessThanOrEqual(60)
      expect(v.summary.length, `${v.videoId}: resumen`).toBeGreaterThan(40)
      expect(v.summary.length, `${v.videoId}: resumen`).toBeLessThanOrEqual(140)
    }
  })

  it('dates `until` as a day on or after the publication', () => {
    for (const v of OWN_VIDEOS) {
      if (!v.until) continue
      expect(v.until, v.videoId).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(v.until >= v.publishedAt, `${v.videoId}: vence antes de publicarse`).toBe(true)
    }
  })

  it('shows a scheduled video only from a day after its publication', () => {
    // El día de la publicación el video es privado hasta su hora: un cuadro roto en la página.
    for (const v of OWN_VIDEOS) {
      if (!v.from) continue
      expect(v.from, v.videoId).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(v.from > v.publishedAt, `${v.videoId}: se muestra antes de ser público`).toBe(true)
      if (v.until) expect(v.from <= v.until, `${v.videoId}: nunca se muestra`).toBe(true)
    }
  })

  it('shows one video per page: a newer one replaces its row', () => {
    const pages = OWN_VIDEOS.map(v => v.page)
    expect(new Set(pages).size).toBe(pages.length)
  })

  it('targets only pages that exist and that draw the hook', () => {
    // Tripwire doble, como en creatorVideos: una ruta renombrada o una página sin el componente
    // dejan el video sin mostrarse y nada se pone rojo.
    const guidePage = read(GUIDE_PAGE)
    expect(guidePage).toMatch(/<OwnVideoHook[^>]*:page="`\/guias\/\$\{slug\}`"/)

    for (const v of OWN_VIDEOS) {
      const guide = v.page.match(/^\/guias\/([a-z0-9-]+)$/)
      if (guide) {
        expect(getGuide(guide[1]!), `${v.videoId}: la guía ${guide[1]} no existe`).toBeDefined()
        continue
      }
      const file = pageFile(v.page)
      expect(file, `${v.videoId}: la página ${v.page} no existe`).toBeDefined()
      expect(read(file!), `${v.page} no dibuja su video (OwnVideoHook u OwnVideoLink)`).toMatch(
        new RegExp(`<OwnVideo(?:Hook|Link)[^>]*page="${v.page.replace(/\//g, '\\/')}"`)
      )
    }
  })

  it('is listed on the videos page, with the way back to each page', () => {
    const source = read(resolve(APP, 'pages/videos-de-economia-uruguay/index.vue'))
    expect(source).toMatch(/currentOwnVideos\(/)
    expect(source).toMatch(/<OwnVideoHook[\s\S]*?read-more/)
  })
})

describe('which video shows when', () => {
  const video = { until: '2027-01-31' }

  it('shows a video through its last day and hides it the day after', () => {
    expect(isCurrent(video, '2026-12-18')).toBe(true)
    expect(isCurrent(video, '2027-01-31')).toBe(true)
    expect(isCurrent(video, '2027-02-01')).toBe(false)
  })

  it('waits for the first day of a scheduled video', () => {
    const scheduled = { from: '2026-12-27', until: '2027-01-31' }
    expect(isCurrent(scheduled, '2026-12-26')).toBe(false)
    expect(isCurrent(scheduled, '2026-12-27')).toBe(true)
    expect(isCurrent(scheduled, '2027-02-01')).toBe(false)
    expect(isCurrent(scheduled, '')).toBe(true)
  })

  it('never hides a video without `until`, nor on an unreadable day', () => {
    expect(isCurrent({}, '2031-01-01')).toBe(true)
    expect(isCurrent(video, '')).toBe(true)
    expect(isCurrent(video, 'mañana')).toBe(true)
  })

  it('finds the video of a page and nothing for a page without one', () => {
    const first = OWN_VIDEOS[0]!
    expect(ownVideoFor(first.page, first.publishedAt)?.videoId).toBe(first.videoId)
    expect(ownVideoFor('/guias/no-existe', first.publishedAt)).toBeUndefined()
    expect(ownVideoFor(`/en${first.page}`, first.publishedAt)).toBeUndefined()
  })

  it('stops showing a page’s video once it expired', () => {
    const dated = OWN_VIDEOS.find(v => v.until)
    expect(dated, 'el registro no tiene ningún video con vencimiento').toBeDefined()
    expect(ownVideoFor(dated!.page, dated!.until!)?.videoId).toBe(dated!.videoId)
    expect(ownVideoFor(dated!.page, '2099-01-01')).toBeUndefined()
  })

  it('lists the current ones newest first, with the site’s own presentation last', () => {
    const day = OWN_VIDEOS.map(v => v.publishedAt).sort()[0]!
    const listed = currentOwnVideos(day)
    expect(listed).toHaveLength(OWN_VIDEOS.filter(v => !v.from || v.from <= day).length)
    expect(listed.at(-1)?.page).toBe(ABOUT_PAGE)
    const dates = listed.filter(v => v.page !== ABOUT_PAGE).map(v => v.publishedAt)
    expect(dates).toEqual([...dates].sort().reverse())

    const later = currentOwnVideos('2099-01-01')
    expect(later.every(v => !v.until)).toBe(true)
  })
})

describe('links, covers and lengths', () => {
  it('builds the YouTube URLs from the id', () => {
    const v = { videoId: 'abcdefghijk' }
    expect(ownVideoUrl(v)).toBe('https://www.youtube.com/shorts/abcdefghijk')
    expect(ownVideoThumbnail(v)).toBe('https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg')
    expect(OWN_CHANNEL.url).toMatch(/^https:\/\/www\.youtube\.com\/@/)
  })

  it('says the length the way a reader reads it', () => {
    expect(ownVideoLength(30)).toBe('30 s')
    expect(ownVideoLength(30.6)).toBe('31 s')
    expect(ownVideoLength(60)).toBe('1 min')
    expect(ownVideoLength(65)).toBe('1 min 5 s')
    expect(ownVideoLength(0)).toBe('1 s')
  })
})

describe('the hook component', () => {
  const source = read(resolve(APP, 'components/OwnVideoHook.vue'))

  it('plays through the shared facade, in its vertical box', () => {
    // Nada de YouTube hasta el play: un <iframe> propio acá cargaría ~1 MB en cada guía.
    expect(source).toMatch(/<VideosEmbed\s[^>]*\bvertical\b/)
    expect(source).not.toMatch(/<iframe/)
  })

  it('links the channel without `noreferrer`, so YouTube sees where the visit came from', () => {
    expect(source).toMatch(/rel="noopener"/)
    expect(source).not.toMatch(/noreferrer/)
  })
})

describe('the video of a tool page', () => {
  // Dueño, 2026-12-23: en /autos-usados-uruguay la tarjeta del video dejaba el buscador fuera de la
  // primera pantalla del teléfono. Donde se viene a hacer algo, el video es un enlace y un popup.
  const TOOL_PAGES = [
    '/autos-usados-uruguay',
    '/calculadora-de-patente-uruguay',
    '/fecha-de-cobro-bps-uruguay',
    '/denunciar-ruidos-molestos-uruguay',
  ]

  it.each(TOOL_PAGES)('%s opens it in a popup, never as a card over the tool', page => {
    const source = read(pageFile(page)!)
    expect(source).toMatch(new RegExp(`<OwnVideoLink[^>]*page="${page}"`))
    expect(source).not.toMatch(/<OwnVideoHook/)
  })

  it('plays through the shared facade, inside a popup that Back closes', () => {
    const source = read(resolve(APP, 'components/OwnVideoLink.vue'))
    expect(source).toMatch(/<VDialog[\s\S]*<VideosEmbed\s[^>]*\bvertical\b/)
    expect(source).toMatch(/useOverlayHistory\(open\)/)
    expect(source).not.toMatch(/<iframe/)
    expect(source).not.toMatch(/noreferrer/)
  })
})
