// «¿Hay algo mejor por la misma plata?»: qué se puede afirmar y qué no.
import { describe, expect, it } from 'vitest'
import type { PcOfferFacts, PcRole, PcStoredOffer } from '../../utils/pcBuilder'
import { pcModelRow } from '../../utils/pcModels'
import { pcBetterForModel, pcBetterForOffer, pcBetterPool, pcMainState } from '../../utils/pcBetter'

let serial = 0
function offer(
  slug: string,
  label: string,
  priceUsd: number,
  score: number | null,
  facts: PcOfferFacts = {},
  over: Partial<PcStoredOffer> = {}
): PcStoredOffer {
  return {
    id: `t-${++serial}`,
    source: 'store',
    sellerId: 'store:zonic',
    sellerName: 'Zonic',
    role: slug.split(':')[0] as PcRole,
    slug,
    slugs: [slug],
    label,
    title: label,
    url: 'https://example.com/a',
    image: null,
    condition: 'new',
    price: priceUsd,
    currency: 'USD',
    priceUsd,
    priceUyu: priceUsd * 40,
    currencyInferred: false,
    facts,
    score,
    credible: true,
    medianUsd: priceUsd,
    belowPct: 0,
    department: null,
    listing: null,
    firstSeen: '2026-12-01',
    lastSeen: '2026-12-28',
    ...over,
  }
}
const used = { condition: 'used' as const }
const NEW_CARD = { year: 2021, needsWatts: 550 }
const RTX = (price = 300, over: Partial<PcStoredOffer> = {}) =>
  offer('gpu:rtx-3060-12gb', 'NVIDIA RTX 3060 12 GB', price, 40, { ...NEW_CARD, vramGb: 12 }, over)
const RX = (price = 290, over: Partial<PcStoredOffer> = {}, score = 46) =>
  offer('gpu:rx-7600', 'AMD RX 7600', price, score, { ...NEW_CARD, year: 2023, vramGb: 8 }, over)

const ask = (
  base: PcStoredOffer[],
  others: PcStoredOffer[],
  state: 'new' | 'used' = 'new',
  price: number | null = null
) => pcBetterForModel(pcBetterPool([...base, ...others]), base, state, price)

describe('hay otra mejor', () => {
  it('de otra marca, por lo mismo o menos, y dice qué se pierde', () => {
    const answer = ask([RTX()], [RX()])!
    expect(answer.picks).toHaveLength(1)
    const [pick] = answer.picks
    expect(pick).toMatchObject({
      tag: 'top',
      name: 'RX 7600',
      path: '/componentes-pc-uruguay/placas-de-video/rx-7600',
      diffUsd: -10,
      // El índice es la raíz del rendimiento: 46 contra 40 es 32 % más, no 15 %.
      gain: { kind: 'percent', amount: 30 },
    })
    expect(pick!.watch).toEqual([{ id: 'vram', gb: 8, from: 12 }, { id: 'dlss' }])
  })

  it('el precio que le piden al lector cambia la respuesta', () => {
    const others = [RX(400)]
    expect(ask([RTX()], others)!.picks).toEqual([])
    expect(ask([RTX()], others, 'new', 400)!.picks).toHaveLength(1)
    // Un 2 % más es la misma plata; 15 %, «un poco más»; más que eso, otra compra.
    expect(ask([RTX()], others, 'new', 393)!.picks).toHaveLength(1)
    expect(ask([RTX()], others, 'new', 360)!.stretch?.tag).toBe('stretch')
    expect(ask([RTX()], others, 'new', 340)!.stretch).toBeNull()
  })

  it('una diferencia que entra en el error del índice no es «mejor»', () => {
    expect(ask([RTX()], [RX(290, {}, 41)])!.picks).toEqual([])
    // Rinde parecido y cuesta bastante menos: eso sí se dice, con otro nombre.
    expect(ask([RTX()], [RX(240, {}, 41)])!.picks[0]).toMatchObject({
      tag: 'same',
      gain: { kind: 'same' },
    })
    expect(ask([RTX()], [RX(200, {}, 39)])!.picks).toEqual([])
  })

  it('avisa si el precio es una excepción', () => {
    const [pick] = ask([RTX()], [RX(290, { medianUsd: 380 })])!.picks
    expect(pick!.watch[0]).toEqual({ id: 'normal', usd: 380 })
  })

  it('no compara contra un precio increíble, de moneda deducida o sin mediana', () => {
    for (const bad of [{ credible: false }, { currencyInferred: true }, { medianUsd: null }])
      expect(ask([RTX()], [RX(200, bad)])!.picks, JSON.stringify(bad)).toEqual([])
  })

  it('la misma más barata se dice, y no es «otra»', () => {
    const answer = ask([RTX(300)], [], 'new', 380)!
    expect(answer.picks).toEqual([])
    expect(answer.cheaper?.priceUsd).toBe(300)
    // La de 8 GB no es la misma que la de 12.
    const eight = offer('gpu:rtx-3060-8gb', 'NVIDIA RTX 3060 8 GB', 200, 40, {
      ...NEW_CARD,
      vramGb: 8,
    })
    expect(ask([RTX(300)], [eight], 'new', 300)!.cheaper).toBeNull()
  })
})

