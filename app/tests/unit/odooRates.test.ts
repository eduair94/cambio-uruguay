import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import {
  ODOO_API_URL,
  ODOO_ZIP_PATH,
  odooOfficialQuote,
  odooOrigins,
  odooQuote,
  odooRate,
  originLabel,
} from '../../utils/odooRates'

const APP = join(__dirname, '..', '..')
const SRC = join(APP, 'integrations', 'odoo')
const read = (...p: string[]) => readFileSync(join(SRC, ...p), 'utf8')

const ROWS = [
  { origin: 'brou', code: 'USD', type: 'EBROU', buy: 39.9, sell: 41.4 },
  { origin: 'brou', code: 'USD', type: '', buy: 39.4, sell: 41.9 },
  { origin: 'brou', code: 'EUR', type: '', buy: 42.21, sell: 46.94 },
  { origin: 'la_favorita', code: 'USD', type: 'INTERBANCARIO', buy: 40.6, sell: 40.6 },
  { origin: 'la_favorita', code: 'USD', type: '', buy: 39.8, sell: 41.6 },
  { origin: 'cambio_aguerrebere', code: 'USD', type: '', buy: 39.7, sell: 41.5 },
  { origin: 'bcu', code: 'UI', type: '', buy: 6.72, sell: 6.72 },
]

describe('odooQuote / odooRate', () => {
  it('lee la fila sin tipo especial, igual que el módulo', () => {
    // Ni eBROU ni el interbancario de una casa: el módulo filtra `not row.get("type")`.
    expect(odooQuote(ROWS, 'brou', 'USD', 'sell')).toBe(41.9)
    expect(odooQuote(ROWS, 'brou', 'USD', 'buy')).toBe(39.4)
    expect(odooQuote(ROWS, 'la_favorita', 'USD', 'sell')).toBe(41.6)
    expect(odooQuote(ROWS, 'brou', 'BRL', 'sell')).toBeNull()
  })

  it('guarda unidades de moneda por un peso (1 / cotización)', () => {
    expect(odooRate(41.9)).toBeCloseTo(0.02386634844868735, 15)
  })

  it('lista las casas con dólar, BROU primero, sin el BCU', () => {
    expect(odooOrigins(ROWS)).toEqual(['brou', 'cambio_aguerrebere', 'la_favorita'])
    expect(originLabel('brou')).toBe('BROU')
    expect(originLabel('cambio_aguerrebere')).toBe('Cambio Aguerrebere')
  })
})

describe('odooOfficialQuote', () => {
  const OFFICIAL = [
    { code: 'USD', type: 'BILLETE', day: '2026-11-27', buy: 40.613, sell: 40.613, primary: true },
    { code: 'USD', type: 'CABLE', day: '2026-11-27', buy: 40.6, sell: 40.6, primary: false },
    { code: 'EUR', type: '', day: '2026-11-27', buy: 44.398132, sell: 44.398132, primary: true },
  ]
  it('toma la fila primaria (el billete) con el día que publica el BCU', () => {
    expect(odooOfficialQuote(OFFICIAL, 'USD')).toEqual({ pesos: 40.613, day: '2026-11-27' })
    expect(odooOfficialQuote(OFFICIAL, 'BRL')).toBeNull()
  })
})

describe('módulo y script de integrations/odoo', () => {
  const currency = read('cambio_uruguay_rates', 'models', 'res_currency.py')
  const script = read('actualizar_tipos_odoo.py')
  const manifest = read('cambio_uruguay_rates', '__manifest__.py')
  const init = read('cambio_uruguay_rates', '__init__.py')
  const cron = read('cambio_uruguay_rates', 'data', 'ir_cron.xml')

  it('leen la misma API, con User-Agent propio (urllib a secas recibe 403 del WAF)', () => {
    for (const code of [currency, script]) {
      expect(code).toContain(ODOO_API_URL)
      expect(code).toContain('"User-Agent"')
      expect(code).toContain('1.0 / pesos')
      expect(code).toContain('not r') // descarta filas con `type` (eBROU, interbancario)
    }
  })

  it('por defecto la oficial del BCU, de GET /official-rates, con el día que publica', () => {
    expect(currency).toMatch(/^ORIGIN = "bcu"$/m)
    expect(script).toContain('os.environ.get("ORIGIN", "bcu")')
    for (const code of [currency, script]) {
      expect(code).toContain('"official-rates"')
      expect(code).toContain('get("primary")')
      expect(code).toContain('["day"]')
    }
  })

  it('multiempresa: cada compañía en pesos recibe su tasa y nada más se toca', () => {
    // Medido el 29/11/2026 con tres compañías (dos en UYU, una en USD) y una tasa global: la primera
    // versión del script buscaba la tasa sin compañía y creaba en la compañía ACTIVA del usuario de
    // la API, así que con la activa en dólares escribía 1/41,9 como tasa del USD de una compañía en
    // USD y no tocaba las dos en pesos.
    expect(currency).toContain(
      'self.env["res.company"].sudo().search([("currency_id.name", "=", "UYU")])'
    )
    expect(currency).toContain('("company_id", "=", company.id)')
    expect(script).toContain('["currency_id.name", "=", "UYU"]')
    expect(script).toContain('["company_id", "=", company["id"]]')
    expect(script).toContain('company_id=company["id"]')
    expect(script).toContain('"allowed_company_ids"')
  })

  it('la tasa queda fechada en Uruguay, no en UTC', () => {
    // El usuario del cron no suele tener zona: después de las 21:00 la fecha de UTC es mañana.
    expect(currency).toContain('tz="America/Montevideo"')
    expect(script).toContain('timedelta(hours=-3)')
  })

  it('el cron queda diario y sin límite de llamadas en Odoo 16/17', () => {
    // Hasta la 17 un ir.cron nuevo nace con numbercall = 1 y se apaga tras la primera corrida
    // (medido el 29/11/2026); en la 18 el campo no existe, así que no puede ir en el XML.
    expect(cron).not.toContain('numbercall')
    expect(cron).toContain('model._cambio_uruguay_update_rates()')
    expect(manifest).toContain('"post_init_hook": "post_init_hook"')
    expect(init).toMatch(/def post_init_hook\(/)
    expect(init).toContain('numbercall = -1')
    expect(manifest).toContain('"license": "LGPL-3"')
  })

  it('el zip descargable tiene exactamente los archivos fuente', () => {
    const zip = unzipSync(new Uint8Array(readFileSync(join(APP, 'public', ODOO_ZIP_PATH))))
    const walk = (dir: string): string[] =>
      readdirSync(dir)
        .filter(name => name !== '__pycache__')
        .flatMap(name =>
          statSync(join(dir, name)).isDirectory() ? walk(join(dir, name)) : [join(dir, name)]
        )
    const sources = walk(join(SRC, 'cambio_uruguay_rates'))
    expect(Object.keys(zip).sort()).toEqual(
      sources.map(f => relative(SRC, f).split(sep).join('/')).sort()
    )
    for (const file of sources) {
      const name = relative(SRC, file).split(sep).join('/')
      // Si falla: `node scripts/pack-odoo-module.mjs` después de tocar el módulo.
      expect(new TextDecoder().decode(zip[name]), name).toBe(readFileSync(file, 'utf8'))
    }
  })
})
