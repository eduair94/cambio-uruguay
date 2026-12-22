import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// Un test del APP sí puede importar la raíz (sólo el RUNTIME de producción de cada paquete no
// puede cruzar el límite) — mismo patrón que priceEventsCalendarParity.test.ts, usado acá para
// probar la derivación de enlace de celulares contra una clave REAL de identifyPhone, no un slug
// inventado a mano.
import { identifyPhone } from '../../../classes/phones/identify'
import {
  PRICE_EVENT_CALENDAR,
  priceEventCountdown,
  priceEventCountdownHeadline,
  priceEventDayLabel,
  priceEventDayLabelLong,
  priceEventDropRows,
  priceEventFaq,
  priceEventFormatDate,
  priceEventLatestEdition,
  priceEventMlSharePct,
  priceEventMontevideoToday,
  priceEventOtherUnconfirmed,
  priceEventPastEditions,
  priceEventPct,
  priceEventPlural,
  priceEventRangeLabel,
  priceEventShortRange,
  priceEventUpcomingEditions,
  type PriceEventCalendarEntry,
  type PriceEventCountdown,
  type PriceEventDropDoc,
  type PriceEventSnapshotResponse,
} from '../../utils/priceEvents'

/**
 * El calendario tal como estaba ANTES de que la CEDU fechara noviembre de 2026 (16/9/2026): la única
 * forma de seguir probando las ramas `undated` y "otra edición sin fecha", que el calendario real ya
 * no alcanza. La ventana adivinada de esa edición es 2026-11-01..08.
 */
const CALENDAR_WITH_UNDATED: readonly PriceEventCalendarEntry[] = PRICE_EVENT_CALENDAR.map(entry =>
  entry.id === 'ciberlunes-2026-11'
    ? { ...entry, start: null, end: null, confirmed: false, note: 'Sin fecha publicada.' }
    : entry
)

// ---------------------------------------------------------------------------
// priceEventCountdown
//
// El bug que este bloque existe para atrapar: `Math.max(0, …)` clampeaba `daysUntilStart` a 0
// cualquier día DENTRO de la ventana de Black Friday (27 al 30 de noviembre), no sólo el primero, y
// la página leía ese 0 como "hoy es el primer día" los cuatro días seguidos. Cada día de la ventana
// tiene ahora su propio caso: el día antes, el primer día, un día del medio y el último día.
// ---------------------------------------------------------------------------

