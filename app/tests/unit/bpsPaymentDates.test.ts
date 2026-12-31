import { describe, expect, it } from 'vitest'

import {
  BPS_COBRO_FAQ,
  BPS_COBRO_SOURCES,
  BPS_COBRO_VERIFIED_AT,
  BPS_CONSULT_CHANNELS,
  BPS_ELECTRONIC_INSTRUMENTS,
  BPS_MONTH_CALENDARS,
  BPS_NETWORKS_INTERIOR,
  BPS_NETWORKS_MONTEVIDEO,
  BPS_REQUIRED_DOCUMENTS,
  bpsAsignacionCalendars,
  bpsCalendarFor,
  bpsNextCalendarFor,
  bpsPaymentRange,
  bpsYearCalendars,
  cobroSmsHref,
  cobroSmsText,
} from '../../utils/bpsPaymentDates'
import { discrepancyProblems } from '../../utils/sourceDiscrepancy'

describe('cobroSmsHref abre el mensaje al 1997 ya escrito', () => {
  it('con la cédula completa lleva COBRO y los dígitos; sin ella, COBRO y un espacio', () => {
    expect(cobroSmsHref('1.234.567-8')).toBe('sms:1997?&body=COBRO%2012345678')
    expect(cobroSmsHref('')).toBe('sms:1997?&body=COBRO%20')
    expect(cobroSmsHref('12')).toBe('sms:1997?&body=COBRO%20')
  })
})

describe('cobroSmsText arma el mensaje que espera el 1997', () => {
  it('acepta la cédula puntuada, como está impresa', () => {
    expect(cobroSmsText('1.234.567-8')).toBe('COBRO 12345678')
    expect(cobroSmsText('1 234 567 8')).toBe('COBRO 12345678')
    expect(cobroSmsText('12345678')).toBe('COBRO 12345678')
  })

  // El dígito verificador VA. El BPS pide el número de cédula y recortarlo en silencio devolvería
  // un mensaje que el 1997 no reconoce, con el agravante de que la página lo mostraría como bueno.
  it('conserva el dígito verificador', () => {
    expect(cobroSmsText('4.567.890-1')).toBe('COBRO 45678901')
  })

  it('acepta las cédulas viejas, de menos dígitos', () => {
    expect(cobroSmsText('123456')).toBe('COBRO 123456')
    expect(cobroSmsText('1234567')).toBe('COBRO 1234567')
  })

  it('rechaza lo que no puede ser una cédula', () => {
    expect(cobroSmsText('')).toBeNull()
    expect(cobroSmsText('12345')).toBeNull()
    expect(cobroSmsText('123456789')).toBeNull()
    expect(cobroSmsText('sin números')).toBeNull()
    expect(cobroSmsText(undefined as unknown as string)).toBeNull()
  })
})

