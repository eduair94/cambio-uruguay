// Un mercado inventado y chico de piezas de PC, con la forma que escribe el job
// (`classes/computadoras/types.ts`). Lo usan las pruebas de `utils/pc*.ts` y el e2e de las tres
// páginas, que en la CI no tienen base.
import type { PcAnalysis, PcValueRow } from '../../utils/pcAnalysis'
import {
  PC_BUDGETS,
  PC_MODES,
  PC_USES,
  type PcBuild,
  type PcBuildGrid,
  type PcOfferFacts,
  type PcRole,
  type PcStoredOffer,
  type PcUsPrice,
} from '../../utils/pcBuilder'

export const PC_FIXTURE_DAY = '2026-12-23T18:00:00.000Z'

function offer(
  id: string,
  role: PcRole,
  slug: string,
  label: string,
  priceUsd: number,
  facts: PcOfferFacts,
  over: Partial<PcStoredOffer> = {}
): PcStoredOffer {
  return {
    id,
    source: 'store',
    sellerId: 'store:zonic',
    sellerName: 'Zonic',
    role,
    slug,
    slugs: [slug],
    label,
    title: `${label} original con garantía`,
    url: `https://example.com/${id}`,
    image: null,
    condition: 'new',
    price: priceUsd,
    currency: 'USD',
    priceUsd,
    priceUyu: priceUsd * 42,
    currencyInferred: false,
    facts,
    score: null,
    credible: true,
    medianUsd: priceUsd,
    belowPct: 0,
    department: null,
    listing: null,
    firstSeen: '2026-12-01',
    lastSeen: '2026-12-23',
    ...over,
  }
}
const used = (over: Partial<PcStoredOffer> = {}): Partial<PcStoredOffer> => ({
  source: 'facebook',
  sellerId: 'facebook:99887766',
  sellerName: null,
  condition: 'used',
  department: 'Montevideo',
  ...over,
})

