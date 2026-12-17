import { describe, it, expect } from 'vitest'
import { focusWindow, markPoints, nearestMarkedIndex } from '../../utils/chartMoveMarkers'

describe('markPoints', () => {
  it('highlights a date that matches a move, keeping others at default', () => {
    const dates = [
      '2026-06-01T00:00:00.000Z',
      '2026-06-02T00:00:00.000Z',
      '2026-06-03T00:00:00.000Z',
    ]
    const moves = [{ date: '2026-06-02', direction: 'up' as const }]
    const out = markPoints(dates, moves, 'rgb(75, 192, 192)')
    expect(out.pointRadius).toEqual([3, 6, 3])
    expect(out.pointBackgroundColor).toEqual(['rgb(75, 192, 192)', '#16c784', 'rgb(75, 192, 192)'])
  })

  it('colors a down move red', () => {
    const out = markPoints(
      ['2026-06-02T00:00:00.000Z'],
      [{ date: '2026-06-02', direction: 'down' }],
      'rgb(255, 99, 132)'
    )
    expect(out.pointBackgroundColor).toEqual(['#ea3943'])
  })

  it('a flat move highlights radius but keeps the default color', () => {
    const out = markPoints(
      ['2026-06-02T00:00:00.000Z'],
      [{ date: '2026-06-02', direction: 'flat' }],
      'rgb(75, 192, 192)'
    )
    expect(out.pointRadius).toEqual([6])
    expect(out.pointBackgroundColor).toEqual(['rgb(75, 192, 192)'])
  })

  it('matches by calendar day regardless of the chart date carrying a full ISO timestamp', () => {
    const out = markPoints(
      ['2026-06-02T03:00:00.000Z'],
      [{ date: '2026-06-02', direction: 'up' }],
      '#000'
    )
    expect(out.pointRadius).toEqual([6])
  })

  it('returns all defaults when there are no moves, or dates is empty', () => {
    expect(markPoints(['2026-06-01T00:00:00.000Z'], [], '#abc')).toEqual({
      pointRadius: [3],
      pointBackgroundColor: ['#abc'],
      pointBorderColor: ['#abc'],
      pointBorderWidth: [1],
    })
    expect(markPoints([], [{ date: '2026-06-01', direction: 'up' }], '#abc')).toEqual({
      pointRadius: [],
      pointBackgroundColor: [],
      pointBorderColor: [],
      pointBorderWidth: [],
    })
  })

  it('respects custom default/highlight radius', () => {
    const out = markPoints(
      ['2026-06-01T00:00:00.000Z'],
      [{ date: '2026-06-01', direction: 'up' }],
      '#abc',
      2,
      9
    )
    expect(out.pointRadius).toEqual([9])
  })
})

describe('markPoints, selected move', () => {
  it('draws the selected move larger and ringed, leaving the others as they were', () => {
    const dates = ['2026-06-01', '2026-06-02', '2026-06-03']
    const moves = [
      { date: '2026-06-01', direction: 'up' as const },
      { date: '2026-06-03', direction: 'down' as const },
    ]
    const out = markPoints(dates, moves, '#000', 0, 5, '2026-06-03T00:00:00.000Z', '#fff')
    expect(out.pointRadius).toEqual([5, 0, 8])
    expect(out.pointBorderColor).toEqual(['#16c784', '#000', '#fff'])
    expect(out.pointBorderWidth).toEqual([1, 1, 3])
  })
})

describe('nearestMarkedIndex', () => {
  const pixelOf = (index: number) => index * 10
  const bounds = { left: 0, right: 1000 }

  it('snaps a click near a marker to that marker', () => {
    expect(nearestMarkedIndex([10, 50], pixelOf, 118, bounds)).toBe(10)
  })

  it('picks the closer of two markers', () => {
    expect(nearestMarkedIndex([10, 12], pixelOf, 114, bounds)).toBe(12)
  })

  it('does not pick a marker farther than the snap distance', () => {
    expect(nearestMarkedIndex([10], pixelOf, 200, bounds)).toBeNull()
  })

  it('ignores markers zoomed out of the visible area', () => {
    expect(nearestMarkedIndex([10], pixelOf, 105, { left: 150, right: 900 })).toBeNull()
  })
})

describe('focusWindow', () => {
  it('centres the picked day in a window of the given span', () => {
    expect(focusWindow(500, 1000, 90)).toEqual({ min: 455, max: 545 })
  })

  it('clamps the window to the start and the end of the data', () => {
    expect(focusWindow(3, 1000, 90)).toEqual({ min: 0, max: 90 })
    expect(focusWindow(998, 1000, 90)).toEqual({ min: 909, max: 999 })
  })

  it('does not zoom a series that already fits', () => {
    expect(focusWindow(10, 60, 90)).toBeNull()
  })
})
