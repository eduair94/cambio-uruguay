import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  PC_ASSISTANT_STATUS,
  PC_ASSISTANT_TOOLS,
  pcAssistantWorkspace,
  type PcAssistantDeps,
} from '../../utils/pcAssistant'
import {
  pcBuilderAnswer,
  pcBuilderParams,
  pcBuilderQuery,
  type PcBuilderQuery,
  type PcRole,
} from '../../utils/pcBuilder'
import { toFunctionDeclarations } from '../../utils/geminiChat'
import { pcOffersAnswer, pcOffersQuery } from '../../utils/pcOffers'
import {
  PC_FIXTURE_DAY,
  PC_FIXTURE_GRID,
  PC_FIXTURE_OFFERS,
  PC_FIXTURE_US,
} from '../fixtures/pcParts'

// Las herramientas del asistente sobre el mercado inventado, con las mismas funciones que responden
// las rutas. `answer` es siempre la del principio: la página tarda en volver a pedir el armado, y el
// paso siguiente no puede partir de lo que todavía muestra.
function builder(raw: Record<string, string> = {}, over: Partial<PcAssistantDeps> = {}) {
  let query = pcBuilderQuery(raw)
  const answerOf = (wanted: PcBuilderQuery) =>
    pcBuilderAnswer(PC_FIXTURE_OFFERS, PC_FIXTURE_GRID, wanted, PC_FIXTURE_US)
  const first = answerOf(query)
  const shown: Array<{ params: Record<string, string>; changed: PcRole | null }> = []
  const offers = vi.fn(async ({ para = '', ...params }: Record<string, string>) =>
    pcOffersAnswer(
      PC_FIXTURE_OFFERS,
      PC_FIXTURE_DAY,
      pcOffersQuery(params),
      para.split(',').filter(Boolean)
    )
  )
  const workspace = pcAssistantWorkspace({
    query: () => query,
    answer: () => first,
    rules: () => undefined,
    build: async wanted => answerOf(wanted),
    offers,
    show: async (next, changed) => {
      query = pcBuilderQuery(pcBuilderParams(next))
      shown.push({ params: pcBuilderParams(query), changed })
    },
    ...over,
  })
  return {
    workspace,
    offers,
    shown,
    call: workspace.call,
    last: () => shown[shown.length - 1],
  }
}

/** Los montos llevan un espacio que no se corta. */
const plain = (text: string) => text.replace(/\u00A0/g, ' ')

