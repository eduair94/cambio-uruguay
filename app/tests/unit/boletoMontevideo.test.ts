// Las tarifas del boleto de Montevideo son cifras oficiales transcritas a mano de una tabla, así
// que lo que hay que vigilar no es la aritmética (hay poca) sino la transcripción: que ningún
// renglón se pierda, que ninguno se invente y que lo único calculado —el sobreprecio de pagar en
// efectivo— se calcule sólo con los dos números publicados de cada renglón.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  BOLETO_SOURCES,
  BOLETO_SOURCE_URL,
  BOLETO_TABLAS,
  BOLETO_VERIFIED_AT,
  COSTO_TARJETAS,
  DEVOLUCION_FRECUENTE,
  DEVOLUCION_TUS,
  DIFERENCIAL_DISCREPANCIA,
  DIAS_POR_MES,
  RECARGA_MINIMA,
  SUBURBANO_ANILLOS,
  SUBURBANO_FUERA_DE_MONTEVIDEO,
  SUBURBANO_JUBILADOS_MINIMO,
  SUBURBANO_PROTECCION,
  TARIFAS_TUS,
  VIAJES_POR_DIA,
  boletoEn,
  cambiosBoleto,
  costoMensual,
  precioBoleto,
  sobrepreciosEfectivo,
  soloConTarjeta,
} from '../../utils/boletoMontevideo'

const [TABLA_2026, TABLA_2027] = BOLETO_TABLAS as [
  (typeof BOLETO_TABLAS)[number],
  (typeof BOLETO_TABLAS)[number],
]

describe.each(BOLETO_TABLAS)('la tabla oficial transcrita, desde $desde', tabla => {
  const { conTarjeta: TARIFAS_CON_TARJETA, enEfectivo: TARIFAS_EN_EFECTIVO } = tabla

  it('trae los once renglones con tarjeta y los ocho en efectivo que publica la Intendencia', () => {
    expect(TARIFAS_CON_TARJETA).toHaveLength(11)
    expect(TARIFAS_EN_EFECTIVO).toHaveLength(8)
  })

  it('no repite un id dentro de la misma forma de pago', () => {
    for (const tabla of [TARIFAS_CON_TARJETA, TARIFAS_EN_EFECTIVO]) {
      expect(new Set(tabla.map(t => t.id)).size).toBe(tabla.length)
    }
  })

  it('no inventa un renglón en efectivo que la fuente no publica', () => {
    // La tabla de efectivo no trae estudiante ni prepago nominado. Que el id exista en efectivo
    // sin existir con tarjeta sería una tarifa nuestra.
    const conTarjeta = new Set(TARIFAS_CON_TARJETA.map(t => t.id))
    for (const t of TARIFAS_EN_EFECTIVO) expect(conTarjeta.has(t.id)).toBe(true)
    expect(soloConTarjeta(tabla).map(t => t.id)).toEqual([
      'estudiante-a',
      'estudiante-b',
      'prepago-nominado',
    ])
  })

  it('da precios positivos y nunca una tarifa de efectivo menor a la de tarjeta', () => {
    const tarjeta = new Map(TARIFAS_CON_TARJETA.map(t => [t.id, t.precio]))
    for (const t of [...TARIFAS_CON_TARJETA, ...TARIFAS_EN_EFECTIVO])
      expect(t.precio).toBeGreaterThan(0)
    for (const t of TARIFAS_EN_EFECTIVO) {
      expect(t.precio).toBeGreaterThanOrEqual(tarjeta.get(t.id)!)
    }
  })
})

