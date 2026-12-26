import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pointsByDistance } from '../../utils/bankosBrandDetail'

// Una marca con 105 locales (Farmashop) los listaba en el orden del catálogo, y la pregunta en
// su página es «¿cuál me queda más cerca?» (21/12/2026).
describe('pointsByDistance', () => {
  const here = { lat: -34.9075, lng: -56.158 }
  const points = [
    { locationId: 'far', lat: -34.85, lng: -56.2 },
    { locationId: 'near', lat: -34.908, lng: -56.158 },
    { locationId: 'mid', lat: -34.9, lng: -56.17 },
  ]

  it('orders nearest first and carries the distance in meters', () => {
    const out = pointsByDistance(points, here)
    expect(out.map(p => p.locationId)).toEqual(['near', 'mid', 'far'])
    expect(out[0]!.distanceM).toBeLessThan(100)
    expect(out[2]!.distanceM).toBeGreaterThan(5000)
  })

  it('breaks a tie by id, so the list never reorders by itself', () => {
    const twins = [
      { locationId: 'b', lat: -34.9, lng: -56.1 },
      { locationId: 'a', lat: -34.9, lng: -56.1 },
    ]
    expect(pointsByDistance(twins, here).map(p => p.locationId)).toEqual(['a', 'b'])
  })

  it('does not reorder the input', () => {
    pointsByDistance(points, here)
    expect(points[0]!.locationId).toBe('far')
  })
})

describe('BrandDetailLocations', () => {
  const read = (path: string) =>
    readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8')
  const src = read('components/bankos/BrandDetailLocations.vue')
  const useHere = read('composables/useHere.ts')

  it('offers the nearest location to a brand with more than one', () => {
    expect(src).toMatch(/v-if="points\.length > 1"/)
    expect(src).toMatch(/pointsByDistance\(/)
    expect(src).toMatch(/= useHere\(\)/)
    expect(useHere).toMatch(/getCurrentPosition/)
  })

  it('never puts the position in the URL or storage', () => {
    for (const code of [src, useHere])
      expect(code).not.toMatch(/localStorage|sessionStorage|router\.(push|replace)|navigateTo/)
  })
})
