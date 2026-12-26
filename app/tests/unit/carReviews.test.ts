import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { REVIEW_THEME_KEYS } from '../../../classes/carreviews/themes'
import { clientNetwork } from '../../server/utils/clientNetwork'
import {
  CAR_REVIEW_THEMES,
  carReviewBand,
  carReviewCountriesText,
  carReviewRow,
  carReviewScoreText,
  carReviewScoresIn,
  carReviewVoteOf,
  publicCarReviewReport,
} from '../../utils/carReviews'
import {
  carsFilterChips,
  carsMatch,
  carsQueryParams,
  carsSort,
  carsSortField,
  normalizeCarsQuery,
} from '../../utils/cars'

const APP = join(dirname(fileURLToPath(import.meta.url)), '../..')

describe('el puntaje de dueños', () => {
  it('los temas son los del clasificador', () => {
    expect([...CAR_REVIEW_THEMES].sort()).toEqual([...REVIEW_THEME_KEYS].sort())
  })

  it('cada puntaje cae en un solo tramo, y los tres los cubren todos', () => {
    expect([3.4, 3.5, 3.9, 4, 5].map(carReviewBand)).toEqual([
      'bajo',
      'medio',
      'medio',
      'alto',
      'alto',
    ])
    const all = carReviewScoresIn(['alto', 'medio', 'bajo'])
    expect(all).toHaveLength(41)
    // El job redondea con Math.round(x * 10) / 10: el `$in` tiene que traer ese mismo número.
    for (let tenths = 10; tenths <= 50; tenths += 1)
      expect(all).toContain(Math.round((tenths / 10) * 10) / 10)
    expect(carReviewScoresIn(['medio'])).toEqual([3.5, 3.6, 3.7, 3.8, 3.9])
  })

  it('siempre con un decimal', () => {
    expect([4, 3.75].map(carReviewScoreText)).toEqual(['4,0', '3,8'])
  })

  it('una fila sin puntaje, o con uno imposible, no lleva nada', () => {
    expect(carReviewRow({ score: 3.8, people: 41, extra: 'x' })).toEqual({ score: 3.8, people: 41 })
    for (const bad of [null, {}, { score: null, people: 3 }, { score: 9, people: 9 }, { score: 4 }])
      expect(carReviewRow(bad)).toBeNull()
  })

  it('publica el documento campo por campo y sólo enlaces a hilos de Reddit', () => {
    const report = publicCarReviewReport({
      _id: 'x',
      person: 'PRIVATE',
      marketSlug: 'peugeot-208',
      brand: 'Peugeot',
      model: '208',
      score: 3.8,
      people: 41,
      histogram: [1, 4, 6, 18, 12],
      likes: [
        { theme: 'consumo', people: 12 },
        { theme: 'inventado', people: 4 },
      ],
      dislikes: 'x',
      countries: { ar: 24, uy: 12, xx: 3 },
      site: 0,
      threads: [
        {
          title: ' ¿Qué tal el 208? ',
          sub: 'AutosUy',
          url: 'https://www.reddit.com/r/AutosUy/comments/abc/x/',
          people: 6,
        },
        { title: 'Otro', sub: 'x', url: 'javascript:alert(1)', people: 2 },
      ],
      updatedAt: '2026-12-26T00:00:00.000Z',
    })!
    expect(JSON.stringify(report)).not.toMatch(/PRIVATE|javascript|inventado|_id/)
    expect(report.likes).toEqual([{ theme: 'consumo', people: 12 }])
    expect(report.dislikes).toEqual([])
    expect(report.threads.map(thread => thread.title)).toEqual(['¿Qué tal el 208?'])
    expect(carReviewCountriesText(report.countries)).toBe('Argentina (24) y Uruguay (12)')
    expect(publicCarReviewReport(null)).toBeNull()
  })
})

describe('el filtro y el orden', () => {
  const now = new Date('2026-12-26T00:00:00.000Z')

  it('admite varios tramos y los vuelve a la URL', () => {
    const query = normalizeCarsQuery({ puntaje: 'alto,medio,x' })
    expect(query.puntaje).toEqual(['alto', 'medio'])
    expect(carsQueryParams(query)).toEqual({ puntaje: 'alto,medio' })
    expect(carsFilterChips(query).map(chip => chip.label)).toEqual([
      'Puntaje de dueños: 4 o más o de 3,5 a 3,9',
    ])
  })

  it('un modelo sin puntaje no cumple el filtro', () => {
    const scores = (
      carsMatch(normalizeCarsQuery({ puntaje: 'alto' }), now, 4)['review.score'] as {
        $in: number[]
      }
    ).$in
    expect([Math.min(...scores), Math.max(...scores)]).toEqual([4, 5])
    expect(carsMatch(normalizeCarsQuery({}), now, 4)).not.toHaveProperty(['review.score'])
  })

  it('ordena del mejor puntaje al peor; a igual puntaje, el de más opiniones', () => {
    const query = normalizeCarsQuery({ sort: 'rating' })
    expect(carsSort(query)).toEqual({
      'review.score': -1,
      'review.people': -1,
      priceUsd: 1,
      key: 1,
    })
    expect(carsSortField(query)).toBe('review.score')
  })
})

describe('el voto', () => {
  it('acepta de 1 a 5 y temas de la lista; un tema no es elogio y queja a la vez', () => {
    expect(
      carReviewVoteOf({
        rating: 4,
        likes: ['consumo', 'x'],
        dislikes: ['consumo', 'caja'],
        text: 'no se guarda',
      })
    ).toEqual({ rating: 4, likes: ['consumo'], dislikes: ['caja'] })
    for (const rating of [0, 6, 3.5, '', null, { $gt: 0 }])
      expect(carReviewVoteOf({ rating })).toBeNull()
  })

  it('una conexión es la IPv4 entera o el /64 de una IPv6', () => {
    expect(clientNetwork('190.64.1.2')).toBe('190.64.1.2')
    expect(clientNetwork('::ffff:190.64.1.2')).toBe('190.64.1.2')
    expect(clientNetwork('2800:A4:12:0034::1')).toBe('2800:a4:12:34')
    expect(clientNetwork('2800:a4:12:34:9:8:7:6')).toBe('2800:a4:12:34')
    expect(clientNetwork('2800:a4::1')).toBe('2800:a4:0:0')
  })

  it('la ruta comprueba la prueba de trabajo antes de escribir y no guarda la IP', () => {
    const route = readFileSync(join(APP, 'server/api/cars/opiniones/[slug].post.ts'), 'utf8')
    const write = route.indexOf('CarReviewVoteModel.updateOne')
    for (const guard of ['carContactRateOk(perMinute', 'verifySolution(', 'await spendPow('])
      expect(route.indexOf(guard)).toBeGreaterThan(-1)
    expect(route.indexOf('await spendPow(')).toBeLessThan(write)
    expect(route.slice(write)).not.toContain('network')
  })
})