describe('los precios publicados', () => {
  const precios = (tarifas: (typeof TABLA_2026)['conTarjeta']) =>
    Object.fromEntries(tarifas.map(t => [t.id, t.precio]))

  // Los centésimos son de la fuente: no se redondean a un peso para que la tabla quede "linda".
  it('2026: la tabla de tarifas de la Intendencia', () => {
    expect(precios(TABLA_2026.conTarjeta)).toEqual({
      'una-hora': 52,
      'dos-horas': 78,
      'jubilado-a': 14,
      'jubilado-b': 23,
      'estudiante-a': 28.5,
      'estudiante-b': 39.9,
      zonal: 27,
      centrico: 38,
      'prepago-nominado': 46.8,
      diferencial: 78,
      'combinacion-metropolitana': 80,
    })
    expect(precios(TABLA_2026.enEfectivo)).toEqual({
      'una-hora': 64,
      'dos-horas': 97,
      'jubilado-a': 17,
      'jubilado-b': 26,
      zonal: 34,
      centrico: 48,
      diferencial: 97,
      'combinacion-metropolitana': 80,
    })
  })

  it('2027: el aviso del ajuste del 30/12/2026', () => {
    expect(precios(TABLA_2027.conTarjeta)).toEqual({
      'una-hora': 54.5,
      'dos-horas': 83,
      'jubilado-a': 15,
      'jubilado-b': 25,
      'estudiante-a': 29.9,
      'estudiante-b': 41.9,
      zonal: 28,
      centrico: 40,
      'prepago-nominado': 47,
      diferencial: 83,
      'combinacion-metropolitana': 82,
    })
    expect(precios(TABLA_2027.enEfectivo)).toEqual({
      'una-hora': 68,
      'dos-horas': 103,
      'jubilado-a': 18,
      'jubilado-b': 28,
      zonal: 36,
      centrico: 51,
      diferencial: 103,
      'combinacion-metropolitana': 82,
    })
  })

  it('el 1 hora con tarjeta sube el 4,8 % que declara la Intendencia', () => {
    const suba = precioBoleto(TABLA_2027.conTarjeta, 'una-hora') / 52 - 1
    expect(Math.round(suba * 1000) / 10).toBe(4.8)
  })
})

describe('la tarifa cambia sola el día en que empieza', () => {
  const unaHora = (iso: string) =>
    precioBoleto(boletoEn(new Date(iso)).vigente.conTarjeta, 'una-hora')

  it('pasa a la de 2027 a la medianoche de Uruguay, no a la de Greenwich', () => {
    expect(unaHora('2026-12-31T15:00:00Z')).toBe(52)
    expect(unaHora('2027-01-01T02:59:59Z')).toBe(52)
    expect(unaHora('2027-01-01T03:00:00Z')).toBe(54.5)
  })

  it('anuncia la siguiente mientras no empezó, y deja de anunciarla después', () => {
    expect(boletoEn(new Date('2026-12-31T15:00:00Z')).proxima).toBe(TABLA_2027)
    expect(boletoEn(new Date('2027-01-02T15:00:00Z')).proxima).toBeNull()
  })

  it('van de la más vieja a la más nueva, cada una con su día escrito', () => {
    const dias = BOLETO_TABLAS.map(t => t.desde)
    expect(dias).toEqual([...dias].sort())
    for (const t of BOLETO_TABLAS) expect(t.desdeTexto).toContain(t.desde.slice(0, 4))
  })
})

describe('cambiosBoleto', () => {
  it('compara cada renglón, y dice cuáles no tienen precio en efectivo', () => {
    const cambios = cambiosBoleto(TABLA_2026, TABLA_2027)
    expect(cambios).toHaveLength(11)
    expect(cambios[0]).toMatchObject({
      id: 'una-hora',
      tarjeta: { antes: 52, despues: 54.5 },
      efectivo: { antes: 64, despues: 68 },
    })
    expect(cambios.filter(c => !c.efectivo).map(c => c.id)).toEqual([
      'estudiante-a',
      'estudiante-b',
      'prepago-nominado',
    ])
    for (const c of cambios) expect(c.tarjeta.despues).toBeGreaterThan(c.tarjeta.antes)
  })
})