export const PC_FIXTURE_OFFERS: PcStoredOffer[] = [
  offer(
    'zonic-cpu-5600',
    'cpu',
    'cpu:ryzen-5-5600',
    'AMD Ryzen 5 5600',
    150,
    {
      socket: 'AM4',
      chipsets: ['a520', 'b550'],
      biosChipsets: ['b450'],
      graphics: null,
      coolerIncluded: true,
      coolerLevel: 1,
      year: 2022,
    },
    { score: 55 }
  ),
  offer(
    'zonic-cpu-8600g',
    'cpu',
    'cpu:ryzen-5-8600g',
    'AMD Ryzen 5 8600G',
    240,
    {
      socket: 'AM5',
      chipsets: ['b650'],
      biosChipsets: [],
      graphics: 18,
      coolerIncluded: true,
      coolerLevel: 1,
      year: 2024,
    },
    { score: 64 }
  ),
  offer(
    'zonic-cpu-14900k',
    'cpu',
    'cpu:core-i9-14900k',
    'Intel Core i9-14900K',
    700,
    {
      socket: 'LGA1700',
      chipsets: ['z790'],
      biosChipsets: [],
      graphics: 8,
      coolerIncluded: false,
      coolerLevel: 3,
      year: 2023,
    },
    { score: 93 }
  ),
  offer(
    'ml-cooler-torre',
    'cooler',
    'cooler:torre',
    'Cooler de aire, torre',
    35,
    { coolerLevel: 2 },
    { source: 'mercadolibre', sellerId: 'ml:55', sellerName: 'Mercado Libre' }
  ),
  offer('zonic-mother-a520', 'motherboard', 'motherboard:a520', 'Mother A520 (AM4)', 80, {
    socket: 'AM4',
    chipset: 'a520',
    ramType: 'ddr4',
  }),
  offer('zonic-mother-b450', 'motherboard', 'motherboard:b450', 'Mother B450 (AM4)', 70, {
    socket: 'AM4',
    chipset: 'b450',
    ramType: 'ddr4',
  }),
  offer('zonic-mother-b650', 'motherboard', 'motherboard:b650', 'Mother B650 (AM5)', 150, {
    socket: 'AM5',
    chipset: 'b650',
    ramType: 'ddr5',
  }),
  offer('zonic-mother-z790', 'motherboard', 'motherboard:z790', 'Mother Z790 (LGA1700)', 280, {
    socket: 'LGA1700',
    chipset: 'z790',
    ramType: 'ddr5',
  }),
  offer('zonic-ram-ddr4', 'ram', 'ram:ddr4:16', '16 GB DDR4', 120, {
    gb: 16,
    ramType: 'ddr4',
    sodimm: false,
  }),
  offer(
    'fb-ram-ddr4',
    'ram',
    'ram:ddr4:16',
    '16 GB DDR4',
    60,
    { gb: 16, ramType: 'ddr4', sodimm: false },
    used({ title: 'Memorias Corsair 2x8 DDR4', medianUsd: 80, belowPct: 25 })
  ),
  offer('zonic-ram-ddr5', 'ram', 'ram:ddr5:16', '16 GB DDR5', 210, {
    gb: 16,
    ramType: 'ddr5',
    sodimm: false,
  }),
  offer('zonic-ram-notebook', 'ram', 'ram:ddr4-sodimm:16', '16 GB DDR4 para notebook', 90, {
    gb: 16,
    ramType: 'ddr4',
    sodimm: true,
  }),
  offer(
    'zonic-gpu-4060',
    'gpu',
    'gpu:rtx-4060',
    'NVIDIA RTX 4060',
    420,
    { vramGb: 8, needsWatts: 550, year: 2023, brand: 'nvidia' },
    { score: 50 }
  ),
  offer(
    'fb-gpu-1080',
    'gpu',
    'gpu:gtx-1080',
    'NVIDIA GTX 1080',
    120,
    { vramGb: 8, needsWatts: 550, year: 2016, brand: 'nvidia' },
    used({
      score: 40,
      title: 'Vendo GTX 1080 Asus Strix, anda perfecta',
      medianUsd: 150,
      belowPct: 20,
    })
  ),
  offer(
    'fb-gpu-3060',
    'gpu',
    'gpu:rtx-3060-12gb',
    'NVIDIA RTX 3060 12 GB',
    250,
    { vramGb: 12, needsWatts: 550, year: 2021, brand: 'nvidia' },
    used({
      slugs: ['gpu:rtx-3060-12gb', 'gpu:rtx-3060'],
      score: 43,
      title: 'Tarjeta gráfica RTX 3060 12gb',
      medianUsd: 260,
      belowPct: 4,
      listing: 'rtx-3060-fb1',
    })
  ),
  offer('zonic-ssd-1tb', 'storage', 'storage:nvme:1000', 'SSD NVMe 1 TB', 130, {
    gb: 1000,
    driveType: 'nvme',
  }),
  offer(
    'fb-hdd-1tb',
    'storage',
    'storage:hdd:1000',
    'Disco rígido 1 TB',
    20,
    { gb: 1000, driveType: 'hdd' },
    used({ medianUsd: null, belowPct: null })
  ),
  offer('zonic-psu-450', 'psu', 'psu:450', 'Fuente 450 W', 40, { watts: 450, certified: false }),
  offer('zonic-psu-650', 'psu', 'psu:650', 'Fuente 650 W', 85, { watts: 650, certified: true }),
  offer('zonic-case', 'case', 'case:basico', 'Gabinete', 45, {}),
]

const abroad = (
  slug: string,
  label: string,
  usd: number,
  over: Partial<PcUsPrice> = {}
): PcUsPrice => ({
  slug,
  role: slug.split(':')[0] as PcRole,
  label,
  store: 'amazon',
  condition: 'new',
  usd,
  medianUsd: usd * 1.1,
  n: 8,
  title: `${label} (US)`,
  url: `https://www.amazon.com/dp/${slug.replace(/\W/g, '').toUpperCase()}`,
  image: null,
  day: '2026-12-22',
  ...over,
})
/** Lo que sale en EE.UU. (`sync_computadoras_eeuu.ts`). */
export const PC_FIXTURE_US: PcUsPrice[] = [
  abroad('cpu:ryzen-5-5600', 'AMD Ryzen 5 5600', 95, {
    store: 'ebay',
    condition: 'used',
    url: 'https://www.ebay.com/sch/i.html?_nkw=AMD%20Ryzen%205%205600',
  }),
  abroad('cpu:ryzen-5-5600', 'AMD Ryzen 5 5600', 100),
  abroad('storage:nvme:1000', 'SSD NVMe 1 TB', 80),
  abroad('gpu:rtx-4060', 'NVIDIA RTX 4060', 300),
  abroad('gpu:rtx-4060', 'NVIDIA RTX 4060', 240, {
    store: 'other',
    seller: 'ItsWorthMore',
    condition: 'used',
    url: 'https://www.google.com/search?q=ItsWorthMore%20NVIDIA%20RTX%204060',
  }),
]