describe('priceEventCountdown', () => {
  it('un día antes del inicio: upcoming, con daysUntilStart', () => {
    const result = priceEventCountdown('2026-11-26')
    expect(result).toEqual({
      event: expect.objectContaining({ id: 'black-friday-2026' }),
      status: 'upcoming',
      daysUntilStart: 1,
      endsOn: null,
    })
  })

  it('el día del inicio: first-day, nunca upcoming con daysUntilStart 0', () => {
    const result = priceEventCountdown('2026-11-27')
    expect(result).toEqual({
      event: expect.objectContaining({ id: 'black-friday-2026' }),
      status: 'first-day',
      daysUntilStart: null,
      endsOn: null,
    })
  })

  it('un día del medio de la ventana (29): in-progress, con endsOn', () => {
    const result = priceEventCountdown('2026-11-29')
    expect(result).toEqual({
      event: expect.objectContaining({ id: 'black-friday-2026' }),
      status: 'in-progress',
      daysUntilStart: null,
      endsOn: '2026-11-30',
    })
  })

  it('el último día de la ventana (30): sigue in-progress, no "primer día"', () => {
    const result = priceEventCountdown('2026-11-30')
    expect(result).toEqual({
      event: expect.objectContaining({ id: 'black-friday-2026' }),
      status: 'in-progress',
      daysUntilStart: null,
      endsOn: '2026-11-30',
    })
  })

  // CyberLunes noviembre 2026, ya fechado por la CEDU (lunes 2 a miércoles 4): el día en que este
  // cambio se publica (30/10) el titular es CyberLunes, no Black Friday.
  it('el 30 de octubre, el titular es CyberLunes noviembre: faltan 3 días', () => {
    expect(priceEventCountdown('2026-10-30')).toEqual({
      event: expect.objectContaining({ id: 'ciberlunes-2026-11' }),
      status: 'upcoming',
      daysUntilStart: 3,
      endsOn: null,
    })
  })

  it('el 2 de noviembre empieza CyberLunes, y el 3 sigue en curso hasta el 4', () => {
    expect(priceEventCountdown('2026-11-02').status).toBe('first-day')
    expect(priceEventCountdown('2026-11-03')).toEqual({
      event: expect.objectContaining({ id: 'ciberlunes-2026-11' }),
      status: 'in-progress',
      daysUntilStart: null,
      endsOn: '2026-11-04',
    })
  })

  it('terminado CyberLunes (05), el titular pasa a Black Friday', () => {
    const result = priceEventCountdown('2026-11-05')
    expect(result.event?.id).toBe('black-friday-2026')
    expect(result.status).toBe('upcoming')
    expect(result.daysUntilStart).toBe(22)
  })

  it('el día después del fin de Black Friday, sin ninguna edición cargada por delante: none', () => {
    const result = priceEventCountdown('2026-12-01')
    expect(result).toEqual({ event: null, status: 'none', daysUntilStart: null, endsOn: null })
  })

  // Las dos ramas que sólo alcanza una edición SIN fecha, con el calendario de antes del 16/9.
  describe('con una edición sin fecha (calendario sintético)', () => {
    it('dentro de su ventana adivinada (05), Black Friday confirmado igual gana el titular', () => {
      const result = priceEventCountdown('2026-11-05', CALENDAR_WITH_UNDATED)
      expect(result.event?.id).toBe('black-friday-2026')
      expect(result.status).toBe('upcoming')
    })

    // Con la ventana adivinada de CyberLunes [01, 08] ya cerrada pero Black Friday por venir, el
    // resultado sigue siendo Black Friday `upcoming`, nunca `undated` ni `none` por una ventana ajena.
    it('con la ventana vencida (09) pero Black Friday por venir: upcoming BF', () => {
      expect(priceEventCountdown('2026-11-09', CALENDAR_WITH_UNDATED)).toEqual({
        event: expect.objectContaining({ id: 'black-friday-2026' }),
        status: 'upcoming',
        daysUntilStart: 18,
        endsOn: null,
      })
    })

    it('sin ningún confirmado por delante y dentro de la ventana: undated', () => {
      const onlyUndated = CALENDAR_WITH_UNDATED.filter(entry => entry.id !== 'black-friday-2026')
      expect(priceEventCountdown('2026-11-05', onlyUndated)).toEqual({
        event: expect.objectContaining({ id: 'ciberlunes-2026-11' }),
        status: 'undated',
        daysUntilStart: null,
        endsOn: null,
      })
    })

    // Sin la regla de vencimiento, esto seguía devolviendo `undated` en diciembre, con la ventana
    // adivinada (1 al 8 de noviembre) cerrada hace semanas y ningún evento confirmado por delante.
    it('después de Black Friday, con la ventana también vencida: none', () => {
      expect(priceEventCountdown('2026-12-01', CALENDAR_WITH_UNDATED).status).toBe('none')
    })
  })
})

describe('priceEventUpcomingEditions', () => {
  it('a fines de octubre lista las DOS ediciones que faltan, en orden', () => {
    expect(priceEventUpcomingEditions('2026-10-30').map(e => e.id)).toEqual([
      'ciberlunes-2026-11',
      'black-friday-2026',
    ])
  })

  it('incluye la edición en curso (su último día sigue siendo hoy)', () => {
    expect(priceEventUpcomingEditions('2026-11-04').map(e => e.id)).toEqual([
      'ciberlunes-2026-11',
      'black-friday-2026',
    ])
  })

  it('terminado CyberLunes queda sólo Black Friday, y en diciembre nada', () => {
    expect(priceEventUpcomingEditions('2026-11-05').map(e => e.id)).toEqual(['black-friday-2026'])
    expect(priceEventUpcomingEditions('2026-12-01')).toEqual([])
  })

  it('nunca lista una edición sin fecha', () => {
    expect(priceEventUpcomingEditions('2026-10-30', CALENDAR_WITH_UNDATED).map(e => e.id)).toEqual([
      'black-friday-2026',
    ])
  })
})