describe('el boleto suburbano (resolución del MTOP del 26/11/2026)', () => {
  it('transcribe los siete anillos y los ocho tramos de carretera', () => {
    expect(SUBURBANO_ANILLOS.map(t => [t.hastaKm, t.precio])).toEqual([
      [32, 110],
      [40, 131],
      [52, 143],
      [60, 158],
      [72, 176],
      [84, 200],
      [96, 218],
    ])
    expect(SUBURBANO_FUERA_DE_MONTEVIDEO.map(t => [t.hastaKm, t.precio])).toEqual([
      [8, 61],
      [16, 72],
      [24, 87],
      [28, 91],
      [36, 97],
      [44, 107],
      [52, 132],
      [60, 143],
    ])
  })

  it('el mínimo de jubilados es el 77 % del tramo de 8 km, como dice la resolución', () => {
    expect(SUBURBANO_JUBILADOS_MINIMO).toBe(
      Math.round(SUBURBANO_FUERA_DE_MONTEVIDEO[0]!.precio * 0.77)
    )
    // El viaje «protección» encarece usar un suburbano dentro de Montevideo, pero menos que cruzar.
    expect(SUBURBANO_PROTECCION).toBeLessThan(SUBURBANO_ANILLOS[0]!.precio)
  })
})

describe('el boleto TUS', () => {
  it('transcribe los tres valores publicados y no deriva la devolución', () => {
    expect(TARIFAS_TUS).toHaveLength(5)
    const metropolitano = TARIFAS_TUS.find(t => t.id === 'metropolitano-saliente')!
    // El caso que justifica no calcular: $80 − $59 = $21 cierra, pero la fuente publica los tres
    // y es lo que se muestra. Si algún día no cerraran, la página debe seguir diciendo lo publicado.
    expect(metropolitano.valorABordo).toBe(80)
    expect(metropolitano.valorTus).toBe(59)
    expect(metropolitano.devolucion).toBe(21)
  })

  it('la devolución del 1 hora es la misma que se confirmó para 2027', () => {
    expect(TARIFAS_TUS.find(t => t.id === 'una-hora')!.devolucion).toBe(DEVOLUCION_TUS)
    expect(DEVOLUCION_FRECUENTE + DEVOLUCION_TUS).toBe(18)
  })

  it('cobra menos al beneficiario que el valor a bordo, en todos los renglones', () => {
    for (const t of TARIFAS_TUS) {
      expect(t.valorTus).toBeLessThan(t.valorABordo)
      expect(t.devolucion).toBeGreaterThan(0)
    }
  })

  it('usa los mismos ids que la tabla general donde el boleto es el mismo', () => {
    const conTarjeta = new Map(TABLA_2026.conTarjeta.map(t => [t.id, t.precio]))
    for (const t of TARIFAS_TUS) {
      const general = conTarjeta.get(t.id)
      if (general === undefined) continue
      // El "valor a bordo" del TUS es la tarifa electrónica general de 2026, la única tabla TUS
      // publicada: si se despegan, una de las dos transcripciones quedó vieja.
      expect(t.valorABordo).toBe(general)
    }
  })
})

describe('sobrepreciosEfectivo', () => {
  const sobreprecios = sobrepreciosEfectivo(TABLA_2026)

  it('compara sólo los boletos que existen en las dos tablas', () => {
    expect(sobreprecios).toHaveLength(TABLA_2026.enEfectivo.length)
    expect(sobreprecios.map(s => s.id)).not.toContain('estudiante-a')
  })

  it('mide el sobreprecio con los dos números publicados', () => {
    const unaHora = sobreprecios.find(s => s.id === 'una-hora')!
    expect(unaHora.conTarjeta).toBe(52)
    expect(unaHora.enEfectivo).toBe(64)
    expect(unaHora.diferencia).toBe(12)
    expect(unaHora.ratio).toBeCloseTo(12 / 52, 10)
  })

  it('reconoce el único boleto que cuesta lo mismo de las dos formas', () => {
    const metropolitana = sobreprecios.find(s => s.id === 'combinacion-metropolitana')!
    expect(metropolitana.diferencia).toBe(0)
    expect(metropolitana.ratio).toBe(0)
    // Y por eso queda último: el orden es por sobreprecio relativo descendente.
    expect(sobreprecios[sobreprecios.length - 1]!.id).toBe('combinacion-metropolitana')
  })

  it('ordena de mayor a menor sobreprecio relativo, con desempate estable', () => {
    for (let i = 1; i < sobreprecios.length; i++) {
      const prev = sobreprecios[i - 1]!
      const curr = sobreprecios[i]!
      expect(prev.ratio).toBeGreaterThanOrEqual(curr.ratio)
      if (prev.ratio === curr.ratio) expect(prev.id < curr.id).toBe(true)
    }
  })

  it('nunca devuelve un sobreprecio negativo', () => {
    for (const s of sobreprecios) expect(s.diferencia).toBeGreaterThanOrEqual(0)
  })
})

