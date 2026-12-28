import { describe, expect, it } from 'vitest'
import { RUBROS } from '../../../classes/negocios/rubros'
import { contentPageIssues } from '../../utils/contentPage'
import {
  compareDentalQuote as compareQuote,
  DENTAL_CLINICS,
  DENTAL_MIN_REPORTS,
  DENTAL_PRICES_PAGE,
  DENTAL_TICKETS,
  DENTAL_TREATMENTS,
  dentalAmountIsPlausible,
  dentalBudget,
  dentalClinicRange as clinicRange,
  dentalClinicRows,
  dentalFaqs,
  dentalGap,
  dentalMoney,
  dentalPriceId,
  dentalReportMonths,
  dentalReportsOf,
  dentalReportSummary,
  dentalTicketTotal,
  dentalTreatment,
  DENTAL_TICKET_IVA,
  DENTAL_TICKET_MONTH,
  MSP_PAGE_URL,
  type DentalCheck,
  type DentalLivePrice,
  type DentalQuoteRow,
  type DentalReport,
  type DentalTreatment,
} from '../../utils/dentalPrices'
import { MUTUALISTA_COST_SOURCE, MUTUALISTA_COSTS } from '../../utils/mutualistaCosts'
import { mutualistaDisplayName, mutualistaPageSlugs } from '../../utils/mutualistaPages'

const TODAY = '2026-12-27'
/** Lo publicado hoy sin nada del directorio. */
const { regular: PUBLISHED } = dentalClinicRows(TODAY)
const compareDentalQuote = (row: DentalQuoteRow) => compareQuote(row, PUBLISHED)
const dentalClinicRange = (treatment: DentalTreatment) => clinicRange(treatment, PUBLISHED)
const plain = (text: string) => text.replaceAll('\u00A0', ' ')
const PRICES = DENTAL_TREATMENTS.flatMap(treatment =>
  treatment.clinics.map(price => ({ treatment, price }))
)

/** Leídas y descartadas: sin dentista identificado, un foro, vencidas o de antes de mediados de 2025. */
const EXCLUDED = [
  'brackets.com.uy',
  'dentistas.uy',
  'cuantomecuesta',
  'reddit.com',
  'asse.com.uy',
  'implantesyortodoncia.com.uy',
]

