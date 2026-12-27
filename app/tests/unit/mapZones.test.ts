import { describe, expect, it } from 'vitest'
import { placeZones, type MapObstacle } from '../../utils/mapZones'

const at = (x: number, y: number, group: boolean, half = 24): MapObstacle => ({
  box: { left: x - half, top: y - half, right: x + half, bottom: y + half },
  group,
})
const all = ({ shown, groups }: ReturnType<typeof placeZones>) =>
  [...shown.keys(), ...[...shown.values(), ...groups.values()].flat()].sort((a, b) => a - b)

describe('the badges of a map of areas', () => {
  it('draws the areas that touch nothing', () => {
    const placed = placeZones(
      [
        { x: 0, y: 0 },
        { x: 200, y: 0 },
      ],
      [at(100, 0, true)],
      true
    )
    expect([...placed.shown.keys()]).toEqual([0, 1])
    expect(placed.groups.size).toBe(0)
  })
  it('adds an area to the group on top of it, or to the bigger area beside it', () => {
    const placed = placeZones(
      [
        { x: 0, y: 0 },
        { x: 300, y: 0 },
        { x: 320, y: 10 },
      ],
      [at(10, 0, true)],
      true
    )
    expect(placed.groups).toEqual(new Map([[0, [0]]]))
    expect(placed.shown).toEqual(new Map([[1, [2]]]))
  })
  it('never adds an area to the price of one advert: it joins what is near, or is drawn', () => {
    expect(placeZones([{ x: 0, y: 0 }], [at(0, 0, false), at(80, 0, true)], true).groups).toEqual(
      new Map([[1, [0]]])
    )
    const alone = placeZones([{ x: 0, y: 5 }], [at(0, 0, false)], true)
    expect([...alone.shown.keys()]).toEqual([0])
    // Below the price, with air: 24 of the pin, 6 of air and 22 of half a badge.
    expect(5 + alone.moved.get(0)!).toBe(24 + 6 + 22)
  })
  it('loses none when it merges, and leaves out the ones without room when it does not', () => {
    const zones = Array.from({ length: 60 }, (_, index) => ({
      x: (index * 37) % 240,
      y: (index * 53) % 200,
    }))
    const obstacles = [at(60, 60, true), at(180, 120, true), at(120, 30, false)]
    expect(all(placeZones(zones, obstacles, true))).toEqual(zones.map((_, index) => index))
    const apart = placeZones(zones, obstacles, false)
    expect(apart.groups.size).toBe(0)
    expect(all(apart)).toEqual([...apart.shown.keys()])
    expect(apart.shown.size).toBeLessThan(zones.length)
  })
})