describe('costoMensual', () => {
  it('usa el supuesto declarado: ida y vuelta, veintidós días', () => {
    expect(VIAJES_POR_DIA).toBe(2)
    expect(DIAS_POR_MES).toBe(22)
    expect(costoMensual(52)).toBe(2288)
    expect(costoMensual(64)).toBe(2816)
  })

  it('acepta otros supuestos y redondea a centésimos', () => {
    expect(costoMensual(52, 1, 20)).toBe(1040)
    expect(costoMensual(28.5, 2, 22)).toBe(1254)
    expect(costoMensual(46.8, 2, 21)).toBe(1965.6)
  })
})

describe('las condiciones publicadas junto a la tabla', () => {
  it('conserva la devolución al usuario frecuente y el mínimo de recarga', () => {
    expect(DEVOLUCION_FRECUENTE).toBe(2)
    expect(RECARGA_MINIMA).toBe(100)
  })

  it('describe el costo de la tarjeta en viajes, que es como lo publica la Intendencia', () => {
    expect(COSTO_TARJETAS.corriente[0]!.costo).toBe('Gratuita')
    expect(COSTO_TARJETAS.especiales).toHaveLength(4)
    for (const fila of COSTO_TARJETAS.especiales) {
      expect(fila.costo).toMatch(/viaje/)
    }
  })

  it('deja a la vista que la fuente enumera dos conjuntos de líneas diferenciales', () => {
    expect(DIFERENCIAL_DISCREPANCIA.conTarjeta).not.toBe(DIFERENCIAL_DISCREPANCIA.enEfectivo)
    for (const linea of DIFERENCIAL_DISCREPANCIA.soloEnEfectivo) {
      expect(DIFERENCIAL_DISCREPANCIA.enEfectivo).toContain(linea.replace('D ', ''))
      expect(DIFERENCIAL_DISCREPANCIA.conTarjeta).not.toContain(` ${linea.replace('D ', '')},`)
    }
  })
})

describe('la procedencia', () => {
  it('fecha la verificación después de la última tarifa publicada en la fuente', () => {
    expect(BOLETO_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    // El aviso del ajuste de 2027 es del 30/12/2026: una lectura anterior no pudo verlo.
    expect(BOLETO_VERIFIED_AT > '2026-12-30').toBe(true)
  })

  it('cita sólo fuentes oficiales de la Intendencia, con URL', () => {
    expect(BOLETO_SOURCES.length).toBeGreaterThan(0)
    for (const source of BOLETO_SOURCES) {
      expect(source.label.length).toBeGreaterThan(10)
      expect(source.url).toMatch(/^https:\/\/([a-z.]+\.)?montevideo\.gub\.uy\//)
    }
    expect(BOLETO_SOURCES.some(s => s.url === BOLETO_SOURCE_URL)).toBe(true)
  })
})

describe('el buscador del sitio', () => {
  it('encuentra la página por «boleto suburbano»', () => {
    const nav = readFileSync(resolve(__dirname, '../../utils/siteNav.ts'), 'utf8')
    const entry = nav.slice(nav.indexOf("to: '/precio-del-boleto-montevideo'"))
    expect(entry.slice(0, entry.indexOf('],'))).toContain("'boleto suburbano'")
  })
})

it('la cuenta de 44 boletos conserva los centésimos del precio por viaje', () => {
  const page = readFileSync(
    resolve(__dirname, '../../pages/vivir-con-25000-pesos-uruguay.vue'),
    'utf8'
  )
  expect(page).toContain('uyuConCent(BOLETO_STM.conTarjeta)')
  expect(page).toContain('uyuConCent(SMN_HORA)')
  expect(page).toMatch(/const uyuConCent[^;]{0,150}maximumFractionDigits: 3/)
  expect(page).not.toContain('uyu(BOLETO_STM.conTarjeta)')
})