describe('priceEventRangeLabel y priceEventDayLabelLong', () => {
  const byId = (id: string) => PRICE_EVENT_CALENDAR.find(entry => entry.id === id)!

  it('mismo mes: los dos días con su día de la semana, el mes y el año una sola vez', () => {
    expect(priceEventRangeLabel(byId('ciberlunes-2026-11'))).toBe(
      'Del lunes 2 al miércoles 4 de noviembre de 2026'
    )
    expect(priceEventRangeLabel(byId('black-friday-2026'))).toBe(
      'Del viernes 27 al lunes 30 de noviembre de 2026'
    )
    expect(priceEventRangeLabel(byId('ciberlunes-2025-11'))).toBe(
      'Del lunes 3 al miércoles 5 de noviembre de 2025'
    )
  })

  it('cruza de mes: cada punta lleva el suyo', () => {
    expect(priceEventRangeLabel({ start: '2026-05-30', end: '2026-06-01' })).toBe(
      'Del sábado 30 de mayo al lunes 1 de junio de 2026'
    )
  })

  it('cruza de año: cada punta lleva mes y año', () => {
    expect(priceEventRangeLabel({ start: '2026-12-31', end: '2027-01-02' })).toBe(
      'Del jueves 31 de diciembre de 2026 al sábado 2 de enero de 2027'
    )
  })

  it('un solo día: "El <día> <n> de <mes> de <año>"', () => {
    expect(priceEventRangeLabel({ start: '2026-11-27', end: '2026-11-27' })).toBe(
      'El viernes 27 de noviembre de 2026'
    )
    expect(priceEventDayLabelLong('2026-09-17')).toBe('El jueves 17 de setiembre de 2026')
  })

  it('sin fecha no inventa nada', () => {
    expect(priceEventRangeLabel({ start: null, end: null })).toBe('')
  })
})

describe('priceEventShortRange', () => {
  it('la forma corta del <title>: "2-4/11", "27/11", y cruzando de mes "30/5-1/6"', () => {
    expect(priceEventShortRange({ start: '2026-11-02', end: '2026-11-04' })).toBe('2-4/11')
    expect(priceEventShortRange({ start: '2026-11-27', end: '2026-11-27' })).toBe('27/11')
    expect(priceEventShortRange({ start: '2026-05-30', end: '2026-06-01' })).toBe('30/5-1/6')
    expect(priceEventShortRange({ start: null, end: null })).toBe('')
  })
})

describe('priceEventLatestEdition', () => {
  it('la edición confirmada más reciente de cada familia', () => {
    expect(priceEventLatestEdition('ciberlunes-')?.id).toBe('ciberlunes-2026-11')
    expect(priceEventLatestEdition('black-friday-')?.id).toBe('black-friday-2026')
  })

  it('salta una edición sin fecha y cae en la última que sí la tiene', () => {
    expect(priceEventLatestEdition('ciberlunes-', CALENDAR_WITH_UNDATED)?.id).toBe(
      'ciberlunes-2026-06'
    )
  })

  it('null si la familia no tiene ninguna edición fechada', () => {
    expect(priceEventLatestEdition('hot-sale-')).toBeNull()
  })
})

describe('priceEventCountdownHeadline', () => {
  const base: PriceEventCountdown = {
    event: {
      id: 'black-friday-2026',
      label: 'Black Friday 2026',
      start: '2026-11-27',
      end: '2026-11-30',
      confirmed: true,
      source: null,
      note: '',
    },
    status: 'upcoming',
    daysUntilStart: null,
    endsOn: null,
  }

  it('upcoming: "Faltan N días para <label>." (plural)', () => {
    expect(priceEventCountdownHeadline({ ...base, status: 'upcoming', daysUntilStart: 5 })).toBe(
      'Faltan 5 días para Black Friday 2026.'
    )
  })

  // M3 (final review): "Faltan 1 días" era uno de los tres bugs de plural — un solo día en curso
  // conjuga distinto tanto el verbo ("Falta", no "Faltan") como el sustantivo ("día", no "días").
  it('upcoming con 1 día: "Falta 1 día para <label>." (singular, verbo Y sustantivo)', () => {
    expect(priceEventCountdownHeadline({ ...base, status: 'upcoming', daysUntilStart: 1 })).toBe(
      'Falta 1 día para Black Friday 2026.'
    )
  })

  it('first-day: "Hoy empieza <label>." — nunca "faltan 0 días"', () => {
    expect(priceEventCountdownHeadline({ ...base, status: 'first-day' })).toBe(
      'Hoy empieza Black Friday 2026.'
    )
  })

  it('in-progress: "<label>: en curso hasta el <fecha>."', () => {
    expect(
      priceEventCountdownHeadline({ ...base, status: 'in-progress', endsOn: '2026-11-30' })
    ).toBe('Black Friday 2026: en curso hasta el 30 de noviembre de 2026.')
  })

  it('undated: "<label>: a confirmar por la CEDU."', () => {
    expect(
      priceEventCountdownHeadline({
        ...base,
        event: { ...base.event, id: 'ciberlunes-2026-11', label: 'CyberLunes noviembre 2026' },
        status: 'undated',
      })
    ).toBe('CyberLunes noviembre 2026: a confirmar por la CEDU.')
  })

  // F2 (revisión final, hallazgo 2): la versión anterior fechaba esto con el `today` DEL VISITANTE
  // ("Al 15 de diciembre..."), que insinuaba una revisión puntual que nunca pasó y cambiaba de fecha
  // en cada visita. La frase nueva describe el estado de NUESTROS datos (no cargamos ninguna fecha
  // vigente), sin necesitar ninguna fecha para seguir siendo cierta.
  it('none: describe el estado de los datos, sin fecha del visitante ni evento vencido', () => {
    expect(priceEventCountdownHeadline({ ...base, event: null, status: 'none' })).toBe(
      'Todavía no cargamos fechas para la próxima edición de CyberLunes ni de Black Friday.'
    )
  })
})

