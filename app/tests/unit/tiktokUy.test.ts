import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  type TiktokClipDoc,
  TIKTOK_UY_MAX_AGE_DAYS,
  clipItem,
  clipText,
  tiktokUyList,
  tiktokUyNormalizeQuery,
  tiktokUyQueryParams,
} from '../../utils/tiktokUy'
import { TIKTOK_UY_SECTIONS } from '../../utils/tiktokUySections'

const ROOT = join(__dirname, '..', '..', '..')
const backend = (file: string) => readFileSync(join(ROOT, 'classes', 'tiktokuy', file), 'utf8')

const clip = (videoId: string, more: Partial<TiktokClipDoc> = {}) =>
  clipItem({
    videoId,
    handle: 'rocha',
    name: 'Rocha te espera',
    title: '',
    caption: 'Qué hacer en La Paloma #uruguay',
    about: 'Qué hacer en La Paloma en verano.',
    ok: true,
    section: 'lugares',
    thumbnail: '',
    publishedAt: '2026-12-20T00:00:00Z',
    views: 10,
    relatedPage: null,
    goneAt: null,
    ...more,
  })
const clips = [
  clip('1'),
  clip('2', { handle: 'plata', name: 'Plata', section: 'bolsillo', views: 900 }),
  clip('3', { publishedAt: '2026-12-30T00:00:00Z' }),
]
const search = (raw: Record<string, string>) => tiktokUyList(clips, tiktokUyNormalizeQuery(raw))
const ids = (raw: Record<string, string>) => search(raw).items.map(item => item.id)

describe('los TikTok de Uruguay', () => {
  it('las secciones y los días son los mismos que usa el job', () => {
    const keys = [...backend('sections.ts').matchAll(/^ {2}(\w+): "/gm)].map(([, key]) => key)
    expect(TIKTOK_UY_SECTIONS.map(({ key }) => key)).toEqual(keys)
    expect(backend('refresh.ts')).toContain(`CLIP_MAX_AGE_DAYS = ${TIKTOK_UY_MAX_AGE_DAYS};`)
  })

  it('el título es lo que el video explica, sin etiquetas ni menciones', () => {
    expect(clipText('Mirá esto @cuenta #uruguay #fyp')).toBe('Mirá esto')
    expect(clip('1')).toMatchObject({
      title: 'Qué hacer en La Paloma en verano',
      url: 'https://www.tiktok.com/@rocha/video/1',
    })
  })

  it('ordena, filtra por varias secciones y busca', () => {
    expect(ids({})).toEqual(['3', '1', '2'])
    expect(ids({ orden: 'vistos' })).toEqual(['2', '3', '1'])
    expect(ids({ seccion: 'bolsillo' })).toEqual(['2'])
    expect(ids({ seccion: 'bolsillo,lugares' })).toHaveLength(3)
    expect(ids({ cuenta: 'rocha' })).toEqual(['3', '1'])
    expect(ids({ q: 'paloma plata' })).toEqual(['2'])
  })

  it('ignora una sección inventada y no escribe en la URL lo que ya es lo normal', () => {
    const query = tiktokUyNormalizeQuery({ seccion: 'cualquiera', orden: 'nuevos', pagina: '1' })
    expect(tiktokUyQueryParams(query)).toEqual({})
  })

  it('dice que no pudo leer en vez de «no hay videos»', () => {
    expect(tiktokUyList(null, tiktokUyNormalizeQuery({}))).toMatchObject({
      unavailable: true,
      total: 0,
    })
    expect(search({}).unavailable).toBe(false)
  })
})
