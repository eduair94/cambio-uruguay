import { describe, expect, it, vi } from 'vitest'
import { compiledCatalog, type ContentCatalog } from '../../utils/contentCatalog'
import { guideHubs } from '../../utils/guideHubs'
import { contentHash } from '../../server/utils/contentHash'
import {
  CONTENT_REFRESH_MS,
  changedGuide,
  changedPage,
  createLiveContent,
  guideListChange,
} from '../../server/utils/liveContent'

// The catalogue the site serves: the compiled one, or the newer one the publisher left on disk. What
// matters is that no file, a bad file or an old file ever serves less than the build does.
const base = contentHash(compiledCatalog)
const first = compiledCatalog.guides[0]!
const newer: ContentCatalog = {
  ...compiledCatalog,
  guides: [{ ...first, title: 'Otro título' }, ...compiledCatalog.guides.slice(1)],
}

function disk() {
  const file = { text: null as string | null, stamp: 0 }
  const clock = { now: 0 }
  const warn = vi.fn()
  const read = vi.fn(() => file.text!)
  const content = createLiveContent({
    path: () => 'catalogo.json',
    now: () => clock.now,
    stamp: () => {
      if (file.text === null) throw Object.assign(new Error('no'), { code: 'ENOENT' })
      return String(file.stamp)
    },
    read,
    warn,
  })
  return {
    content,
    warn,
    read,
    put(text: string | null) {
      file.text = text
      file.stamp++
      clock.now += CONTENT_REFRESH_MS
    },
    wait: (ms: number) => (clock.now += ms),
  }
}
const published = (catalog: ContentCatalog, over = base) => JSON.stringify({ base: over, catalog })

describe('createLiveContent', () => {
  it('sin archivo sirve lo compilado', () => {
    const { content, warn } = disk()
    expect(content.catalog()).toBe(compiledCatalog)
    expect(content.version()).toEqual({ hash: base, compiled: base })
    expect(warn).not.toHaveBeenCalled()
  })

  it('sirve lo publicado sobre este build, y vuelve a lo compilado si se saca', () => {
    const { content, put } = disk()
    put(published(newer))
    expect(content.catalog().guides[0]!.title).toBe('Otro título')
    expect(content.version()).toEqual({ hash: contentHash(newer), compiled: base })
    put(null)
    expect(content.catalog()).toBe(compiledCatalog)
    expect(content.version().hash).toBe(base)
  })

  it('ignora lo que se publicó sobre otro build: éste ya lo trae, o trae algo más nuevo', () => {
    const { content, put } = disk()
    put(published(newer, 'a'.repeat(64)))
    expect(content.catalog()).toBe(compiledCatalog)
  })

  it.each([
    ['cortado', '{"base":"'],
    ['vacío', ''],
    ['null', 'null'],
    ['sin guías', published({ ...newer, guides: [] })],
    ['sin páginas', JSON.stringify({ base, catalog: { guides: newer.guides, themes: {} } })],
  ])('un archivo %s deja lo que se estaba sirviendo, con un solo aviso', (_name, text) => {
    const { content, put, wait, warn } = disk()
    put(published(newer))
    expect(content.catalog().guides[0]!.title).toBe('Otro título')
    put(text)
    expect(content.catalog().guides[0]!.title).toBe('Otro título')
    wait(CONTENT_REFRESH_MS)
    expect(content.catalog().guides[0]!.title).toBe('Otro título')
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('no lee el disco en cada visita, y mientras nada cambia devuelve el mismo objeto', () => {
    const { content, put, wait, read } = disk()
    put(published(newer))
    const served = content.catalog()
    for (let visit = 0; visit < 50; visit++) expect(content.catalog()).toBe(served)
    wait(CONTENT_REFRESH_MS)
    expect(content.catalog()).toBe(served)
    expect(read).toHaveBeenCalledTimes(1)
  })
})

describe('lo que contesta la API', () => {
  const page = compiledCatalog.pages[0]!

  it('null cuando es lo del build, el texto cuando cambió, undefined cuando no existe', () => {
    expect(changedGuide(first.slug, compiledCatalog)).toBeNull()
    expect(changedGuide(first.slug, newer)).toMatchObject({ guide: { title: 'Otro título' } })
    expect(changedGuide(compiledCatalog.guides[1]!.slug, newer)).toBeNull()
    expect(changedGuide('no-existe', newer)).toBeUndefined()

    const edited = { ...compiledCatalog, pages: [{ ...page, lead: 'Otro comienzo.' }] }
    expect(changedPage(page.path, compiledCatalog)).toBeNull()
    expect(changedPage(page.path, edited)).toMatchObject({ lead: 'Otro comienzo.' })
    expect(changedPage('/no-existe', edited)).toBeUndefined()
  })

  it('una guía nueva sale entera, con su tema', () => {
    const added = {
      ...compiledCatalog,
      guides: [...compiledCatalog.guides, { ...first, slug: 'nueva' }],
      themes: { ...compiledCatalog.themes, nueva: 'autos' },
    }
    expect(changedGuide('nueva', added)).toMatchObject({ guide: { slug: 'nueva' }, theme: 'autos' })
  })

  it('una guía que sólo cambió de tema también cuenta', () => {
    const moved = {
      ...compiledCatalog,
      themes: { ...compiledCatalog.themes, [first.slug]: 'otro' },
    }
    expect(changedGuide(first.slug, moved)).toMatchObject({ theme: 'otro' })
  })

  // El mapa del sitio, los temas y el buscador listan guías: una retirada no puede seguir enlazada.
  it('la lista de guías es null mientras diga lo mismo, y cambia con una guía, un título o un tema', () => {
    const list = (catalog: ContentCatalog) => guideListChange(catalog, compiledCatalog)
    expect(list(compiledCatalog)).toBeNull()
    const body = { ...first, updatedAt: '2030-01-01' }
    expect(
      list({ ...compiledCatalog, guides: [body, ...compiledCatalog.guides.slice(1)] })
    ).toBeNull()

    expect(list(newer)!.guides[0]).toEqual({
      slug: first.slug,
      title: 'Otro título',
      description: first.description,
      tag: first.tag,
    })
    const withdrawn = list({ ...compiledCatalog, guides: compiledCatalog.guides.slice(1) })
    expect(withdrawn!.guides.map(guide => guide.slug)).not.toContain(first.slug)
    expect(
      list({ ...compiledCatalog, themes: { ...compiledCatalog.themes, [first.slug]: 'otro' } })
    ).not.toBeNull()
  })

  it('los temas publicados listan sus guías en el mismo orden que los compilados', () => {
    const { themes } = compiledCatalog
    for (const hub of guideHubs)
      expect(Object.keys(themes).filter(slug => themes[slug] === hub.slug)).toEqual(hub.guideSlugs)
  })
})