// ---------------------------------------------------------------------------
// priceEventPlural
// ---------------------------------------------------------------------------

describe('priceEventPlural', () => {
  it('elige el singular cuando count es exactamente 1', () => {
    expect(priceEventPlural(1, 'oferta', 'ofertas')).toBe('oferta')
  })

  it('elige el plural para 0 y para cualquier cosa mayor que 1', () => {
    expect(priceEventPlural(0, 'oferta', 'ofertas')).toBe('ofertas')
    expect(priceEventPlural(2, 'oferta', 'ofertas')).toBe('ofertas')
    expect(priceEventPlural(250, 'oferta', 'ofertas')).toBe('ofertas')
  })

  it('sirve igual para frases enteras con su propio verbo, no sólo sustantivos sueltos', () => {
    expect(priceEventPlural(1, 'Falta', 'Faltan')).toBe('Falta')
    expect(priceEventPlural(3, 'Falta', 'Faltan')).toBe('Faltan')
  })
})

// ---------------------------------------------------------------------------
// priceEventMontevideoToday
// ---------------------------------------------------------------------------

describe('priceEventMontevideoToday', () => {
  // M4 (final review): 01:30 UTC del 27 de noviembre todavía es la noche del 26 en Montevideo
  // (UTC-3) — la página tiene que usar ESE día, no el de Greenwich.
  it('01:30 UTC del 27 de noviembre sigue siendo 26 de noviembre en Montevideo', () => {
    expect(priceEventMontevideoToday(new Date('2026-11-27T01:30:00Z'))).toBe('2026-11-26')
  })

  it('a media mañana UTC, coincide con la fecha UTC (ya es el mismo día en los dos husos)', () => {
    expect(priceEventMontevideoToday(new Date('2026-11-27T15:00:00Z'))).toBe('2026-11-27')
  })
})

// ---------------------------------------------------------------------------
// priceEventDayLabel
// ---------------------------------------------------------------------------

describe('priceEventDayLabel', () => {
  it('"hoy" cuando el día del snapshot coincide con el día del visitante', () => {
    expect(priceEventDayLabel('2026-09-17', '2026-09-17')).toBe('hoy')
  })

  it('la fecha formateada cuando el snapshot quedó viejo (no coincide con hoy)', () => {
    expect(priceEventDayLabel('2026-09-15', '2026-09-17')).toBe('15 de setiembre de 2026')
  })
})

// ---------------------------------------------------------------------------
// priceEventOtherUnconfirmed
// ---------------------------------------------------------------------------

describe('priceEventOtherUnconfirmed', () => {
  it('con el calendario real (ninguna edición sin fecha) nunca hay nada que mostrar aparte', () => {
    for (const today of ['2026-09-17', '2026-10-30', '2026-11-05', '2026-12-01']) {
      expect(priceEventOtherUnconfirmed(today)).toBeNull()
    }
  })

  describe('con una edición sin fecha (calendario sintético)', () => {
    it('Black Friday gana el titular: la edición sin fecha se muestra aparte', () => {
      expect(priceEventOtherUnconfirmed('2026-09-17', CALENDAR_WITH_UNDATED)?.id).toBe(
        'ciberlunes-2026-11'
      )
    })

    it('todavía dentro de su ventana adivinada (05 de noviembre): se muestra aparte igual', () => {
      expect(priceEventOtherUnconfirmed('2026-11-05', CALENDAR_WITH_UNDATED)?.id).toBe(
        'ciberlunes-2026-11'
      )
    })

    it('con la ventana vencida (09 de noviembre) pero Black Friday por venir: ya no', () => {
      expect(priceEventOtherUnconfirmed('2026-11-09', CALENDAR_WITH_UNDATED)).toBeNull()
    })

    it('después de Black Friday, con la ventana también vencida: tampoco', () => {
      expect(priceEventOtherUnconfirmed('2026-12-01', CALENDAR_WITH_UNDATED)).toBeNull()
    })
  })
})

// ---------------------------------------------------------------------------
// priceEventPastEditions
// ---------------------------------------------------------------------------

