import { describe, expect, it } from 'vitest'
import {
  NO_CALL_FILTERS,
  WITHOUT_TITLE,
  callAsks,
  callRow,
  callTitle,
  callsResponse,
  closingText,
  filterCalls,
  type CallDoc,
} from '../../utils/publicCalls'

const doc = (over: Partial<CallDoc> = {}): CallDoc => ({
  callId: '1',
  number: '1/2026',
  title: 'PEÓN PRÁCTICO',
  organism: 'Intendencia de Soriano',
  unit: '',
  taskType: 'Oficios',
  opensOn: '2026-12-18',
  closesOn: '2027-01-04',
  positions: 2,
  quotas: [],
  applyInPortal: true,
  applyUrl: null,
  applyText: '',
  place: '',
  hours: '',
  contract: '',
  tasks: '',
  requirements: '',
  payText: '',
  stages: '',
  reading: null,
  ...over,
})
const reading = (over: Partial<NonNullable<CallDoc['reading']>> = {}) => ({
  summary: '',
  studies: null,
  experience: null,
  licence: null,
  age: null,
  student: null,
  draw: null,
  pay: null,
  departments: [],
  ...over,
})
const primaria = { level: 'primaria', quote: 'Primaria completa' } as const

describe('publicCalls', () => {
  it('stops shouting, and leaves a normal title alone', () => {
    expect(callTitle('PEÓN PRÁCTICO')).toBe('Peón práctico')
    expect(callTitle('Asistente de UTE')).toBe('Asistente de UTE')
  })

  it('knows a doctor needs a degree even when the portal does not say so', () => {
    expect(callRow(doc({ title: 'Médico pediatra' }))).toMatchObject({
      studies: 'terciario',
      studiesByTitle: true,
    })
    expect(callRow(doc())).toMatchObject({ studies: null, studiesByTitle: false })
  })

  it('believes the text of the call before its title', () => {
    const row = callRow(doc({ title: 'Técnico', reading: reading({ studies: primaria }) }))
    expect(row).toMatchObject({ studies: 'primaria', studiesByTitle: false })
  })

  it('never shows a closed one, and puts the ones that ask for less first', () => {
    const response = callsResponse(
      null,
      [
        doc({ callId: 'medico', title: 'Médico' }),
        doc({ callId: 'cerrado', closesOn: '2026-12-22' }),
        doc({ callId: 'no-dice' }),
        doc({ callId: 'primaria', reading: reading({ studies: primaria }) }),
      ],
      '2026-12-23'
    )
    expect(response.calls.map(call => call.id)).toEqual(['primaria', 'no-dice', 'medico'])
  })

  it('filters by several studies at once, and traits must all hold', () => {
    const rows = [
      callRow(doc({ callId: 'a', reading: reading({ studies: primaria, draw: 'por sorteo' }) })),
      callRow(doc({ callId: 'b', reading: reading({ licence: 'libreta G2', draw: 'sorteo' }) })),
      callRow(doc({ callId: 'c', title: 'Médico' })),
    ]
    const find = (filters: Partial<typeof NO_CALL_FILTERS>) =>
      filterCalls(rows, { ...NO_CALL_FILTERS, ...filters }).map(row => row.id)
    expect(find({ studies: WITHOUT_TITLE })).toEqual(['a', 'b'])
    expect(find({ trait: 'sorteo,sin-libreta' })).toEqual(['a'])
    expect(find({ search: 'medico' })).toEqual(['c'])
  })

  it('lists only what the call says, also when it says almost nothing', () => {
    expect(callAsks(callRow(doc({ reading: null })))).toHaveLength(1)
    const row = callRow(doc({ reading: reading({ licence: 'libreta G2', draw: 'sorteo' }) }))
    expect(callAsks(row).map(item => item.text)).toEqual(
      expect.arrayContaining(['Pide libreta de conducir', 'Hay sorteo'])
    )
  })

  it('says when it closes', () => {
    expect(closingText('2026-12-23', '2026-12-23')).toBe('Cierra hoy')
    expect(closingText('2026-12-24', '2026-12-23')).toBe('Cierra mañana')
    expect(closingText('2027-01-04', '2026-12-23')).toBe('Cierra en 12 días')
  })
})