describe('los datos', () => {
  it('cada precio tiene la página de donde sale, la fecha en que se leyó y una clínica con dirección', () => {
    expect(PRICES.length).toBeGreaterThan(20)
    for (const { treatment, price } of PRICES) {
      const clinic = DENTAL_CLINICS[price.clinic]
      const which = `${treatment.key} en ${clinic.name}`
      expect(price.url, which).toMatch(/^https:\/\/\S+$/)
      expect(price.url.startsWith(clinic.site), which).toBe(true)
      expect(price.readAt, which).toMatch(/^2026-12-\d{2}$/)
      expect(clinic.address, which).toMatch(/\d/)
      expect(clinic.city, which).toBeTruthy()
      if (price.updated) expect(price.updated >= '2025-07', which).toBe(true)
      if (price.until) expect(price.until >= price.readAt, which).toBe(true)
    }
  })

  it('no vuelve ninguna fuente descartada', () => {
    const everything = JSON.stringify([DENTAL_TREATMENTS, DENTAL_CLINICS, DENTAL_PRICES_PAGE])
    for (const source of EXCLUDED) expect(everything).not.toContain(source)
  })

  it('las fuentes de la página nombran a todas las clínicas usadas y a ninguna otra', () => {
    const used = new Set(PRICES.map(({ price }) => DENTAL_CLINICS[price.clinic].site))
    expect(new Set(Object.values(DENTAL_CLINICS).map(({ site }) => site))).toEqual(used)
    const urls = DENTAL_PRICES_PAGE.sources.map(({ url }) => url)
    for (const site of used) expect(urls).toContain(site)
  })

  it('las claves son los servicios del directorio de dentistas, con su misma banda', () => {
    const services = RUBROS.find(({ key }) => key === 'dentistas')!.services
    const byKey = new Map(services.map(service => [service.key, service]))
    expect(new Set(DENTAL_TREATMENTS.map(({ key }) => key)).size).toBe(DENTAL_TREATMENTS.length)
    for (const { key, service, band } of DENTAL_TREATMENTS) {
      expect(byKey.has(service), key).toBe(true)
      // El control de los brackets es una cuota: lleva la banda de las cuotas.
      const owner = byKey.get(key === 'brackets-control' ? 'plan' : service)!
      expect(band, key).toEqual(owner.band)
    }
    // Todos los servicios con precio tienen su tratamiento.
    const covered = new Set(DENTAL_TREATMENTS.map(({ service }) => service))
    expect(services.map(({ key }) => key).filter(key => !covered.has(key))).toEqual([])
  })

  it('todo precio publicado entra en la banda que se le exige a un lector', () => {
    for (const { treatment, price } of PRICES)
      expect(
        dentalAmountIsPlausible(treatment, price.amount, treatment.currency),
        `${treatment.key} ${price.amount}`
      ).toBe(true)
    for (const treatment of DENTAL_TREATMENTS)
      for (const amount of [treatment.aou?.amount, treatment.faculty?.amount])
        if (amount && amount >= 425)
          expect(
            dentalAmountIsPlausible(treatment, amount, treatment.currency),
            `${treatment.key} ${amount}`
          ).toBe(true)
  })

  it('gratis puede ser una consulta, no un tratamiento', () => {
    expect(dentalAmountIsPlausible(dentalTreatment('consulta')!, 0, 'UYU')).toBe(true)
    expect(dentalAmountIsPlausible(dentalTreatment('consulta')!, 50, 'UYU')).toBe(false)
    expect(dentalAmountIsPlausible(dentalTreatment('limpieza')!, 0, 'UYU')).toBe(false)
  })

  it('la AOU y la Facultad van con sus cifras de la lista, nunca un promedio', () => {
    expect(dentalTreatment('consulta')!.aou!.amount).toBe(1235)
    expect(dentalTreatment('limpieza')!.aou!.amount).toBe(2853)
    expect(dentalTreatment('conducto-muela')!.aou!.amount).toBe(15191)
    expect(dentalTreatment('conducto-una-raiz')!.faculty!.amount).toBe(1227)
    expect(dentalTreatment('protesis-cromo')!.faculty!.amount).toBe(5621 + 2915)
    // Lo que la AOU nombra y deja sin precio no se inventa.
    for (const key of ['corona', 'placa', 'blanqueamiento-casa', 'blanqueamiento-consultorio'])
      expect(dentalTreatment(key)!.aou, key).toBeNull()
  })

  it('la página pasa el contrato de las páginas de contenido', () => {
    expect(contentPageIssues(DENTAL_PRICES_PAGE)).toEqual([])
  })
})

describe('el ticket de la mutualista', () => {
  it('son las 34 instituciones de la planilla, con el nombre y el mes que usa el resto del sitio', () => {
    expect(DENTAL_TICKETS.map(({ id }) => id).sort()).toEqual([...mutualistaPageSlugs()].sort())
    for (const { id, name } of DENTAL_TICKETS)
      expect(name).toBe(
        mutualistaDisplayName(MUTUALISTA_COSTS.find(institution => institution.id === id)!.name)
      )
    expect(DENTAL_TICKET_MONTH).toBe(MUTUALISTA_COST_SOURCE.effectiveFrom)
    expect(DENTAL_TICKET_IVA).toBe(MUTUALISTA_COST_SOURCE.ivaRate)
    expect(MSP_PAGE_URL).toBe(MUTUALISTA_COST_SOURCE.pageUrl)
  })

  it('con IVA da lo mismo que publican las mutualistas que muestran su ticket', () => {
    const total = (id: string) => dentalTicketTotal(DENTAL_TICKETS.find(row => row.id === id)!)
    expect(total('a-espanola')).toBe(860)
    expect(total('casmu')).toBe(794)
    expect(total('caamepa')).toBe(907)
    expect(total('h-evangelico')).toBe(560)
    expect(total('ccou')).toBe(0)
    expect(Math.max(...DENTAL_TICKETS.map(dentalTicketTotal))).toBe(968)
  })

  it('un ticket de $ 0 es gratis también por FONASA', () => {
    for (const { net, fonasa, id } of DENTAL_TICKETS) if (!net) expect(fonasa, id).toBe('gratis')
  })
})