describe('priceEventPastEditions', () => {
  it('antes de la primera edición no hay ninguna pasada', () => {
    expect(priceEventPastEditions('2025-01-01')).toEqual([])
  })

  it('en orden cronológico', () => {
    const result = priceEventPastEditions('2026-09-17')
    expect(result.map(e => e.id)).toEqual(['ciberlunes-2025-11', 'ciberlunes-2026-06'])
  })

  it('CyberLunes noviembre pasa a ser pasado el 5, y Black Friday después de su ventana', () => {
    expect(priceEventPastEditions('2026-11-05').map(e => e.id)).toEqual([
      'ciberlunes-2025-11',
      'ciberlunes-2026-06',
      'ciberlunes-2026-11',
    ])
    expect(priceEventPastEditions('2026-12-01').map(e => e.id)).toEqual([
      'ciberlunes-2025-11',
      'ciberlunes-2026-06',
      'ciberlunes-2026-11',
      'black-friday-2026',
    ])
  })

  it('nunca incluye una edición sin fecha, ni con su ventana vencida', () => {
    expect(priceEventPastEditions('2026-12-01', CALENDAR_WITH_UNDATED).map(e => e.id)).toEqual([
      'ciberlunes-2025-11',
      'ciberlunes-2026-06',
      'black-friday-2026',
    ])
  })
})

// ---------------------------------------------------------------------------
// priceEventFormatDate
// ---------------------------------------------------------------------------

describe('priceEventFormatDate', () => {
  it('usa la grafía uruguaya ("setiembre", no "septiembre")', () => {
    expect(priceEventFormatDate('2026-09-17')).toBe('17 de setiembre de 2026')
  })

  it('acepta un ISO con hora (generatedAt)', () => {
    expect(priceEventFormatDate('2026-09-17T13:21:59.000Z')).toBe('17 de setiembre de 2026')
  })
})

// ---------------------------------------------------------------------------
// priceEventDropRows
// ---------------------------------------------------------------------------

function drop(overrides: Partial<PriceEventDropDoc> = {}): PriceEventDropDoc {
  return {
    listingId: 'l-1',
    vertical: 'equipar',
    category: 'heladera',
    productKey: null,
    sellerKey: 'tienda-x',
    sellerName: 'Tienda X',
    title: 'Heladera 300L',
    url: 'https://example.com/heladera',
    currency: 'UYU',
    price: 18000,
    listPrice: null,
    priorMin: 20000,
    priorMax: 22000,
    priorMedian: 21000,
    priorPoints: 30,
    classes: ['baja-real'],
    dropPct: 10,
    ...overrides,
  }
}

describe('priceEventDropRows', () => {
  it('sin snapshot no hay filas', () => {
    expect(priceEventDropRows(null)).toEqual([])
  })

  it('equipar con categoría publicada enlaza a /equipar-casa-uruguay/<categoria>', () => {
    const [row] = priceEventDropRows({
      topDrops: [drop({ vertical: 'equipar', category: 'heladera' })],
    })
    expect(row!.internalHref).toBe('/equipar-casa-uruguay/heladera')
  })

  it('equipar con categoría que no existe en el registro no enlaza', () => {
    const [row] = priceEventDropRows({
      topDrops: [drop({ vertical: 'equipar', category: 'categoria-inexistente' })],
    })
    expect(row!.internalHref).toBeNull()
  })

  it('celulares con productKey phone:<key> enlaza a /celulares-uruguay/<key>', () => {
    const [row] = priceEventDropRows({
      topDrops: [
        drop({ vertical: 'celulares', category: null, productKey: 'phone:iphone-15-pro' }),
      ],
    })
    expect(row!.internalHref).toBe('/celulares-uruguay/iphone-15-pro')
  })

  it('la clave real de identifyPhone (== PhoneModel.slug, classes/phones/catalog.ts: `slug: key`) es la que /celulares-uruguay/[modelo].vue sirve', () => {
    // `sync_phones.ts`'s `productKeyFor` arma `phone:${identity.key}` para cada oferta, y
    // `buildPhoneCatalog` (classes/phones/catalog.ts) publica el modelo con `slug: key` — el MISMO
    // `identity.key`, sin ninguna transformación entre medio. El test de arriba ya prueba la forma
    // de la derivación con un slug escrito a mano; éste la prueba contra la clave que identifyPhone
    // arma de verdad para un título real, para que un cambio en identify.ts (un guion de más, un
    // sufijo distinto) que rompiera esta cadena lo note acá, no en producción.
    const identity = identifyPhone('Apple iPhone 15 Pro 256GB')
    expect(identity).not.toBeNull()
    const [row] = priceEventDropRows({
      topDrops: [
        drop({ vertical: 'celulares', category: null, productKey: `phone:${identity!.key}` }),
      ],
    })
    expect(row!.internalHref).toBe(`/celulares-uruguay/${identity!.key}`)
    // Y esa clave tiene forma de slug de ruta de verdad (minúsculas, dígitos, guiones) — el mismo
    // patrón que valida `PHONE_SLUG_RE` (app/utils/phones.ts) antes de renderizar la ficha.
    expect(identity!.key).toMatch(/^[a-z0-9][a-z0-9-]{3,80}$/)
  })

  it('movilidad enlaza a la página de su categoría (la clave del registro de movilidad)', () => {
    const rows = priceEventDropRows({
      topDrops: [
        drop({ vertical: 'movilidad', category: 'monopatin-electrico' }),
        drop({ listingId: 'l-2', vertical: 'movilidad', category: 'bicicleta-electrica' }),
        drop({ listingId: 'l-3', vertical: 'movilidad', category: 'heladera' }),
      ],
    })
    expect(rows.map(row => row.internalHref)).toEqual([
      '/monopatines-electricos-uruguay',
      '/bicicletas-electricas-uruguay',
      null,
    ])
  })

  it('sillas siempre enlaza al hub, sin depender de category/productKey', () => {
    const [row] = priceEventDropRows({
      topDrops: [drop({ vertical: 'sillas', category: null, productKey: null })],
    })
    expect(row!.internalHref).toBe('/sillas-escritorio-uruguay')
  })

  it('una vertical sin directorio propio no enlaza adentro, sólo afuera con url', () => {
    const [row] = priceEventDropRows({
      topDrops: [drop({ vertical: 'otra-cosa', category: null, productKey: null })],
    })
    expect(row!.internalHref).toBeNull()
    expect(row!.url).toBe('https://example.com/heladera')
  })
})

