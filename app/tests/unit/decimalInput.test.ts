/**
 * 21/12/2026, medido en producción en /herramientas/calculadora-impuestos-importacion: teclear
 * «12.05» en un campo `type="number" step="any"` dejaba 125 y «1.050» dejaba 150. Con
 * `v-model.number`, al llegar a «12.0» el modelo pasa a 12 y Vue reescribe «12» en el campo. Y el
 * navegador lee «1.000» como uno. `DecimalField` guarda el texto y emite lo que lee este archivo.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { formatDecimalInput, parseDecimalInput, sameDecimal } from '~/utils/decimalInput'

describe('parseDecimalInput en un monto', () => {
  it('reconoce el punto decimal después de los miles con coma solo en montos', () => {
    expect(parseDecimalInput('US$ 1,234.56', true)).toBe(1234.56)
    expect(parseDecimalInput('1,000,000.50', true)).toBe(1000000.5)
    expect(parseDecimalInput('-1,234.56', true)).toBe(-1234.56)
    expect(parseDecimalInput('1,234.56', false)).toBeNull()
    expect(parseDecimalInput('1,234', true)).toBe(1.234)
    expect(parseDecimalInput('1..2,50', true)).toBeNull()
    expect(parseDecimalInput('12,34.56', true)).toBeNull()
  })

  it('lee los miles con punto', () => {
    expect(parseDecimalInput('1.000', true)).toBe(1000)
    expect(parseDecimalInput('15.000', true)).toBe(15000)
    expect(parseDecimalInput('1.000.000', true)).toBe(1000000)
    expect(parseDecimalInput('1.000,50', true)).toBe(1000.5)
  })
  it('deja los centavos como decimales', () => {
    expect(parseDecimalInput('12.05', true)).toBe(12.05)
    expect(parseDecimalInput('12,05', true)).toBe(12.05)
    expect(parseDecimalInput('0.125', true)).toBe(0.125)
  })
  it('cada paso del tecleo ya es el número que se ve', () => {
    const steps = ['1', '1.', '1.0', '1.05', '1.050'].map(s => parseDecimalInput(s, true))
    expect(steps).toEqual([1, 1, 1, 1.05, 1050])
  })
  it('lo pegado con moneda o espacios se lee', () => {
    expect(parseDecimalInput('US$ 1.500', true)).toBe(1500)
    expect(parseDecimalInput('1 000', true)).toBe(1000)
  })
  it('vacío o ilegible es null; el negativo vuelve como negativo', () => {
    expect(parseDecimalInput('', true)).toBeNull()
    expect(parseDecimalInput('   ', true)).toBeNull()
    expect(parseDecimalInput('abc', true)).toBeNull()
    expect(parseDecimalInput('1,000,000', true)).toBeNull()
    expect(parseDecimalInput(null, true)).toBeNull()
    expect(parseDecimalInput('-1', true)).toBe(-1)
  })
})

describe('parseDecimalInput en un porcentaje o un peso', () => {
  it('el punto y la coma son decimales', () => {
    expect(parseDecimalInput('12.125', false)).toBe(12.125)
    expect(parseDecimalInput('1.500', false)).toBe(1.5)
    expect(parseDecimalInput('2,5', false)).toBe(2.5)
    expect(parseDecimalInput('1.5,2', false)).toBeNull()
  })
})

describe('el campo no se reescribe mientras se teclea', () => {
  it('«12.0» ya es 12: el texto queda', () => {
    expect(sameDecimal(12, '12.0', true)).toBe(true)
    expect(sameDecimal(1000, '1.000', true)).toBe(true)
    expect(sameDecimal(null, '', true)).toBe(true)
    expect(sameDecimal('65000', '65.000', true)).toBe(true)
  })
  it('un valor de afuera sí lo reemplaza, y se vuelve a leer igual', () => {
    expect(sameDecimal(800, '150', true)).toBe(false)
    for (const n of [1.234, 1500, 0.5, 1000.5]) {
      expect(parseDecimalInput(formatDecimalInput(n, true), true)).toBe(n)
      expect(parseDecimalInput(formatDecimalInput(n, false), false)).toBe(n)
    }
    expect(formatDecimalInput(null, true)).toBe('')
    expect(formatDecimalInput('2000000', true)).toBe('2000000')
  })
})

const APP = resolve(__dirname, '../..')
function vueFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return vueFiles(path)
    return path.endsWith('.vue') ? [path] : []
  })
}

describe('ningún campo con decimales vuelve a ser type="number" con v-model.number', () => {
  it('step="any" sólo existe en DecimalField', () => {
    const found: string[] = []
    for (const file of [...vueFiles(join(APP, 'pages')), ...vueFiles(join(APP, 'components'))]) {
      const src = readFileSync(file, 'utf8')
      for (const match of src.matchAll(/<(?:VTextField|v-text-field)\b[^>]*>/g)) {
        if (!match[0].includes('step="any"')) continue
        const line = src.slice(0, match.index).split('\n').length
        found.push(`${relative(APP, file).replace(/\\/g, '/')}:${line}`)
      }
    }
    expect(found).toEqual([])
  })
})

describe('los montos de las calculadoras de sueldo y ahorro leen «45.000» como cuarenta y cinco mil', () => {
  // Un type="number" lee «45.000» como 45 y, según el navegador, pega la coma: «45000,50» daba
  // 4.500.050 en el aguinaldo (prueba en producción, 22/12/2026).
  const TOOLS = [
    'aguinaldo',
    'inflacion',
    'irpf',
    'iva',
    'licencia-y-salario-vacacional',
    'plazo-fijo',
    'prestamo',
    'subsidio-por-enfermedad',
    'sueldo-liquido',
  ]
  // 25/12/2026: en cuotas, «2.389,50» daba 238.950 y una tasa de 1.677.721.500 % anual.
  const PAGES = [
    ...TOOLS.map(tool => `herramientas/calculadora-${tool}`),
    'conviene-comprar-en-cuotas',
    'adelanto-de-efectivo-tarjeta-de-credito',
    'conviene-pagar-todo-con-credito-uruguay',
    'cuenta-remunerada-uruguay',
    // 27/12/2026: «45.000,50» de nominal daba 4.500.050 en el seguro de paro.
    'seguro-de-paro-uruguay',
    'salario-vacacional-uruguay',
    'embargo-de-sueldo-uruguay',
    'devolucion-fonasa-uruguay',
    // 29/12/2026: los mismos centavos, en otras tres cuentas de sueldo y jubilación.
    'herramientas/calculadora-propinas',
    'prestamos-para-jubilados-uruguay',
    'suplemento-solidario-bps',
  ]
  it.each(PAGES)('%s', path => {
    const page = readFileSync(resolve(__dirname, `../../pages/${path}.vue`), 'utf8')
    const money = /\bprefix="\$"|:prefix="money\.prefix"/
    const fields = page.match(/<(?:VTextField|DecimalField)\s[^>]*\/>/g) ?? []
    const [amounts, plain] = [
      fields.filter(f => money.test(f) && f.startsWith('<DecimalField')),
      fields.filter(f => money.test(f) && f.includes('type="number"')),
    ]
    expect(plain).toEqual([])
    expect(amounts.length).toBeGreaterThan(0)
    for (const field of amounts) expect(field).toMatch(/\sthousands\b/)
  })
})

// 26/12/2026, en producción a 390 px: «150000,50» quedaba en 15.000.050 y «800,5» en 8.005 (las
// tasas, con su `step`, sí leían la coma). Estos montos no llevan «$» delante (o lo ponen en la etiqueta), así que se nombran.
describe('montos y tasas de vivienda y tarjeta leen la coma', () => {
  const FIELDS: Record<string, { money: string[]; rates: string[] }> = {
    'comprar-o-alquilar-uruguay': {
      money: [
        'form.price',
        'form.downPayment',
        'form.closingCosts',
        'form.monthlyTaxes',
        'form.monthlyCommonFees',
        'form.monthlyMaintenance',
        'form.monthlyRent',
      ],
      rates: ['form.annualRatePct', 'form.altReturnPct'],
    },
    'conviene-pagar-todo-con-credito-uruguay': {
      money: ['ingreso'],
      rates: ['cardPct', 'gastroPct', 'lostDiscountPct', 'ratePct', 'feePct'],
    },
    'cuenta-remunerada-uruguay': {
      money: ['amount', 'avgBalance', 'sueldo', 'gastoMensual', 'startBalance'],
      rates: ['ratePct', 'feePct'],
    },
    'alquiler-ideal-uruguay': {
      money: [
        'draft.housingBudgetUyu',
        'person.incomeUyu',
        'draft.otherExpensesUyu',
        'draft.savingsUyu',
        'draft.transportUyu',
      ],
      rates: [],
    },
  }
  it.each(Object.entries(FIELDS))('%s', (path, { money, rates }) => {
    const page = readFileSync(resolve(__dirname, `../../pages/${path}.vue`), 'utf8')
    const fields = page.match(/<(?:VTextField|DecimalField)\s[^>]*\/>/g) ?? []
    for (const model of [...money, ...rates]) {
      const own = fields.filter(f => new RegExp(`v-model(?:\\.number)?="${model}"`).test(f))
      expect(own.length, model).toBeGreaterThan(0)
      for (const field of own) {
        expect(field, model).toMatch(/^<DecimalField/)
        expect(/\sthousands\b/.test(field), model).toBe(money.includes(model))
      }
    }
  })
})

// Sin type="number" el navegador ya no marca un monto fuera de rango (`:invalid`), y la búsqueda de
// alquiler ideal lleva al campo equivocado por esa marca. La prueba completa es rental-fit.spec.ts.
it('alquiler ideal marca el monto imposible y la búsqueda lo encuentra', () => {
  const page = readFileSync(resolve(__dirname, '../../pages/alquiler-ideal-uruguay.vue'), 'utf8')
  const fields = page.match(/<DecimalField\s[^>]*\/>/g) ?? []
  expect(fields.length).toBe(5)
  for (const field of fields) expect(field).toMatch(/:error="outOfRange\(/)
  expect(page).toContain("'input:invalid, .v-input--error input'")
})

it('la calculadora de spread lee «39,85»; con tres decimales es una cotización, no miles', () => {
  const page = readFileSync(
    resolve(__dirname, '../../pages/herramientas/calculadora-spread.vue'),
    'utf8'
  )
  const fields = page.match(/<DecimalField\s[^>]*\/>/g) ?? []
  expect(fields).toHaveLength(2)
  for (const field of fields) expect(field).not.toMatch(/\sthousands\b/)
  expect(page).not.toContain('type="number"')
  expect(parseDecimalInput('39,85', false)).toBe(39.85)
  expect(parseDecimalInput('39.850', false)).toBe(39.85)
})