describe('el rango de las clínicas', () => {
  it('deja afuera las promociones y los precios por maxilar o por sesión', () => {
    expect(dentalClinicRange(dentalTreatment('limpieza')!)).toEqual({
      min: 1200,
      max: 2500,
      count: 7,
      from: false,
    })
    expect(dentalClinicRange(dentalTreatment('blanqueamiento-consultorio')!)).toMatchObject({
      min: 6500,
      max: 8500,
    })
    expect(dentalClinicRange(dentalTreatment('implante-corona')!)).toEqual({
      min: 48000,
      max: 58500,
      count: 3,
      from: true,
    })
    expect(dentalClinicRange(dentalTreatment('carillas')!)).toMatchObject({ count: 1 })
  })

  it('una promoción con fecha desaparece cuando termina', () => {
    const names = (today: string) => dentalClinicRows(today).promos.map(({ name }) => name)
    expect(names('2026-12-31')).not.toContain('Espacio Dental')
    expect(names('2027-01-31')).toContain('Espacio Dental')
    expect(names('2027-02-01')).not.toContain('Espacio Dental')
    const { regular } = dentalClinicRows(TODAY)
    expect(regular.some(({ kind }) => kind === 'promo')).toBe(false)
  })
})

describe('los precios se mantienen al día', () => {
  const PUNTO = 'https://www.puntoodontologico.com/precios/'
  const live = (over: Partial<DentalLivePrice> = {}): DentalLivePrice => ({
    service: 'limpieza',
    treatment: 'limpieza',
    label: 'Limpieza con ultrasonido',
    amount: 1_900,
    currency: 'UYU',
    kind: 'precio',
    url: PUNTO,
    readAt: '2027-01-10',
    name: 'Punto Odontológico Cordón',
    address: 'Guayabos 1753',
    city: 'Montevideo',
    ficha: '/negocios-uruguay/dentistas/local/punto-odontologico-cordon',
    ...over,
  })
  const check = (over: Partial<DentalCheck> = {}): DentalCheck => ({
    id: dentalPriceId('limpieza', { clinic: 'punto', amount: 1_700 }),
    askedAt: '2027-01-15',
    okAt: '2027-01-15',
    misses: 0,
    ...over,
  })
  const rows = (today: string, prices: DentalLivePrice[] = [], checks: DentalCheck[] = []) =>
    dentalClinicRows(today, { live: prices, checks })
  const cleaning = (today: string, prices?: DentalLivePrice[], checks?: DentalCheck[]) =>
    rows(today, prices, checks).regular.filter(
      ({ service, host }) => service === 'limpieza' && host === 'puntoodontologico.com'
    )

  it('el precio que leyó el directorio reemplaza al cargado a mano, con su fecha y su ficha', () => {
    expect(cleaning('2027-01-20', [live()])).toMatchObject([
      {
        amount: 1_900,
        seenAt: '2027-01-10',
        name: 'Punto Odontológico',
        ficha: expect.stringContaining('/local/punto-odontologico-cordon'),
      },
    ])
    const { regular } = rows('2027-01-20', [live({ amount: 9_000 })])
    expect(clinicRange(dentalTreatment('limpieza')!, regular)).toMatchObject({
      min: 1_200,
      max: 9_000,
      count: 7,
    })
  })

  it('un precio del directorio más viejo que el nuestro no lo tapa', () => {
    const old = live({ readAt: '2026-12-20' })
    expect(cleaning('2027-01-20', [old])).toMatchObject([{ amount: 1_700 }])
    // La revisión semanal lo volvió a ver después de que el directorio leyera otro.
    expect(cleaning('2027-01-20', [live()], [check()])).toMatchObject([{ amount: 1_700 }])
    const before = check({ askedAt: '2027-01-08', okAt: '2027-01-08' })
    expect(cleaning('2027-01-20', [live()], [before])).toMatchObject([{ amount: 1_900 }])
  })

  it('una consulta de niños leída como consulta confirma la nuestra y no suma otra fila', () => {
    const { regular } = rows('2027-01-20', [
      live({
        service: 'consulta',
        treatment: 'ninos',
        amount: 1_800,
        url: 'https://www.cadosalto.uy/consulta',
      }),
    ])
    const own = regular.filter(({ host }) => host === 'cadosalto.uy')
    expect(own.filter(({ amount }) => amount === 1_800)).toMatchObject([
      { key: 'ninos', seenAt: '2027-01-10' },
    ])
    expect(own.filter(({ key }) => key === 'consulta')).toMatchObject([{ amount: 1_200 }])
  })

  it('una promoción cargada a mano que terminó no vuelve por el directorio', () => {
    const again = live({
      service: 'protesis',
      treatment: 'protesis-parcial',
      amount: 2_990,
      kind: 'promo',
      url: 'https://espaciodental.uy/',
    })
    const amounts = (today: string) =>
      rows(today, [{ ...again, readAt: '2027-01-30' }]).promos.map(({ amount }) => amount)
    expect(amounts('2027-01-31').filter(amount => amount === 2_990)).toHaveLength(1)
    expect(amounts('2027-02-01')).not.toContain(2_990)
  })

  it('si leyó el mismo monto lo confirma: queda una fila, con lo que ya sabíamos', () => {
    // Aunque el directorio no sepa decir qué tratamiento es.
    const same = live({ amount: 1_700, treatment: null, kind: 'parte' })
    expect(cleaning('2027-01-20', [same])).toMatchObject([
      { amount: 1_700, kind: 'precio', seenAt: '2027-01-10', note: expect.stringMatching(/Sarro/) },
    ])
  })

  it('una parte del trabajo no reemplaza al precio entero, y sola se muestra sin entrar al rango', () => {
    const part = live({ kind: 'parte', amount: 900 })
    expect(cleaning('2027-01-20', [part])).toMatchObject([{ amount: 1_700 }])
    const other = { ...part, url: 'https://otra.uy/', name: 'Otra' }
    const { regular } = rows('2027-01-20', [other])
    expect(regular).toContainEqual(expect.objectContaining({ name: 'Otra', kind: 'parte' }))
    expect(clinicRange(dentalTreatment('limpieza')!, regular)).toMatchObject({ min: 1_200 })
  })

  it('una promoción del directorio va con las promociones', () => {
    const { regular, promos } = rows('2027-01-20', [live({ kind: 'promo', amount: 990 })])
    expect(promos.some(({ amount }) => amount === 990)).toBe(true)
    expect(regular.some(({ amount }) => amount === 990)).toBe(false)
  })

  it('un trabajo que no se reconoce sale con el nombre que le da la clínica y no se compara', () => {
    const odd = live({ treatment: null, label: 'Limpieza profunda', url: 'https://otra.uy/' })
    expect(rows('2027-01-20', [odd]).regular).toContainEqual(
      expect.objectContaining({ key: null, treatment: 'Limpieza profunda' })
    )
  })

  it('sale de la página cuando faltó en dos revisiones seguidas, no en una', () => {
    const okAt = '2027-01-01'
    expect(cleaning('2027-01-20', [], [check({ okAt, misses: 1 })])).toHaveLength(1)
    const gone = check({ okAt, misses: 2 })
    expect(cleaning('2027-01-20', [], [gone])).toEqual([])
    // Una lectura de esa misma página anterior a la revisión no lo revive; una posterior, sí.
    const { url } = dentalTreatment('limpieza')!.clinics.find(({ clinic }) => clinic === 'punto')!
    const same = live({ amount: 1_700, url })
    expect(cleaning('2027-01-20', [same], [gone])).toEqual([])
    // En otra página de la clínica sigue escrito.
    expect(cleaning('2027-01-20', [live({ amount: 1_700 })], [gone])).toHaveLength(1)
    expect(cleaning('2027-01-20', [{ ...same, readAt: '2027-01-18' }], [gone])).toHaveLength(1)
  })

  it('a los 100 días sin verlo vence, lo haya cargado quien lo haya cargado', () => {
    // Cargado el 27 de diciembre: el día 100 es el 6 de abril.
    expect(cleaning('2027-04-06')).toHaveLength(1)
    expect(cleaning('2027-04-07')).toEqual([])
    expect(cleaning('2027-04-07', [], [check()])).toMatchObject([{ seenAt: '2027-01-15' }])
    // Una página que no contesta deja la fecha donde estaba.
    expect(cleaning('2027-04-26', [], [check({ askedAt: '2027-04-23' })])).toEqual([])
    expect(cleaning('2027-04-21', [live()])).toEqual([])
    const { regular, promos } = rows('2028-01-01')
    expect([...regular, ...promos]).toEqual([])
    expect(clinicRange(dentalTreatment('limpieza')!, regular)).toBeNull()
    expect(compareQuote({ treatment: 'limpieza', amount: 1, currency: 'UYU' }, regular)).toEqual(
      expect.objectContaining({ clinics: null })
    )
  })

  it('las respuestas de las preguntas dicen lo publicado hoy', () => {
    const answer = (id: string, prices = PUBLISHED) =>
      plain(dentalFaqs(prices).find(faq => faq.id === id)!.answer)
    expect(answer('brackets')).toContain(
      'Por cada control, 7 clínicas publican entre $ 1.500 y $ 2.500.'
    )
    expect(answer('conducto')).toContain('2 clínicas publican entre $ 6.200 y $ 6.600.')
    expect(answer('implante')).toContain(
      'Con la corona, 3 clínicas publican entre $ 48.000 y $ 58.500.'
    )
    expect(answer('implante')).toContain('Sin la corona, una clínica publica US$ 615.')
    expect(answer('consulta')).toContain('4 clínicas publican su precio: va de gratis a $ 1.200.')
    for (const { id } of DENTAL_PRICES_PAGE.faqs!) expect(answer(id!, [])).not.toMatch(/publica/)
  })
})

