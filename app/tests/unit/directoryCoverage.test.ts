import { describe, expect, it } from 'vitest'
import { coverageShare } from '../../utils/directoryCoverage'
import {
  SOURCE_READ_COPY_ES,
  coverageRowsFromReads,
  type SourceRead,
} from '../../utils/directoryCoverageRows'

describe('coverageShare', () => {
  it('fills the bar of the largest source and scales the rest to it', () => {
    expect(coverageShare(400, 400)).toBe(100)
    expect(coverageShare(100, 400)).toBe(25)
    expect(coverageShare(1, 3)).toBe(33)
    expect(coverageShare(2, 3)).toBe(67)
  })

  it('never draws an empty bar for a source that has adverts', () => {
    expect(coverageShare(1, 20_000)).toBe(2)
    expect(coverageShare(399, 20_000)).toBe(2)
    expect(coverageShare(500, 20_000)).toBe(3)
  })

  it('draws nothing for a source without adverts', () => {
    expect(coverageShare(0, 400)).toBe(0)
    expect(coverageShare(-5, 400)).toBe(0)
    expect(coverageShare(Number.NaN, 400)).toBe(0)
  })

  it('draws nothing when there is no largest source to compare with', () => {
    expect(coverageShare(10, 0)).toBe(0)
    expect(coverageShare(10, -1)).toBe(0)
    expect(coverageShare(10, Number.NaN)).toBe(0)
  })

  it('never goes past the full width', () => {
    expect(coverageShare(900, 400)).toBe(100)
  })
})

describe('coverageRowsFromReads', () => {
  const format = {
    number: (value: number) => `n${value}`,
    date: (iso: string) => `d${iso.slice(0, 10)}`,
  }
  const read = (over: Partial<SourceRead> & Pick<SourceRead, 'id'>): SourceRead => ({
    name: over.id.toUpperCase(),
    listings: 0,
    ok: true,
    ...over,
  })

  it('writes one row per source with adverts, largest first', () => {
    const rows = coverageRowsFromReads(
      [
        read({ id: 'small', listings: 12, lastReadAt: '2026-12-06T10:00:00Z' }),
        read({ id: 'big', listings: 900, lastReadAt: '2026-12-07T09:00:00Z' }),
      ],
      format
    )
    expect(rows).toEqual([
      {
        id: 'big',
        name: 'BIG',
        count: 'n900',
        amount: 900,
        note: 'Última lectura: d2026-12-07',
      },
      {
        id: 'small',
        name: 'SMALL',
        count: 'n12',
        amount: 12,
        note: 'Última lectura: d2026-12-06',
      },
    ])
  })

  it('keeps the order of the job between sources with the same count', () => {
    const rows = coverageRowsFromReads(
      [read({ id: 'b', listings: 5 }), read({ id: 'a', listings: 5 })],
      format
    )
    expect(rows.map(row => row.id)).toEqual(['b', 'a'])
  })

  it('leaves out a source that was read and brought nothing', () => {
    const rows = coverageRowsFromReads(
      [
        read({ id: 'empty', lastReadAt: '2026-12-07T09:00:00Z' }),
        read({ id: 'full', listings: 3 }),
      ],
      format
    )
    expect(rows.map(row => row.id)).toEqual(['full'])
  })

  it('keeps a source the last run did not read, as a warning, with the adverts still listed', () => {
    const [stale, gone] = coverageRowsFromReads(
      [
        read({ id: 'stale', listings: 40, ok: false, lastReadAt: '2026-12-01T09:00:00Z' }),
        read({ id: 'gone', ok: false }),
      ],
      format
    )
    expect(stale).toEqual({
      id: 'stale',
      name: 'STALE',
      count: 'n40',
      amount: 40,
      note: 'Sin lectura en la última corrida; la anterior fue el d2026-12-01.',
      warning: true,
    })
    // Nothing listed and no date: no figure, no bar, only the warning.
    expect(gone).toEqual({
      id: 'gone',
      name: 'GONE',
      note: 'Sin lectura en la última corrida.',
      warning: true,
    })
  })

  it('says nothing under a source whose job gives no date', () => {
    const [row] = coverageRowsFromReads([read({ id: 'undated', listings: 7 })], format)
    expect(row).toEqual({ id: 'undated', name: 'UNDATED', count: 'n7', amount: 7 })
    const [nulled] = coverageRowsFromReads(
      [read({ id: 'nulled', listings: 7, lastReadAt: null })],
      format
    )
    expect(nulled?.note).toBeUndefined()
  })

  it('puts a source read for something else last, with its badge and without a bar', () => {
    const rows = coverageRowsFromReads(
      [
        read({ id: 'reference', listings: 5_000, badge: 'Precios de referencia' }),
        read({ id: 'adverts', listings: 10 }),
        read({ id: 'idle-reference', badge: 'Precios de referencia' }),
      ],
      format
    )
    expect(rows.map(row => row.id)).toEqual(['adverts', 'reference', 'idle-reference'])
    expect(rows[1]).toEqual({ id: 'reference', name: 'REFERENCE', badge: 'Precios de referencia' })
    expect(rows[1]?.amount).toBeUndefined()
  })

  it('takes the words of a translated page', () => {
    const [row, failed] = coverageRowsFromReads(
      [
        read({ id: 'a', listings: 2, lastReadAt: '2026-12-07T09:00:00Z' }),
        read({ id: 'b', listings: 1, ok: false }),
      ],
      format,
      { readOn: date => `Last read: ${date}`, notRead: () => 'Not read in the last run.' }
    )
    expect(row?.note).toBe('Last read: d2026-12-07')
    expect(failed?.note).toBe('Not read in the last run.')
  })

  it('writes Spanish by default, with and without the previous date', () => {
    expect(SOURCE_READ_COPY_ES.readOn('6 de diciembre')).toBe('Última lectura: 6 de diciembre')
    expect(SOURCE_READ_COPY_ES.notRead('6 de diciembre')).toBe(
      'Sin lectura en la última corrida; la anterior fue el 6 de diciembre.'
    )
    expect(SOURCE_READ_COPY_ES.notRead('')).toBe('Sin lectura en la última corrida.')
  })
})