describe('nuevo y usado', () => {
  it('contra una nueva, la usada va aparte y sólo si le gana a lo nuevo', () => {
    const answer = ask([RTX()], [RX(290, used)])!
    expect(answer.picks).toEqual([])
    expect(answer.used[0]).toMatchObject({ tag: 'used', name: 'RX 7600' })
    expect(ask([RTX()], [RX(290), RX(200, used)])!.used).toEqual([])
  })

  it('contra una usada, una nueva también vale', () => {
    expect(ask([RTX(300, used)], [RX(290)], 'used')!.picks).toHaveLength(1)
  })

  it('sin avisos de ese estado hace falta un precio', () => {
    expect(ask([RTX()], [RX()], 'used')).toBeNull()
    expect(ask([RTX()], [RX()], 'used', 300)!.base.priceUsd).toBe(300)
  })

  it('abre en el estado que más se vende con precio', () => {
    const row = (offers: PcStoredOffer[]) => pcMainState(pcModelRow('gpu:rtx-3060', offers))
    expect(row([RTX()])).toBe('new')
    expect(row([RTX(), RTX(200, used), RTX(210, used)])).toBe('used')
    expect(row([RTX(), RTX(200, { ...used, credible: false })])).toBe('new')
  })
})

describe('lo que el índice no sabe', () => {
  const old = offer('gpu:gtx-1080-ti', 'NVIDIA GTX 1080 Ti', 280, 60, { year: 2017 })
  it('una placa sin drivers nuevos no le gana a una que los tiene', () => {
    expect(ask([RTX()], [old])!.picks).toEqual([])
    const older = offer('gpu:gtx-960', 'NVIDIA GTX 960', 300, 20, { year: 2015 })
    expect(ask([older], [old])!.picks).toHaveLength(1)
  })
  it('una de estación de trabajo no se compara', () => {
    const quadro = offer('gpu:quadro-p2000', 'NVIDIA Quadro P2000', 300, 20, { year: 2017 })
    expect(ask([quadro], [RX()])!.picks).toEqual([])
    expect(ask([quadro], [RX()])!.stretch).toBeNull()
  })
  it('un X3D no pierde contra uno que no lo es', () => {
    const x3d = offer('cpu:ryzen-7-7800x3d', 'AMD Ryzen 7 7800X3D', 500, 70, { socket: 'AM5' })
    const big = offer('cpu:ryzen-9-7900x', 'AMD Ryzen 9 7900X', 480, 85, { socket: 'AM5' })
    expect(ask([x3d], [big])!.picks).toEqual([])
    expect(ask([big], [x3d], 'new', 600)!.picks).toEqual([])
  })
  it('de otro zócalo avisa la mother, y ofrece aparte la que entra', () => {
    const board = { socket: 'AM4', chipsets: ['b450', 'b550'], graphics: 5 }
    const own = offer('cpu:ryzen-5-3600', 'AMD Ryzen 5 3600', 200, 40, board)
    const fits = offer('cpu:ryzen-7-5700x', 'AMD Ryzen 7 5700X', 190, 55, {
      ...board,
      graphics: null,
    })
    const other = offer('cpu:ryzen-5-7600', 'AMD Ryzen 5 7600', 198, 60, { socket: 'AM5' })
    const { picks } = ask([own], [fits, other])!
    expect(picks.map(pick => [pick.tag, pick.name])).toEqual([
      ['top', 'Ryzen 5 7600'],
      ['fits', 'Ryzen 7 5700X'],
    ])
    expect(picks[0]!.watch).toContainEqual({ id: 'socket', socket: 'AM5', from: 'AM4', ddr5: true })
    expect(picks[1]!.watch).toEqual([{ id: 'graphics' }])
    // En la tarjeta de un aviso va la que entra sin cambiar la mother.
    expect(pcBetterForOffer(pcBetterPool([own, fits, other]), own)?.name).toBe('Ryzen 7 5700X')
  })
})

