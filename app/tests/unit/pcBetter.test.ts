// «¿Hay algo mejor por la misma plata?»: qué se puede afirmar y qué no.
import { describe, expect, it } from 'vitest'
import type { PcOfferFacts, PcRole, PcStoredOffer } from '../../utils/pcBuilder'
import { pcModelRow } from '../../utils/pcModels'
import {
  pcBetterForModel,
  pcBetterForOffer,
  pcBetterPool,
  pcCoreSpeed,
  pcMainState,
} from '../../utils/pcBetter'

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

const EIGHT = (price: number) =>
  offer('gpu:rtx-3060-8gb', 'NVIDIA RTX 3060 8 GB', price, 40, { ...NEW_CARD, vramGb: 8 })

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
    expect(ask([RTX(300)], [EIGHT(200)], 'new', 300)!.cheaper).toBeNull()
  })

  it('de un modelo con dos memorias, la más barata que se nombra es la de más memoria', () => {
    const own = [RTX(950), EIGHT(740), offer('gpu:rtx-3060', 'NVIDIA RTX 3060', 500, 40, NEW_CARD)]
    // La que no dice cuánta trae no sirve de comparación, por más barata que esté.
    expect(ask(own, [], 'new', 1100)!.cheaper?.label).toBe('NVIDIA RTX 3060 12 GB')
    expect(ask(own, [], 'new', 900)!.cheaper?.label).toBe('NVIDIA RTX 3060 8 GB')
    expect(ask(own, [], 'new', 700)!.cheaper).toBeNull()
  })

  it('contra un modelo con dos memorias avisa si trae menos que la más grande', () => {
    const watch = ask([RTX(300), EIGHT(290)], [RX(280)])!.picks[0]!.watch
    expect(watch).toContainEqual({ id: 'vram-base', gb: 8, name: 'RTX 3060', sizes: [8, 12] })
  })

  it('desde una placa sin cable de alimentación, avisa que ésta lo pide', () => {
    const small = offer('gpu:gt-1030', 'NVIDIA GT 1030', 100, 15, { needsWatts: 550 })
    const other = offer('gpu:gtx-1050-ti', 'NVIDIA GTX 1050 Ti', 95, 22, { needsWatts: 550 })
    const big = offer('gpu:rx-580-8gb', 'AMD RX 580 8 GB', 99, 30, { needsWatts: 550, vramGb: 8 })
    expect(ask([small], [big])!.picks[0]!.watch).toContainEqual({
      id: 'psu',
      watts: 550,
      cable: true,
    })
    expect(ask([small], [other])!.picks[0]!.watch).toEqual([])
    expect(pcBetterForOffer(pcBetterPool([small, big]), small)?.but).toBe('cable')
    // La RTX 3050 de 6 GB va sin cable; la de 8, no.
    const rtx3050 = (gb: number) =>
      offer(`gpu:rtx-3050-${gb}gb`, `NVIDIA RTX 3050 ${gb} GB`, 300, 36, {
        ...NEW_CARD,
        vramGb: gb,
      })
    const cableFrom = (gb: number) =>
      ask([rtx3050(gb)], [RX(290)])!.picks[0]!.watch.some(item => item.id === 'psu')
    expect([6, 8].map(cableFrom)).toEqual([true, false])
    expect(ask([big], [RX(98)])!.picks[0]!.watch).toEqual([])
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

  it('la misma sin uso, por lo que piden por la usada, es la primera respuesta', () => {
    const own = [RTX(300, used), RTX(280)]
    const { picks, stretch } = ask(own, [], 'used')!
    expect(picks).toHaveLength(1)
    expect(picks[0]).toMatchObject({ tag: 'new', gain: { kind: 'new' }, diffUsd: -20 })
    expect(stretch).toBeNull()
    expect(pcBetterForOffer(pcBetterPool(own), own[0]!)).toMatchObject({ gain: { kind: 'new' } })
    // Más cara que la usada, de otra memoria o mirando una nueva: no.
    expect(ask([RTX(300, used), RTX(400)], [], 'used')!.picks).toEqual([])
    expect(ask(own, [], 'new')!.picks).toEqual([])
    expect(pcBetterForOffer(pcBetterPool([RTX(300, used), EIGHT(200)]), RTX(300, used))).toBeNull()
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
    // En la tarjeta de un aviso no se ofrece uno que deja sin imagen, y se dice que cambia la mother.
    expect(pcBetterForOffer(pcBetterPool([own, fits, other]), own)).toBeNull()
    const plain = offer('cpu:ryzen-5-3600', 'AMD Ryzen 5 3600', 200, 40, {
      ...board,
      graphics: null,
    })
    const hint = (others: PcStoredOffer[]) =>
      pcBetterForOffer(pcBetterPool([plain, ...others]), plain)
    expect(hint([fits, other])).toMatchObject({ name: 'Ryzen 7 5700X', but: null })
    expect(hint([other])).toMatchObject({ name: 'Ryzen 5 7600', but: 'board' })
  })
  it('el mismo zócalo sin ninguna mother en común es otra mother', () => {
    const old = offer('cpu:i5-7400', 'Intel Core i5-7400', 100, 29, {
      socket: 'LGA1151',
      chipsets: ['h110', 'b250'],
    })
    const next = offer('cpu:i5-8400', 'Intel Core i5-8400', 95, 37, {
      socket: 'LGA1151',
      chipsets: ['h310', 'b360'],
    })
    expect(ask([old], [next])!.picks[0]!.watch).toEqual([{ id: 'board' }])
    expect(pcBetterForOffer(pcBetterPool([old, next]), old)?.but).toBe('board')
  })
  it('más núcleos viejos no son mejores que menos nuevos', () => {
    const cpu = (slug: string, price: number, score: number) =>
      offer(`cpu:${slug}`, slug, price, score, { socket: 'AM4' })
    expect(ask([cpu('i3-12100f', 100, 45)], [cpu('ryzen-5-4500', 95, 49)])!.picks).toEqual([])
    expect(ask([cpu('i3-12100f', 100, 45)], [cpu('ryzen-5-5600', 95, 57)])!.picks).toHaveLength(1)
    // De uno que no se sabe cuánto rinde por núcleo no se afirma nada.
    expect(ask([cpu('i5-10400', 100, 42)], [cpu('xeon-e5-2680v4', 60, 49)])!.picks).toEqual([])
    const speeds = ['i7-870', 'i3-2100', 'i5-14600kf', 'ultra-7-265kf', 'ryzen-3-3200g']
    expect(speeds.map(pcCoreSpeed)).toEqual([14, 17, 39, 43, 22])
    expect(
      ['ryzen-5-5500', 'ryzen-7-5800x3d', 'ryzen-7-9850x3d', 'fx-6100'].map(pcCoreSpeed)
    ).toEqual([30, 33, 44, null])
  })
  it('avisa si se pierden los gráficos integrados, o casi', () => {
    const cpu = (slug: string, price: number, score: number, graphics: number | null) =>
      offer(`cpu:${slug}`, slug, price, score, { socket: 'AM5', chipsets: ['b650'], graphics })
    const own = cpu('ryzen-7-8700g', 300, 68, 26)
    expect(ask([own], [cpu('ryzen-7-7700', 200, 71, 11)])!.picks[0]!.watch).toEqual([
      { id: 'graphics-less' },
    ])
    expect(ask([own], [cpu('ryzen-7-9700x', 200, 75, null)])!.picks[0]!.watch).toEqual([
      { id: 'graphics' },
    ])
    // Rinde parecido, cuesta menos y deja sin imagen, o pide otra mother: no es un ahorro.
    expect(ask([own], [cpu('ryzen-7-8700f', 200, 68, null)])!.picks).toEqual([])
    const intel = offer('cpu:ultra-5-225', 'Ultra 5 225', 200, 69, {
      socket: 'LGA1851',
      graphics: 20,
    })
    expect(ask([own], [intel])!.picks).toEqual([])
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
  it('entre dos NVMe avisa que puede ser más lento, y sin uso no es «lo mismo»', () => {
    const own = [{ ...disk('nvme', 1000, 235), ...used }, disk('nvme', 1000, 179)]
    expect(ask(own, [], 'used')!.picks[0]).toMatchObject({
      gain: { kind: 'new', exact: false },
      watch: [{ id: 'speed' }],
    })
    expect(pcBetterForOffer(pcBetterPool(own), own[0]!)?.but).toBe('speed')
    // Marketplace la guarda como usada y el aviso dice que es nueva.
    for (const [title, hint] of [
      ['SN850X 1TB NVMe nuevo sellado', false],
      ['SN850X 1TB NVMe como nuevo', true],
    ] as const)
      expect(!!pcBetterForOffer(pcBetterPool(own), { ...own[0]!, title })).toBe(hint)
  })
  it('un «SSD M.2» a secas puede ser SATA: no se lo recomienda como NVMe', () => {
    const own = disk('ssd', 480, 50)
    const bare = { ...disk('nvme', 512, 20), title: 'SSD M.2 512 GB' }
    expect(ask([own], [bare])!.picks).toEqual([])
    // Y uno SATA en formato M.2 avisa el conector.
    const sata = { ...disk('ssd', 1000, 45), title: 'Walram 1TB M.2 NGFF' }
    expect(ask([own], [sata])!.picks[0]!.watch).toEqual([{ id: 'm2' }])
  })
  it('un grupo de discos de varios tamaños vale por el que tiene ese precio', () => {
    const big = offer('storage:hdd:4000', 'Disco HDD 4 TB o más', 900, null, {
      driveType: 'hdd',
      gb: 16_000,
    })
    const four = offer('storage:hdd:4000', 'Disco HDD 4 TB o más', 200, null, {
      driveType: 'hdd',
      gb: 4000,
    })
    expect(ask([big, four], [])!.base.facts.gb).toBe(4000)
    expect(ask([big, four], [], 'new', 850)!.base.facts.gb).toBe(16_000)
    // Una de 4 TB no es la misma que la usada de 16.
    expect(ask([{ ...big, ...used }, four], [], 'used')!.picks).toEqual([])
  })
  it('fuente: más watts sólo si está certificada', () => {
    const psu = (watts: number, price: number, certified: boolean) =>
      offer(`psu:${watts}`, `Fuente ${watts} W`, price, null, { watts, certified })
    expect(ask([psu(600, 70, false)], [psu(750, 65, false)])!.picks).toEqual([])
    expect(ask([psu(600, 70, false)], [psu(750, 65, true)])!.picks).toHaveLength(1)
    // De la que se mira no se sabe si está certificada: una que no lo está no es «la misma».
    expect(ask([psu(600, 70, false)], [], 'new', 200)!.cheaper).toBeNull()
    expect(ask([psu(600, 70, true)], [], 'new', 200)!.cheaper?.priceUsd).toBe(70)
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
      but: 'vram',
    })
    expect(pcBetterForOffer(pool, { ...own, credible: false })).toBeNull()
    expect(pcBetterForOffer(pool, { ...own, currencyInferred: true })).toBeNull()
    expect(pcBetterForOffer(pcBetterPool([own, RX(200, {}, 41)]), own)).toBeNull()
  })
  it('si la otra se vende con menos memoria y no dice cuánta trae, lo avisa', () => {
    const unknown = offer('gpu:rx-9060-xt', 'AMD RX 9060 XT', 290, 57, NEW_CARD)
    const sizes = [8, 16].map(gb =>
      offer(`gpu:rx-9060-xt-${gb}gb`, `AMD RX 9060 XT ${gb} GB`, 900, 57, { vramGb: gb })
    )
    const own = RTX()
    expect(pcBetterForOffer(pcBetterPool([own, unknown, ...sizes]), own)?.but).toBe('vram')
  })
  it('nunca sale de la API quién vende', () => {
    const answer = ask([RTX()], [RX(290, { source: 'facebook', sellerId: 'facebook:99887766' })])
    expect(JSON.stringify(answer)).not.toContain('99887766')
  })
})
