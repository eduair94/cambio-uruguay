import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  LATEST_RENT_ADJUSTMENT,
  RENT_ADJUSTMENT_MONTHS,
  RENT_ADJUSTMENT_PATH,
  RENT_ADJUSTMENT_VERIFIED_AT,
  adjustedRent,
  formatRentAdjustmentCoefficient,
  formatRentAdjustmentPercent,
  mergeRentAdjustments,
  nextMonth,
  parseImpoValues,
  parseRentInput,
  pendingRentAdjustment,
  publishedLate,
  rentAdjustmentDescription,
  rentAdjustmentFor,
  rentAdjustmentPercent,
  rentAdjustmentTitle,
} from '../../utils/rentAdjustment'
import { titleFits } from '../../utils/liveRateSeo'

const PAGE = readFileSync(
  join(__dirname, '..', '..', 'pages', 'coeficiente-de-reajuste-de-alquileres-uruguay.vue'),
  'utf8'
)

describe('la serie del coeficiente de reajuste de alquileres', () => {
  it('va del mes más nuevo al más viejo, sin huecos ni repetidos', () => {
    const meses = RENT_ADJUSTMENT_MONTHS.map(entry => entry.month)
    expect(meses).toEqual([...meses].sort().reverse())
    expect(new Set(meses).size).toBe(meses.length)
    for (let i = 1; i < meses.length; i++) expect(nextMonth(meses[i]!)).toBe(meses[i - 1])
    expect(meses.at(-1)).toBe('2025-01')
  })

  it('cada fila trae su decreto y la ficha de IMPO que la sostiene', () => {
    for (const entry of RENT_ADJUSTMENT_MONTHS) {
      // La forma del número de decreto de IMPO: `256/026`.
      expect(entry.decree, entry.month).toMatch(/^\d{1,3}\/0\d{2}$/)
      // La URL es la ficha del MISMO decreto, no una página genérica: si se despegan, una fila
      // quedaría citando el decreto de otro mes, que es el único error que acá no se puede ver a ojo.
      const [numero, anio] = entry.decree.split('/') as [string, string]
      expect(entry.decreeUrl, entry.month).toBe(
        `https://www.impo.com.uy/bases/decretos/${numero}-2${anio}`
      )
      // Ningún coeficiente plausible: por debajo de 1 el alquiler bajaría y por encima de 1,5 sería
      // un 50 % anual. Es una guarda de forma, no una afirmación sobre el mercado.
      expect(entry.coefficient, entry.month).toBeGreaterThan(1)
      expect(entry.coefficient, entry.month).toBeLessThan(1.5)
      expect(entry.label, entry.month).toMatch(/^[a-záéíóú]+ de \d{4}$/)
    }
  })

  it('el último es el primero de la lista', () => {
    expect(LATEST_RENT_ADJUSTMENT).toBe(RENT_ADJUSTMENT_MONTHS[0])
    expect(LATEST_RENT_ADJUSTMENT.month).toBe('2026-11')
    expect(LATEST_RENT_ADJUSTMENT.decree).toBe('299/026')
  })

  it('el día de la lectura es una fecha, no `new Date()`', () => {
    expect(RENT_ADJUSTMENT_VERIFIED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('la aritmética del reajuste', () => {
  it('el por ciento sale del coeficiente con dos decimales exactos', () => {
    expect(rentAdjustmentPercent(1.0468)).toBe(4.68)
    expect(rentAdjustmentPercent(1.0294)).toBe(2.94)
    expect(formatRentAdjustmentPercent(1.0468)).toBe('4,68 %')
    expect(formatRentAdjustmentCoefficient(1.0468)).toBe('1,0468')
    // 1,03 son 3,00 % y no «3 %»: los dos decimales son los del coeficiente, no un adorno.
    expect(formatRentAdjustmentPercent(1.03)).toBe('3,00 %')
  })

  it('el alquiler reajustado se redondea al peso', () => {
    expect(adjustedRent(20000, 1.0468)).toBe(20936)
    expect(adjustedRent(23500, 1.0468)).toBe(24600)
  })

  it('un alquiler que no es un monto no devuelve cero: devuelve nada', () => {
    for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
      expect(adjustedRent(bad, 1.0468)).toBeNull()
  })

  it('busca un mes de la serie y no inventa el que falta', () => {
    expect(rentAdjustmentFor('2026-01')?.decree).toBe('23/026')
    expect(rentAdjustmentFor('2026-13')).toBeNull()
  })
})

describe('el snippet sale de la serie', () => {
  it('nombra el mes, el aumento, el coeficiente y el decreto del último', () => {
    expect(rentAdjustmentTitle(LATEST_RENT_ADJUSTMENT)).toBe(
      'Reajuste de alquileres: noviembre, 4,87 %'
    )
    const description = rentAdjustmentDescription(RENT_ADJUSTMENT_MONTHS)
    for (const part of [
      'noviembre de 2026',
      '4,87 %',
      '1,0487',
      '299/026',
      'Diciembre, sin decreto',
    ])
      expect(description).toContain(part)
    expect(PAGE).toContain('const title = rentAdjustmentTitle(latest)')
    expect(PAGE).toContain('const description = rentAdjustmentDescription(series)')
  })

  it('entra en el SERP para cualquier mes, con y sin provisorio', () => {
    for (const name of ['enero', 'setiembre', 'noviembre', 'diciembre']) {
      const months = [
        {
          ...LATEST_RENT_ADJUSTMENT,
          month: name === 'noviembre' ? '2026-11' : '2027-09',
          label: `${name} de 2027`,
          coefficient: 1.1234,
        },
        ...RENT_ADJUSTMENT_MONTHS,
      ]
      expect(titleFits(rentAdjustmentTitle(months[0]!)), name).toBe(true)
      expect(rentAdjustmentDescription(months).length, name).toBeLessThanOrEqual(155)
    }
    expect(rentAdjustmentDescription(RENT_ADJUSTMENT_MONTHS).length).toBeLessThanOrEqual(155)
  })

  it('la canónica es la ruta del catálogo, absoluta', () => {
    expect(PAGE).toContain(
      'const canonicalUrl = `https://cambio-uruguay.com${RENT_ADJUSTMENT_PATH}`'
    )
    expect(RENT_ADJUSTMENT_PATH).toBe('/coeficiente-de-reajuste-de-alquileres-uruguay')
  })
})

/** La forma real de https://www.impo.com.uy/valores al 23/12/2026, con diciembre sin decreto. */
const row = (month: string, coefficient: string, decree: string) => `<TR>
 <td class="centrado"> ${month} </td><td class="centrado"> $ 1.948,97  </td><td class="centrado"> $    </td>
 <td class="centrado"> ${coefficient}  </td>
 <td class="centrado"> <a \nhref="http://www.impo.com.uy/x" >${decree}</a>  </td><td class="centrado">    </td>
</TR>`
const table = (year: number, rows: string) =>
  `<table class="table"><caption>\n AÑO ${year}\n</caption><tr><th> Mes </th></tr>${rows}</table>`

describe('los decretos que IMPO publica después', () => {
  const known = row('Octubre', '1,0468', '256/026') + row('Noviembre', '1,0487', '299/026')

  it('lee la tabla y saltea el mes sin decreto', () => {
    const live = parseImpoValues(table(2026, known + row('Diciembre', '', '')))
    expect(live.map(entry => [entry.month, entry.coefficient, entry.decree])).toEqual([
      ['2026-11', 1.0487, '299/026'],
      ['2026-10', 1.0468, '256/026'],
    ])
    expect(mergeRentAdjustments(live)).toEqual(RENT_ADJUSTMENT_MONTHS)
  })

  it('suma diciembre y enero cuando salen, y retira el provisorio', () => {
    const live = parseImpoValues(
      table(2027, row('Enero', '1,0510', '25/027')) +
        table(2026, known + row('Diciembre', '1,0504', '330/026'))
    )
    const months = mergeRentAdjustments(live)
    expect(months.slice(0, 3).map(entry => entry.month)).toEqual(['2027-01', '2026-12', '2026-11'])
    expect(months[0]!.decreeUrl).toBe('https://www.impo.com.uy/bases/decretos/25-2027')
    expect(pendingRentAdjustment(RENT_ADJUSTMENT_MONTHS)?.coefficient).toBe(1.0504)
    expect(pendingRentAdjustment(months)).toBeNull()
  })

  it('ante una tabla rara manda el catálogo', () => {
    for (const html of [
      '',
      '<html>Acceso no válido</html>',
      table(2026, row('Diciembre', '1,0504', '330/026')),
      table(2026, row('Noviembre', '1,0847', '299/026') + row('Diciembre', '1,0504', '330/026')),
      table(2026, known + row('Diciembre', '1,5040', '330/026')),
      table(2027, row('Febrero', '1,0504', '50/027')) + table(2026, known),
    ])
      expect(mergeRentAdjustments(parseImpoValues(html))).toEqual(RENT_ADJUSTMENT_MONTHS)
  })

  it('doce de los 23 decretos salieron con el mes terminado', () => {
    expect(publishedLate(RENT_ADJUSTMENT_MONTHS)).toEqual({ late: 12, total: 23 })
  })
})

describe('el alquiler como lo escribe la gente', () => {
  it.each([
    ['25000', 25000],
    ['25.000', 25000],
    ['25 000', 25000],
    ['25.000,50', 25000.5],
    ['25000,5', 25000.5],
    ['$ 25.000', 25000],
    ['$25.000', 25000],
    ['$U 25.000', 25000],
    ['UYU 25.000', 25000],
    ['25.000 pesos', 25000],
    ['25 mil', 25000],
    ['25mil', 25000],
    ['25,5 mil', 25500],
    ['25 mil pesos', 25000],
    ['1.250.000', 1250000],
    ['  32500  ', 32500],
    [25000, 25000],
    ['', 0],
    [null, 0],
    [undefined, 0],
    ['0', 0],
    ['-25000', 0],
    ['1e5', 0],
    ['US$ 500', 0],
    ['U$S 500', 0],
    ['500 usd', 0],
    ['500 dólares', 0],
    ['abc', 0],
    ['.', 0],
    ['1.2.3', 0],
  ])('%s → %s', (raw, expected) => {
    expect(parseRentInput(raw)).toBe(expected)
  })
})
