// Where the badges of a map's areas go (components/map/LocationsMap.vue). PURE.

export interface MapBox {
  left: number
  top: number
  right: number
  bottom: number
}
/** What is already drawn: a pin, or a group of pins, which can take the count of an area under it. */
export interface MapObstacle {
  box: MapBox
  group: boolean
}
export interface PlacedZones {
  /** Index of each area drawn, with the indices of the areas it also counts. */
  shown: Map<number, number[]>
  /** Index of an obstacle, with the indices of the areas its group also counts. */
  groups: Map<number, number[]>
  /** Index of an area drawn above or below the lone pin on its place, with how many px it moved. */
  moved: Map<number, number>
}

/** Half the badge (44 px) and the air kept around it, in px. */
const HALF = 22
const AIR = 6
const REACH = HALF + AIR
/** How far an area under a lone pin looks for a badge or a group to join. */
const JOIN = 90

const gap = (x: number, y: number, box: MapBox) =>
  Math.hypot((box.left + box.right) / 2 - x, (box.top + box.bottom) / 2 - y)

/**
 * An area is drawn where it touches nothing; `zones` come biggest first, so the big ones choose. With
 * `merge`, one that does not fit is added to the badge or the group it touches: no advert disappears
 * from the map, and zooming in takes them apart. Without it, it is left out until there is room.
 */
export function placeZones(
  zones: ReadonlyArray<{ x: number; y: number }>,
  obstacles: readonly MapObstacle[],
  merge: boolean
): PlacedZones {
  const placed: PlacedZones = { shown: new Map(), groups: new Map(), moved: new Map() }
  const taken = obstacles.map(({ box, group }, index) => ({
    box,
    joined: group ? { map: placed.groups, index } : null,
  }))
  const touchedAt = (x: number, y: number) =>
    taken.filter(
      ({ box }) =>
        x + REACH > box.left &&
        x - REACH < box.right &&
        y + REACH > box.top &&
        y - REACH < box.bottom
    )
  for (const [index, { x, y }] of zones.entries()) {
    const touching = touchedAt(x, y)
    let moved = 0
    if (touching.length && !merge) continue
    if (touching.length) {
      const near = (list: typeof taken) =>
        list
          .filter(({ joined }) => joined)
          .map(({ box, joined }) => ({ joined: joined!, away: gap(x, y, box) }))
          .sort((a, b) => a.away - b.away)[0]
      const beside = near(touching) ?? near(taken.filter(({ box }) => gap(x, y, box) <= JOIN))
      if (beside) {
        const { map, index: into } = beside.joined
        map.set(into, [...(map.get(into) ?? []), index])
        continue
      }
      // Only the price of one advert is there: the badge goes right above or below it.
      moved =
        touching
          .flatMap(({ box }) => [box.bottom + REACH - y, box.top - REACH - y])
          .sort((a, b) => Math.abs(a) - Math.abs(b))
          .find(step => !touchedAt(x, y + step).length) ?? 0
      if (moved) placed.moved.set(index, moved)
    }
    placed.shown.set(index, [])
    taken.push({
      box: { left: x - HALF, top: y + moved - HALF, right: x + HALF, bottom: y + moved + HALF },
      joined: { map: placed.shown, index },
    })
  }
  return placed
}