describe('las piezas sin índice', () => {
  const ram = (gb: number, price: number, ramType: 'ddr4' | 'ddr5' = 'ddr4', sodimm = false) =>
    offer(`ram:${ramType}:${gb}${sodimm ? ':so' : ''}`, `${gb} GB ${ramType}`, price, null, {
      gb,
      ramType,
      sodimm,
    })
  it('memoria: más GB del mismo tipo y formato', () => {
    const own = ram(8, 60)
    expect(ask([own], [ram(16, 58)])!.picks[0]!.gain).toEqual({ kind: 'gb', amount: 16, from: 8 })
    expect(ask([own], [ram(16, 58, 'ddr5'), ram(16, 58, 'ddr4', true)])!.picks).toEqual([])
  })
  const disk = (driveType: 'hdd' | 'ssd' | 'nvme', gb: number, price: number) =>
    offer(`storage:${driveType}:${gb}`, `${driveType} ${gb}`, price, null, { driveType, gb })
  it('disco: más rápido o más grande, sin perder lugar', () => {
    const own = disk('ssd', 480, 50)
    expect(ask([own], [disk('nvme', 512, 49)])!.picks[0]).toMatchObject({
      gain: { kind: 'drive', to: 'nvme', from: 'ssd', gb: null },
      watch: [{ id: 'm2' }],
    })
    expect(ask([own], [disk('nvme', 256, 30), disk('hdd', 2000, 45)])!.picks).toEqual([])
    expect(ask([own], [disk('ssd', 512, 45)])!.picks).toEqual([])
  })
  it('fuente: más watts sólo si está certificada', () => {
    const psu = (watts: number, price: number, certified: boolean) =>
      offer(`psu:${watts}`, `Fuente ${watts} W`, price, null, { watts, certified })
    expect(ask([psu(600, 70, false)], [psu(750, 65, false)])!.picks).toEqual([])
    expect(ask([psu(600, 70, false)], [psu(750, 65, true)])!.picks).toHaveLength(1)
  })
  it('mother, cooler y gabinete no tienen «mejor»', () => {
    const board = offer('motherboard:b550', 'Mother B550', 120, null, { socket: 'AM4' })
    expect(ask([board], [offer('motherboard:x570', 'Mother X570', 110, null)])).toBeNull()
    expect(pcBetterForOffer(pcBetterPool([board]), board)).toBeNull()
  })
})

describe('la tarjeta de un aviso', () => {
  it('lleva lo justo, y nada si el precio del aviso no se entiende', () => {
    const own = RTX()
    const pool = pcBetterPool([own, RX()])
    expect(pcBetterForOffer(pool, own)).toEqual({
      path: '/componentes-pc-uruguay/placas-de-video/rx-7600',
      name: 'RX 7600',
      condition: 'new',
      priceUsd: 290,
      gain: { kind: 'percent', amount: 30 },
    })
    expect(pcBetterForOffer(pool, { ...own, credible: false })).toBeNull()
    expect(pcBetterForOffer(pool, { ...own, currencyInferred: true })).toBeNull()
    expect(pcBetterForOffer(pcBetterPool([own, RX(200, {}, 41)]), own)).toBeNull()
  })
  it('nunca sale de la API quién vende', () => {
    const answer = ask([RTX()], [RX(290, { source: 'facebook', sellerId: 'facebook:99887766' })])
    expect(JSON.stringify(answer)).not.toContain('99887766')
  })
})