// ---------------------------------------------------------------------------
// priceEventPct
// ---------------------------------------------------------------------------

describe('priceEventPct', () => {
  it('coma decimal, un decimal fijo y un espacio duro antes del %', () => {
    expect(priceEventPct(11.3)).toBe('11,3\u00A0%')
  })

  it('completa el decimal que falta (11 -> "11,0%"), nunca lo trunca', () => {
    expect(priceEventPct(11)).toBe('11,0\u00A0%')
  })

  it('redondea a 1 decimal si le llega algo con más (no se espera de aggregate.ts, pero no truena)', () => {
    expect(priceEventPct(11.36)).toBe('11,4\u00A0%')
  })
})

// ---------------------------------------------------------------------------
// priceEventFaq
// ---------------------------------------------------------------------------

const BANNED_WORDS = ['engaña', 'trucho', 'falso', 'estafa', 'fraude', 'mentira']

function snapshot(overrides: Partial<PriceEventSnapshotResponse> = {}): PriceEventSnapshotResponse {
  return {
    day: '2026-09-17',
    event: null,
    generatedAt: '2026-09-17T09:00:00.000Z',
    trackingSince: null,
    analyzed: 100,
    eligible: 40,
    byVertical: {},
    topDrops: [],
    dropsCount: 0,
    inflatedCount: 0,
    sellers: [],
    bySource: {},
    suspect: 0,
    ...overrides,
  }
}

// ---------------------------------------------------------------------------
// priceEventMlSharePct
// ---------------------------------------------------------------------------

describe('priceEventMlSharePct', () => {
  it('mide la proporción desde bySource, nunca un porcentaje fijo', () => {
    const result = priceEventMlSharePct(
      snapshot({ eligible: 100, bySource: { mercadolibre: 94, fenicio: 6 } })
    )
    expect(result).toBe(94)
  })

  it('null sin snapshot', () => {
    expect(priceEventMlSharePct(null)).toBeNull()
  })

  it('null cuando eligible es 0 (nada que dividir)', () => {
    expect(
      priceEventMlSharePct(snapshot({ eligible: 0, bySource: { mercadolibre: 0 } }))
    ).toBeNull()
  })

  it('null cuando bySource no trae la clave mercadolibre en absoluto', () => {
    expect(priceEventMlSharePct(snapshot({ eligible: 40, bySource: { fenicio: 40 } }))).toBeNull()
  })

  it('redondea a 1 decimal, igual que priceEventPct lo espera', () => {
    const result = priceEventMlSharePct(snapshot({ eligible: 3, bySource: { mercadolibre: 1 } }))
    expect(result).toBe(33.3)
  })
})