const byId = new Map(PC_FIXTURE_OFFERS.map(row => [row.id, row]))

function build(score: number, ids: string[]): PcBuild {
  const parts = ids.map(id => byId.get(id)!)
  const of = (role: PcRole) => parts.find(part => part.role === role)
  return {
    parts: parts.map(({ role, id, label, priceUsd, condition }) => ({
      role,
      offer: id,
      label,
      priceUsd,
      condition,
    })),
    totalUsd: parts.reduce((sum, part) => sum + part.priceUsd, 0),
    score,
    cpuScore: of('cpu')!.score!,
    gpuScore: of('gpu')?.score ?? of('cpu')!.facts.graphics!,
  }
}

const AM4 = ['zonic-cpu-5600', 'zonic-mother-a520']
const REST = ['zonic-ssd-1tb', 'zonic-psu-650', 'zonic-case']
/** De la más barata a la más cara; el puntaje es el que da `pcScore`. */
export const PC_FIXTURE_BUILDS: PcBuild[] = [
  build(52, [...AM4, 'fb-ram-ddr4', 'fb-gpu-1080', ...REST]), // 670, nuevo y usado
  build(47, [
    'zonic-cpu-8600g',
    'zonic-mother-b650',
    'zonic-ram-ddr5',
    'zonic-ssd-1tb',
    'zonic-psu-450',
    'zonic-case',
  ]), // 815, sin placa
  build(56, [...AM4, 'fb-ram-ddr4', 'zonic-gpu-4060', ...REST]), // 970
  build(56, [...AM4, 'zonic-ram-ddr4', 'zonic-gpu-4060', ...REST]), // 1030, todo nuevo
]
const steps = (choose: (budget: number) => number) => PC_BUDGETS.map(choose)
const MIXED = steps(budget => (budget >= 970 ? 2 : budget >= 670 ? 0 : -1))
const NEW = steps(budget => (budget >= 1030 ? 3 : budget >= 815 ? 1 : -1))
export const PC_FIXTURE_GRID: PcBuildGrid = {
  generatedAt: PC_FIXTURE_DAY,
  budgets: [...PC_BUDGETS],
  builds: PC_FIXTURE_BUILDS,
  grid: Object.fromEntries(
    PC_USES.map(use => [
      use,
      Object.fromEntries(PC_MODES.map(mode => [mode, mode === 'nuevo' ? NEW : MIXED])),
    ])
  ) as PcBuildGrid['grid'],
}