describe('el catálogo de cobro del BPS', () => {
  it('publica las cuatro vías que lista el BPS, cada una con su horario', () => {
    expect(BPS_CONSULT_CHANNELS.map(c => c.id)).toEqual(['sms', 'web', 'telefono', 'presencial'])
    for (const channel of BPS_CONSULT_CHANNELS) {
      expect(channel.name.length).toBeGreaterThan(3)
      expect(channel.how.length).toBeGreaterThan(20)
      expect(channel.availability.length).toBeGreaterThan(10)
    }
  })

  it('el SMS abre el mensaje al 1997 con COBRO y la web va al BPS; el teléfono queda en texto', () => {
    const byId = Object.fromEntries(BPS_CONSULT_CHANNELS.map(c => [c.id, c]))
    expect(byId.sms?.href).toBe('sms:1997?&body=COBRO%20')
    expect(byId.sms?.href).toBe(cobroSmsHref(''))
    expect(byId.web?.href).toMatch(/^https:\/\/www\.bps\.gub\.uy\//)
    expect(BPS_COBRO_SOURCES.map(s => s.url)).toContain(byId.web?.href)
    expect(byId.telefono?.href).toBeUndefined()
    expect(byId.presencial?.href).toBeUndefined()
  })

  it('nombra los cuatro instrumentos de dinero electrónico y las redes de cobro', () => {
    expect(BPS_ELECTRONIC_INSTRUMENTS).toEqual(['Midinero', 'DeAnda', 'Prex', 'OCA Blue'])
    expect(BPS_NETWORKS_MONTEVIDEO).toEqual(['Abitab', 'Anda', 'Redpagos'])
    // El interior suma El Dorado: es la única diferencia entre las dos redes y la página la dice.
    expect(BPS_NETWORKS_INTERIOR.slice(0, 3)).toEqual([...BPS_NETWORKS_MONTEVIDEO])
    expect(BPS_NETWORKS_INTERIOR).toContain('supermercados El Dorado')
  })

  it('cada fuente es una URL del BPS y la verificación tiene fecha', () => {
    expect(BPS_COBRO_SOURCES.length).toBeGreaterThanOrEqual(3)
    for (const source of BPS_COBRO_SOURCES) {
      expect(source.url).toMatch(/^https:\/\/www\.bps\.gub\.uy\//)
      expect(source.label.length).toBeGreaterThan(5)
    }
    expect(BPS_COBRO_VERIFIED_AT).toBe('2026-12-31')
  })

  it('el FAQ contesta con texto propio y sin ids repetidos', () => {
    expect(BPS_COBRO_FAQ.length).toBeGreaterThanOrEqual(6)
    expect(new Set(BPS_COBRO_FAQ.map(f => f.id)).size).toBe(BPS_COBRO_FAQ.length)
    for (const item of BPS_COBRO_FAQ) {
      expect(item.question.endsWith('?')).toBe(true)
      expect(item.answer.length).toBeGreaterThan(60)
    }
    expect(BPS_REQUIRED_DOCUMENTS.length).toBeGreaterThanOrEqual(2)
  })

  // Una fecha copiada vence el 1.º del mes siguiente: sólo puede vivir en BPS_MONTH_CALENDARS.
  it('no escribe fechas concretas fuera del calendario del mes', () => {
    const texto = [
      ...BPS_CONSULT_CHANNELS.flatMap(c => [c.how, c.availability]),
      ...BPS_COBRO_FAQ.map(f => f.answer),
      ...BPS_REQUIRED_DOCUMENTS,
    ].join(' ')
    expect(texto).not.toMatch(
      /\b\d{1,2} de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|setiembre|septiembre|octubre|noviembre|diciembre)\b/i
    )
  })
})

describe('el calendario del mes', () => {
  it('se muestra sólo durante su mes, contado en Uruguay', () => {
    // 02:59 UTC del 1.º todavía es el mes anterior en Montevideo.
    expect(bpsCalendarFor(new Date('2026-12-01T02:59:00Z'))).toBeNull()
    expect(bpsCalendarFor(new Date('2026-12-01T03:01:00Z'))?.month).toBe('2026-12')
    expect(bpsCalendarFor(new Date('2027-01-01T02:59:00Z'))?.month).toBe('2026-12')
    expect(bpsCalendarFor(new Date('2027-01-01T03:01:00Z'))?.month).toBe('2027-01')
    expect(bpsCalendarFor(new Date('2028-01-01T03:01:00Z'))).toBeNull()
  })

  it('el mes siguiente se adelanta apenas está cargado, también al cambiar de año', () => {
    expect(bpsNextCalendarFor(new Date('2026-12-18T15:00:00Z'))?.month).toBe('2027-01')
    expect(bpsNextCalendarFor(new Date('2027-06-10T15:00:00Z'))?.month).toBe('2027-07')
    expect(bpsNextCalendarFor(new Date('2027-12-10T15:00:00Z'))).toBeNull()
  })

  // R.D. 40-56/2026: el pago de enero va al banco el 5, no entre el 2 y el 4 como en 2026.
  it('2027 copia la R.D. 40-56/2026', () => {
    const enero = bpsCalendarFor(new Date('2027-01-10T15:00:00Z'))
    expect(enero?.paysFor).toBe('diciembre de 2026')
    expect(enero?.rows.map(r => [r.id, r.from, r.to])).toEqual([
      ['banco', '2027-01-05', null],
      ['red', '2027-01-05', '2027-01-20'],
      ['sede', '2027-01-05', '2027-01-20'],
      ['giras', '2027-01-05', '2027-01-12'],
    ])
    const diciembre = bpsCalendarFor(new Date('2027-12-10T15:00:00Z'))
    expect(diciembre?.paysFor).toBe('noviembre de 2027')
    expect(diciembre?.rows.find(r => r.id === 'red')).toMatchObject({
      from: '2027-12-03',
      to: '2027-12-22',
    })
  })

  // El calendario de enero (22/12/2026) corta las giras un día antes que la resolución.
  it('enero sigue al calendario del mes y avisa que la resolución dice otra fecha', () => {
    const [enero, ...resto] = BPS_MONTH_CALENDARS.filter(c => c.month.startsWith('2027-'))
    expect(discrepancyProblems(enero!.discrepancy!)).toEqual([])
    const giras = enero!.rows.find(r => r.id === 'giras')!
    expect(enero!.discrepancy!.versions[0]!.says).toContain(`el ${Number(giras.to!.slice(8))} de`)
    expect(resto).toHaveLength(11)
    expect(resto.every(c => !c.discrepancy)).toBe(true)
  })

  it('la tabla del año lista los meses que faltan', () => {
    expect(bpsYearCalendars(new Date('2026-12-18T15:00:00Z'), 2027)).toHaveLength(12)
    const desdeJunio = bpsYearCalendars(new Date('2027-06-10T15:00:00Z'), 2027)
    expect(desdeJunio.map(m => m.month)[0]).toBe('2027-06')
    expect(desdeJunio).toHaveLength(7)
  })

  it('cada fila cae en su mes, en orden, y cada fuente es del BPS', () => {
    for (const calendar of BPS_MONTH_CALENDARS) {
      for (const row of calendar.rows) {
        expect(row.from.slice(0, 7)).toBe(calendar.month)
        if (row.to) {
          expect(row.to.slice(0, 7)).toBe(calendar.month)
          expect(row.to > row.from).toBe(true)
        }
      }
      for (const source of calendar.sources) {
        expect(source.url).toMatch(/^https:\/\/www\.bps\.gub\.uy\//)
      }
    }
  })

  it('escribe un día solo o el período entero', () => {
    expect(bpsPaymentRange({ from: '2026-12-02', to: null })).toBe('2 de diciembre')
    expect(bpsPaymentRange({ from: '2026-12-03', to: '2026-12-21' })).toBe(
      'Del 3 al 21 de diciembre'
    )
  })
})

describe('las fechas de la asignación familiar', () => {
  it('son las del calendario de activos, de este mes y del que viene', () => {
    const calendars = bpsAsignacionCalendars(new Date('2026-12-24T12:00:00Z'))
    expect(calendars.map(calendar => calendar.month)).toEqual(['2026-12', '2027-01'])
    for (const calendar of calendars)
      expect(calendar.rows.map(row => row.id)).toEqual(['banco', 'red', 'sede'])
    // PDF «Activos, enero 2027» del BPS (22/12/2026): banco el 5, en persona del 5 al 20.
    expect(calendars[1]!.rows.map(row => [row.from, row.to])).toEqual([
      ['2027-01-05', null],
      ['2027-01-05', '2027-01-20'],
      ['2027-01-05', '2027-01-20'],
    ])
  })

  it('sin calendario cargado no inventa una fecha', () => {
    expect(bpsAsignacionCalendars(new Date('2030-06-15T12:00:00Z'))).toEqual([])
  })
})