describe('¿es caro mi presupuesto?', () => {
  const quote = (treatment: string, amount: number | null, currency: 'UYU' | 'USD' = 'UYU') => ({
    treatment,
    amount,
    currency,
  })

  it('mide la distancia en porcentaje redondeado', () => {
    expect(dentalGap(120, 100)).toEqual({ percent: 20, direction: 'encima' })
    expect(dentalGap(80, 100)).toEqual({ percent: 20, direction: 'debajo' })
    expect(dentalGap(100.2, 100)).toEqual({ percent: 0, direction: 'igual' })
    expect(dentalGap(100, 0)).toBeNull()
  })

  it('compara contra la AOU y contra el extremo más cercano del rango', () => {
    const row = compareDentalQuote(quote('limpieza', 3424))!
    expect(row.reference).toEqual({ amount: 2853, gap: { percent: 20, direction: 'encima' } })
    expect(row.clinics!.gap).toEqual({ percent: 37, direction: 'encima' })
    expect(compareDentalQuote(quote('limpieza', 2000))!.clinics!.gap).toBeNull()
    expect(compareDentalQuote(quote('limpieza', 1080))!.clinics!.gap).toEqual({
      percent: 10,
      direction: 'debajo',
    })
  })

  it('no calcula una diferencia si la AOU deja algo afuera o es otro trabajo', () => {
    expect(compareDentalQuote(quote('protesis-completa', 30_000))!.reference).toBeNull()
    expect(compareDentalQuote(quote('urgencias', 3_050))!.reference).toBeNull()
  })

  it('no convierte monedas', () => {
    const row = compareDentalQuote(quote('limpieza', 60, 'USD'))!
    expect(row).toMatchObject({ otherCurrency: true, reference: null, clinics: null })
    expect(compareDentalQuote(quote('implante', 700, 'USD'))!.clinics!.gap).toMatchObject({
      direction: 'encima',
    })
  })

  it('una fila a medio escribir no cuenta', () => {
    expect(compareDentalQuote(quote('limpieza', null))).toBeNull()
    expect(compareDentalQuote(quote('no-existe', 100))).toBeNull()
    expect(compareDentalQuote({ treatment: null, amount: 100, currency: 'UYU' })).toBeNull()
  })

  it('el total compara sólo las filas que tienen referencia', () => {
    const budget = dentalBudget(
      [
        quote('consulta', 1_235),
        quote('limpieza', 2_853),
        quote('corona', 20_000),
        quote('implante', 900, 'USD'),
        quote('limpieza', null),
      ],
      PUBLISHED
    )
    expect(budget.totals).toEqual({ UYU: 24_088, USD: 900 })
    expect(budget.compared).toEqual({
      count: 2,
      quoted: 4_088,
      reference: 4_088,
      gap: { percent: 0, direction: 'igual' },
    })
    expect(budget.withoutReference).toBe(2)
    expect(dentalBudget([quote('corona', 20_000)], PUBLISHED).compared).toBeNull()
  })

  it('escribe los montos con su moneda', () => {
    expect(plain(dentalMoney(1235))).toBe('$ 1.235')
    expect(plain(dentalMoney(615, 'USD'))).toBe('US$ 615')
    expect(dentalMoney(0)).toBe('Gratis')
  })
})