const value = (slug: string, label: string, over: Partial<PcValueRow>): PcValueRow => ({
  slug,
  label,
  score: 50,
  year: 2023,
  vramGb: null,
  newUsd: null,
  newN: 0,
  usedUsd: null,
  usedN: 0,
  newPer100: null,
  usedPer100: null,
  outpriced: false,
  ...over,
})
const days = ['2026-11-24', '2026-12-04', '2026-12-14', '2026-12-23']
const points = (values: number[]) => values.map((index, at) => ({ day: days[at]!, index }))
export const PC_FIXTURE_ANALYSIS: PcAnalysis = {
  generatedAt: PC_FIXTURE_DAY,
  minSample: 5,
  counts: { offers: 4121, stores: 8, newOffers: 3036, usedOffers: 1085 },
  savings: [
    {
      slug: 'ram:ddr4:16',
      role: 'ram',
      label: '16 GB DDR4',
      newUsd: 290,
      newN: 40,
      usedUsd: 165,
      usedN: 31,
      savingUsd: 125,
      savingPct: 43,
    },
    {
      slug: 'gpu:rtx-3060-12gb',
      role: 'gpu',
      label: 'NVIDIA RTX 3060 12 GB',
      newUsd: 390,
      newN: 12,
      usedUsd: 260,
      usedN: 18,
      savingUsd: 130,
      savingPct: 33,
    },
    {
      slug: 'motherboard:h610',
      role: 'motherboard',
      label: 'Mother H610 (LGA1700)',
      newUsd: 90,
      newN: 22,
      usedUsd: 95,
      usedN: 4,
      savingUsd: -5,
      savingPct: -6,
    },
  ],
  savingsByRole: [
    { role: 'ram', n: 6, medianPct: 41 },
    { role: 'gpu', n: 14, medianPct: 29 },
    { role: 'psu', n: 4, medianPct: 28 },
    { role: 'motherboard', n: 8, medianPct: 9 },
  ],
  cpus: [
    value('cpu:ryzen-5-5500', 'AMD Ryzen 5 5500', {
      score: 52,
      year: 2022,
      newUsd: 148,
      newN: 6,
      newPer100: 35.1,
    }),
    value('cpu:core-i5-12400f', 'Intel Core i5-12400F', {
      score: 58,
      year: 2022,
      newUsd: 190,
      newN: 9,
      newPer100: 30.5,
      usedUsd: 140,
      usedN: 5,
      usedPer100: 41.4,
    }),
  ],
  gpus: [
    value('gpu:gtx-1080', 'NVIDIA GTX 1080', {
      score: 40,
      year: 2016,
      vramGb: null,
      usedUsd: 150,
      usedN: 8,
      usedPer100: 26.7,
    }),
    value('gpu:rtx-3060-12gb', 'NVIDIA RTX 3060 12 GB', {
      score: 43,
      year: 2021,
      vramGb: 12,
      usedUsd: 260,
      usedN: 18,
      usedPer100: 16.5,
      newUsd: 390,
      newN: 12,
      newPer100: 11,
    }),
    value('gpu:rtx-4060', 'NVIDIA RTX 4060', {
      vramGb: 8,
      newUsd: 420,
      newN: 30,
      newPer100: 11.9,
      usedUsd: 330,
      usedN: 9,
      usedPer100: 15.2,
    }),
    value('gpu:gt-1030', 'NVIDIA GT 1030', {
      score: 6,
      year: 2017,
      vramGb: 2,
      usedUsd: 45,
      usedN: 9,
      usedPer100: 13.3,
    }),
  ],
  trend: {
    fromDay: '2026-11-24',
    toDay: '2026-12-23',
    days: 29,
    roles: [
      { role: 'gpu', state: 'new', n: 31, pct: -2, points: points([100, 99.6, 99, 98]) },
      { role: 'ram', state: 'new', n: 8, pct: 3, points: points([100, 101, 102, 103]) },
      { role: 'cpu', state: 'used', n: 7, pct: 0, points: points([100, 100, 100, 100]) },
    ],
    parts: [
      {
        slug: 'ram:ddr5:16',
        role: 'ram',
        label: '16 GB DDR5',
        state: 'new',
        fromUsd: 190,
        toUsd: 212,
        pct: 12,
      },
      {
        slug: 'gpu:rtx-4060',
        role: 'gpu',
        label: 'NVIDIA RTX 4060',
        state: 'used',
        fromUsd: 360,
        toUsd: 330,
        pct: -8,
      },
    ],
  },
  budgets: [
    {
      budgetUsd: 500,
      nuevo: null,
      mixto: null,
      armed: { n: 60, medianUsd: 480, medianScore: 37, topScore: 52 },
    },
    {
      budgetUsd: 800,
      nuevo: null,
      mixto: PC_FIXTURE_BUILDS[0]!,
      armed: { n: 44, medianUsd: 790, medianScore: 46, topScore: 60 },
    },
    {
      budgetUsd: 1000,
      nuevo: PC_FIXTURE_BUILDS[1]!,
      mixto: PC_FIXTURE_BUILDS[2]!,
      armed: { n: 30, medianUsd: 980, medianScore: 52, topScore: 66 },
    },
    { budgetUsd: 1500, nuevo: PC_FIXTURE_BUILDS[3]!, mixto: PC_FIXTURE_BUILDS[2]!, armed: null },
  ],
}