describe('priceEventFaq', () => {
  // Casi todas las impresiones de la página son "cuándo es el black friday en uruguay 2026": las
  // fechas abren la FAQ (que también es el FAQPage del JSON-LD) y salen del calendario.
  it('abre con la fecha de Black Friday y la de CyberLunes, sacadas del calendario', () => {
    const faq = priceEventFaq(null)
    expect(faq.slice(0, 2).map(f => f.id)).toEqual([
      'ciberlunes-cuando-es-black-friday',
      'ciberlunes-cuando-es-ciberlunes',
    ])
    expect(faq[0]!.question).toBe('¿Cuándo es el Black Friday 2026 en Uruguay?')
    expect(faq[0]!.answer).toMatch(/^El viernes 27 de noviembre de 2026\. /)
    expect(faq[0]!.answer).toContain('jueves 26 de noviembre')
    expect(faq[1]!.question).toBe('¿Cuándo es el CyberLunes noviembre 2026?')
    expect(faq[1]!.answer).toMatch(/^Del lunes 2 al miércoles 4 de noviembre de 2026\. /)
    expect(faq[1]!.answer).toContain('(CEDU)')
    expect(faq[1]!.answer).toContain('en junio y en noviembre')
  })

  it('sin ninguna edición fechada, no hay pregunta de fechas (nunca se inventa una)', () => {
    const faq = priceEventFaq(null, [])
    expect(faq.some(f => f.id.startsWith('ciberlunes-cuando-es-'))).toBe(false)
  })

  it('sin snapshot todavía explica las dos reglas base', () => {
    const faq = priceEventFaq(null)
    expect(faq.map(f => f.id)).toContain('ciberlunes-que-es-baja-real')
    expect(faq.map(f => f.id)).toContain('ciberlunes-que-es-tachado-por-encima')
    expect(faq.map(f => f.id)).not.toContain('ciberlunes-desde-cuando')
  })

  it('agrega "desde cuándo" sólo si el snapshot trae trackingSince, con la fecha formateada', () => {
    const faq = priceEventFaq(snapshot({ trackingSince: '2026-09-01' }))
    const entry = faq.find(f => f.id === 'ciberlunes-desde-cuando')
    expect(entry?.answer).toContain('1 de setiembre de 2026')
  })

  it('nunca inventa una fecha cuando trackingSince es null', () => {
    const faq = priceEventFaq(snapshot({ trackingSince: null }))
    expect(faq.some(f => f.id === 'ciberlunes-desde-cuando')).toBe(false)
  })

  it('ninguna respuesta usa una palabra acusatoria', () => {
    const faq = priceEventFaq(snapshot({ trackingSince: '2026-09-01' }))
    for (const item of faq) {
      for (const word of BANNED_WORDS) {
        expect(item.question.toLowerCase()).not.toContain(word)
        expect(item.answer.toLowerCase()).not.toContain(word)
      }
    }
  })

  it('siempre incluye la aclaración de que no hay regla de 30 días en Uruguay', () => {
    const faq = priceEventFaq(null)
    const entry = faq.find(f => f.id === 'ciberlunes-regla-de-30-dias')
    expect(entry?.answer).toMatch(/no en uruguay/i)
  })
})

// ---------------------------------------------------------------------------
// Contrato de la página (h1, SEO, JSON-LD, FAQ, sin acusaciones)
// ---------------------------------------------------------------------------