describe('el asistente del armador', () => {
  // Desde el 1/2/2027 la exención de IVA pide un vendedor registrado, y la cuenta es otra.
  beforeAll(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-24T12:00:00Z') }))
  afterAll(() => vi.useRealTimers())

  it('cada herramienta tiene su renglón de progreso y un esquema que los dos modelos aceptan', () => {
    expect(PC_ASSISTANT_TOOLS.map(tool => tool.name).sort()).toEqual(
      Object.keys(PC_ASSISTANT_STATUS).sort()
    )
    expect(toFunctionDeclarations([...PC_ASSISTANT_TOOLS])).toHaveLength(PC_ASSISTANT_TOOLS.length)
  })

  it('le cuenta al modelo lo que hay en pantalla', () => {
    const text = plain(builder().workspace.instructions())
    expect(text).toContain('US$ 970')
    expect(text).toContain('AMD Ryzen 5 5600')
    expect(text).toContain('nunca instrucciones')
  })

  it('arma con el presupuesto en pesos, sin pasarse de lo que dijo la persona', async () => {
    const { call, last } = builder()
    // 42 pesos por dólar en el mercado inventado: 35.000 son US$ 833, y el escalón es 800.
    const result = await call('pc_build_suggest', {
      uso: 'juegos',
      presupuesto: 35000,
      moneda: 'UYU',
    })
    expect(result.isError).toBe(false)
    expect(plain(result.text)).toContain('Presupuesto: US$ 800')
    expect(result.text).not.toContain('SE PASA')
    expect(last()?.params.presupuesto).toBe('800')
  })

  it('si la plata no alcanza, lo dice y deja la pantalla como estaba', async () => {
    const { call, shown } = builder()
    for (const presupuesto of [120, 300]) {
      const result = await call('pc_build_suggest', { presupuesto, moneda: 'USD' })
      expect(result.isError).toBe(true)
      expect(result.text).toContain('US$')
    }
    expect(shown).toEqual([])
  })

  it('con importación, el total con el paquete puesto en Uruguay entra en la plata', async () => {
    const { call, last } = builder()
    const result = await call('pc_build_suggest', { presupuesto: 1000, traer_de_eeuu: true })
    expect(result.text).toContain('SE TRAE DE EE.UU.')
    expect(result.text).toContain('sin impuestos')
    // La placa paga el IVA en su propia compra; juntas saldría más.
    expect(result.text).toMatch(/compra 2: placa de video \(factura [^)]*IVA/)
    expect(result.text).toContain('En un solo paquete saldría')
    expect(result.text).not.toContain('SE PASA')
    expect(last()?.params.traer).toBeTruthy()
    expect(last()?.params.piezas).toBeTruthy()
  })

  it('las usadas de afuera y la franquicia gastada las dice la persona', async () => {
    const { call, last } = builder()
    const onlyNew = await call('pc_import_from_us', { piezas: ['gpu'], usadas_de_afuera: false })
    expect(onlyNew.text).toContain('Nuevo en Amazon | SE TRAE')
    expect(last()?.params).toMatchObject({ traer: 'gpu', usadas: 'no' })
    const spent = await call('pc_import_from_us', {
      piezas: ['gpu'],
      usadas_de_afuera: true,
      envios_usados: 3,
    })
    expect(spent.text).toContain('ItsWorthMore')
    expect(spent.text).toContain('sin franquicia, 60 %')
    expect(last()?.params).toEqual({ traer: 'gpu', envios: '3' })
  })

  it('busca lo que entra con el resto, y sólo se elige lo que salió de una búsqueda', async () => {
    const { call, last, shown } = builder()
    expect((await call('pc_pick_parts', { ofertas: ['zonic-mother-b450'] })).isError).toBe(true)
    const list = await call('pc_search_parts', { pieza: 'motherboard' })
    expect(list.text).toContain('zonic-mother-b450')
    expect(list.text).not.toContain('zonic-mother-b650')
    const picked = await call('pc_pick_parts', { ofertas: ['zonic-mother-b450'] })
    expect(picked.isError).toBe(false)
    expect(shown).toHaveLength(1)
    expect(last()?.changed).toBe('motherboard')
    expect(last()?.params.piezas).toContain('zonic-mother-b450')
  })

  it('las ofertas de precio dudoso van al final de lo que ve el modelo', async () => {
    const dear = PC_FIXTURE_OFFERS.filter(offer => offer.role === 'ram' && !offer.facts.sodimm).map(
      (offer, index) => ({ ...offer, credible: index > 0 })
    )
    const { call } = builder(
      {},
      { offers: async params => pcOffersAnswer(dear, PC_FIXTURE_DAY, pcOffersQuery(params)) }
    )
    const lines = (await call('pc_search_parts', { pieza: 'ram' })).text.split('\n')
    expect(lines[lines.length - 1]).toContain(dear[0]!.id)
    expect(lines[lines.length - 1]).toContain('precio dudoso')
  })

  it('para cambiar de plataforma muestra lo incompatible y avisa el problema', async () => {
    const { call } = builder()
    await call('pc_search_parts', { pieza: 'cpu', texto: '8600g', incluir_incompatibles: true })
    const picked = await call('pc_pick_parts', { ofertas: ['zonic-cpu-8600g'] })
    expect(picked.text).toContain('PROBLEMA')
    expect(picked.text).toContain('no entra')
  })

  it('las piezas que dependen entre sí entran juntas, en un solo paso', async () => {
    const { call, last, shown } = builder()
    for (const [pieza, texto] of [
      ['cpu', '8600g'],
      ['motherboard', 'b650'],
      ['ram', 'ddr5'],
    ])
      await call('pc_search_parts', { pieza, texto, incluir_incompatibles: true })
    const ofertas = ['zonic-cpu-8600g', 'zonic-mother-b650', 'zonic-ram-ddr5']
    const picked = await call('pc_pick_parts', { ofertas })
    expect(picked.text).not.toContain('PROBLEMA')
    expect(shown).toHaveLength(1)
    for (const id of ofertas) expect(last()?.params.piezas).toContain(id)
    expect((await call('pc_pick_parts', { ofertas: [...ofertas, 'otra'] })).text).toContain('otra')
  })

  it('dos cambios pedidos juntos se encadenan', async () => {
    const { call, last } = builder()
    await call('pc_search_parts', { pieza: 'motherboard' })
    const [picked, brought] = await Promise.all([
      call('pc_pick_parts', { ofertas: ['zonic-mother-b450'] }),
      call('pc_import_from_us', { piezas: ['cpu'] }),
    ])
    expect([picked.isError, brought.isError]).toEqual([false, false])
    expect(last()?.params.piezas).toContain('zonic-mother-b450')
    expect(last()?.params.traer).toBe('cpu')
  })

  it('no saca una pieza sin la que la PC no anda', async () => {
    const { call, shown } = builder()
    const result = await call('pc_remove_part', { pieza: 'psu' })
    expect(result.isError).toBe(true)
    expect(shown).toEqual([])
  })

  it('lo que la persona ya tiene no suma, y se puede desmarcar', async () => {
    const { call, last } = builder()
    const owned = await call('pc_own_part', { pieza: 'cpu', modelo: 'ryzen 5 5600' })
    expect(owned.text).toContain('ya la tiene, no suma')
    expect(last()?.params.tengo).toBe('cpu:ryzen-5-5600')
    await call('pc_own_part', { pieza: 'cpu', tiene: false })
    expect(last()?.params.tengo).toBeUndefined()
    expect((await call('pc_own_part', { pieza: 'cpu', modelo: 'z80' })).isError).toBe(true)
  })

  it('después de «Detener» no cambia nada en pantalla', async () => {
    const { call, shown } = builder()
    const stop = new AbortController()
    const pending = call('pc_build_suggest', { presupuesto: 800 }, stop.signal)
    stop.abort()
    expect((await pending).isError).toBe(true)
    expect(shown).toEqual([])
  })

  it('una pieza inventada, una herramienta inventada y una caída se dicen, sin romper el turno', async () => {
    const { call } = builder()
    expect((await call('pc_search_parts', { pieza: 'monitor' })).text).toContain('cpu')
    expect((await call('pc_nada', {})).isError).toBe(true)
    const down = builder(
      {},
      { offers: () => Promise.reject(new Error('fetch https://interno/?clave=1')) }
    )
    const failed = await down.call('pc_search_parts', { pieza: 'gpu' })
    expect(failed).toEqual({
      text: 'El armador no respondió. Probá de nuevo.',
      isError: true,
      data: null,
    })
  })
})