describe('lo que cuentan los lectores', () => {
  const DEPARTMENTS = ['montevideo', 'salto']
  const body = (over: Record<string, unknown> = {}) => ({
    rows: [{ treatment: 'limpieza', amount: 2_000, currency: 'UYU' }],
    department: 'montevideo',
    place: 'particular',
    month: '2026-12',
    ...over,
  })
  const parse = (over?: Record<string, unknown>) => dentalReportsOf(body(over), DEPARTMENTS, TODAY)

  it('acepta los últimos 24 meses y nada más', () => {
    const months = dentalReportMonths(TODAY)
    expect(months).toHaveLength(24)
    expect(months[0]).toBe('2026-12')
    expect(months.at(-1)).toBe('2025-01')
    expect(dentalReportMonths('2027-01-05').slice(0, 2)).toEqual(['2027-01', '2026-12'])
    expect(parse({ month: '2024-12' })).toEqual({ errors: ['month'] })
    expect(parse({ month: '2027-01' })).toEqual({ errors: ['month'] })
  })

  it('arma cada respuesta campo por campo', () => {
    expect(parse({ clinica: 'X', comentario: 'Y' })).toEqual({
      reports: [
        {
          treatment: 'limpieza',
          amount: 2_000,
          currency: 'UYU',
          department: 'montevideo',
          place: 'particular',
          month: '2026-12',
        },
      ],
    })
  })

  it('rechaza lo que no está en las listas o no puede ser un precio', () => {
    const row = (over: Record<string, unknown>) => ({
      rows: [{ treatment: 'limpieza', amount: 2_000, currency: 'UYU', ...over }],
    })
    for (const wrong of [
      row({ treatment: 'otro' }),
      row({ amount: 20 }),
      row({ amount: 200_000 }),
      row({ amount: '2000' }),
      row({ amount: Number.NaN }),
      row({ currency: 'EUR' }),
      { rows: [] },
      { rows: [null] },
      { rows: 'limpieza' },
      { rows: Array.from({ length: 9 }, () => body().rows[0]) },
    ])
      expect(parse(wrong)).toEqual({ errors: ['rows'] })
    expect(parse({ department: 'x', place: 'x' })).toEqual({ errors: ['department', 'place'] })
    expect(dentalReportsOf(null, DEPARTMENTS, TODAY)).toHaveProperty('errors')
  })

  it('un tratamiento repetido cuenta una vez', () => {
    const [first] = body().rows
    const parsed = parse({ rows: [first, { ...first, amount: 3_000 }] })
    expect(parsed).toMatchObject({ reports: [{ amount: 2_000 }] })
  })

  const report = (person: string, amount: number, over: Partial<DentalReport> = {}) => ({
    person,
    treatment: 'limpieza',
    amount,
    currency: 'UYU' as const,
    place: 'particular' as const,
    month: '2026-10',
    ...over,
  })
  const people = [1_000, 2_000, 3_000, 4_000, 5_000].map((amount, i) => report(`p${i}`, amount))

  it('publica recién con cinco personas distintas', () => {
    expect(DENTAL_MIN_REPORTS).toBe(5)
    expect(dentalReportSummary(people.slice(0, 4))).toEqual([])
    // La misma persona en dos meses es una sola, con lo último que pagó.
    expect(
      dentalReportSummary([...people.slice(0, 4), report('p0', 9_000, { month: '2026-11' })])
    ).toEqual([])
    expect(dentalReportSummary(people)).toEqual([
      {
        treatment: 'limpieza',
        place: 'particular',
        currency: 'UYU',
        count: 5,
        p25: 2_000,
        median: 3_000,
        p75: 4_000,
      },
    ])
  })

  it('no mezcla monedas ni el ticket de una mutualista con un particular', () => {
    expect(
      dentalReportSummary([...people.slice(0, 4), report('p9', 600, { place: 'mutualista' })])
    ).toEqual([])
    expect(
      dentalReportSummary([...people.slice(0, 4), report('p9', 60, { currency: 'USD' })])
    ).toEqual([])
  })
})