describe('la página /ciberlunes-y-black-friday-uruguay cumple su propio contrato', () => {
  const pagePath = join(__dirname, '..', '..', 'pages', 'ciberlunes-y-black-friday-uruguay.vue')
  const source = readFileSync(pagePath, 'utf8')

  it('tiene un único <h1', () => {
    expect(source.match(/<h1[\s>]/g)).toHaveLength(1)
  })

  it('declara useSeoMeta y el canonical literal (no localePath)', () => {
    expect(source).toMatch(/useSeoMeta\s*\(/)
    expect(source).toMatch(/rel:\s*'canonical'/)
    expect(source).toContain('https://cambio-uruguay.com/ciberlunes-y-black-friday-uruguay')
    expect(source).not.toMatch(/canonical[\s\S]{0,80}localePath/)
  })

  it('emite JSON-LD con BreadcrumbList', () => {
    expect(source).toContain('application/ld+json')
    expect(source).toContain('BreadcrumbList')
  })

  it('usa FaqSection', () => {
    expect(source).toContain('<FaqSection')
  })

  it('no contiene ninguna palabra acusatoria', () => {
    const lower = source.toLowerCase()
    for (const word of BANNED_WORDS) {
      expect(lower).not.toContain(word)
    }
  })

  it('enlaza a /celulares-uruguay (rebase de plan C, 2026-09-17: esa página ya existe en esta rama)', () => {
    expect(source).toContain('/celulares-uruguay')
  })

  it('enlaza a los cinco hubs relacionados que sí existen', () => {
    for (const path of [
      '/descuentos-con-tarjeta-uruguay',
      '/equipar-casa-uruguay',
      '/sillas-escritorio-uruguay',
      '/celulares-uruguay',
      '/derechos-consumidor-compras-online',
    ]) {
      expect(source).toContain(path)
    }
  })

  it('la bajada y "cómo medimos" nombran las cuatro verticales que releva, no sólo equipar/sillas', () => {
    // Estas dos menciones son las que la FAQ "¿por qué no aparecen todas las tiendas?" respalda
    // (app/utils/priceEvents.ts) — todas tienen que aparecer juntas o la limitación queda implícita
    // para las verticales que el job en realidad lee (movilidad se sumó sola: el detector de
    // verticales lee `distinct("vertical")` de pricewatchoffers).
    const method = source
      .split('<!-- ── Cómo medimos')[1]
      ?.split('<!-- ── Sin datos suficientes')[0]
    const hero = source.split('<!-- ── Fechas')[0] ?? ''
    for (const part of [hero, method ?? '']) {
      for (const path of [
        '/equipar-casa-uruguay',
        '/sillas-escritorio-uruguay',
        '/celulares-uruguay',
        '/monopatines-electricos-uruguay',
        '/bicicletas-electricas-uruguay',
      ]) {
        expect(part).toContain(path)
      }
    }
    expect(
      priceEventFaq(null).find(f => f.id === 'ciberlunes-por-que-no-estan-todas-las-tiendas')
        ?.answer
    ).toContain('/monopatines-electricos-uruguay')
  })

  // El título y la descripción son literales (los mide seoTitleBudget/seoDescriptionBudget), así que
  // nada los ata al calendario salvo esto: si alguien cambia una fecha en PRICE_EVENT_CALENDAR y no
  // el snippet, el SERP publicaría una fecha que la página misma contradice.
  it('el título y la descripción llevan las fechas del calendario', () => {
    const byId = (id: string) => PRICE_EVENT_CALENDAR.find(entry => entry.id === id)!
    const blackFriday = byId('black-friday-2026')
    const ciberlunes = byId('ciberlunes-2026-11')
    const title = source.match(/^const title = '([^']+)'/m)?.[1] ?? ''
    expect(title).toContain(
      `Black Friday 2026: ${priceEventShortRange({ start: blackFriday.start, end: blackFriday.start })}`
    )
    expect(title).toContain(`CyberLunes ${priceEventShortRange(ciberlunes)}`)
    const description = source.match(/^const description =\s*'([^']+)'/m)?.[1] ?? ''
    expect(description).toContain(
      priceEventDayLabelLong(blackFriday.start!)
        .replace(/^El /, '')
        .replace(/ de 2026$/, '')
    )
    expect(description).toContain(
      priceEventRangeLabel(ciberlunes)
        .replace(/^Del /, 'del ')
        .replace(/ de noviembre de 2026$/, '')
    )
  })

  it('la sección de uso enlaza a la lista de equipar y a los descuentos con tarjeta', () => {
    const usage = source.split('<!-- ── Cómo usarla')[1]?.split('<!-- ── Cómo medimos')[0] ?? ''
    expect(usage).toContain('localePath(EQUIPAR_LISTA_PATH)')
    expect(usage).toContain('localePath(EQUIPAR_PRODUCTOS_PATH)')
    expect(usage).toContain("localePath('/descuentos-con-tarjeta-uruguay')")
  })

  it('el enlace de "Ver oferta" (tienda de terceros) lleva rel="nofollow noopener", como equipar/sillas', () => {
    expect(source).toMatch(/:href="row\.url"[^>]*rel="nofollow noopener"[^>]*>Ver oferta/)
  })

  it('los enlaces de fuente (CEDU/CUTI/Sodimac) conservan rel="noopener noreferrer"', () => {
    // Tres citas de fuente en el bloque de fechas: la del titular, la de "otra edición sin fecha" y
    // la de cada edición pasada — ninguna es un enlace de tienda y ninguna debe llevar `nofollow`.
    const sourceLinks = source.match(/:href="[^"]*\.source"[^>]*rel="[^"]*"/g) ?? []
    expect(sourceLinks.length).toBeGreaterThanOrEqual(3)
    for (const link of sourceLinks) {
      expect(link).toContain('rel="noopener noreferrer"')
    }
  })
})
