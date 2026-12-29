import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { carModelTitle } from '../../utils/carModelPage'
import { formatCarUsd } from '../../utils/cars'
import type { PublicCarModelOffer } from '../../utils/carsPublic'
import { titleFits } from '../../utils/liveRateSeo'

/**
 * Las fichas de producto con la cifra de su descripción también en el título: autos por modelo
 * (cuántos avisos y desde cuánto), celulares (nuevo desde) y súper (mediana). Cada página arma
 * candidatos con `pickTitle` y vuelve al título sin cifra si ninguno entra; acá se fija que los
 * nombres reales más largos de cada familia entren con al menos un candidato.
 */
const page = (...parts: string[]) =>
  readFileSync(join(__dirname, '..', '..', 'pages', ...parts), 'utf8')

describe('precio en el título de las fichas', () => {
  it('autos: el modelo, cuántos hay y desde cuánto', () => {
    const offer = (fromUsd: number) => ({ fromUsd }) as PublicCarModelOffer
    const title = (name: string, total: number, from: number) =>
      carModelTitle(name, total, offer(from))
    expect(title('Ford Focus', 24, 5_490)).toBe(
      `Ford Focus usados: 24 desde ${formatCarUsd(5_490)}`
    )
    // Un nombre más largo pierde la cantidad antes que el precio, y uno muy largo pierde los dos.
    const long = title('Volkswagen T-Cross', 214, 18_900)
    expect(long).toBe(`Volkswagen T-Cross usados desde ${formatCarUsd(18_900)}`)
    expect(titleFits(long)).toBe(true)
    expect(title('Mercedes-Benz Clase GLC Coupé', 1_214, 125_000)).toBe(
      'Mercedes-Benz Clase GLC Coupé usados'
    )
    // Sin una oferta comprobada no se inventa un «desde».
    expect(carModelTitle('Ford Focus', 24, null)).toBe('Ford Focus usados en venta')
    const source = page('autos-usados-uruguay', 'precios', '[slug].vue')
    expect(source).toContain('title: carModelTitle(name.value, total.value, today)')
  })

  it('celulares: el nombre sin la marca entra cuando con la marca no', () => {
    expect(titleFits('Apple iPhone 17 Pro Max 256 GB: desde $57.954')).toBe(false)
    expect(titleFits('iPhone 17 Pro Max 256 GB: desde $157.954')).toBe(true)
    expect(titleFits('Samsung Galaxy A16 128 GB: desde $7.829')).toBe(true)
    const source = page('celulares-uruguay', '[modelo].vue')
    // Sin precio nuevo: lo que se suele pedir por uno usado, o el título sin cifra.
    expect(titleFits('iPhone 13 Mini 128 GB usado: unos $16.500')).toBe(true)
    expect(source).toContain('usado: unos ${phoneMoney(used.typicalUyu)}`')
    expect(source).toMatch(/title\.value\s+\)\s+: title\.value/)
    expect(source).toContain('title: () => `${seoTitle.value} | Cambio Uruguay`')
  })

  it('súper: la mediana, nunca el mínimo (que incluye filas sospechosas y viejas)', () => {
    expect(titleFits('Gaseosa Coca Cola: $155 de mediana')).toBe(true)
    expect(titleFits('Carne picada vacuna Hasta 20 % de grasa: $379 de mediana')).toBe(false)
    const source = page('precio', '[slug].vue')
    const block = source.slice(source.indexOf('const seoTitle'), source.indexOf('useSeoMeta({'))
    expect(block).toContain('stats.value?.p50')
    expect(block).not.toMatch(/\.min\b/)
    expect(source).toContain('title: () => `${seoTitle.value} | Cambio Uruguay`')
  })
})
