import { describe, expect, it } from 'vitest'
import {
  computerFilterChips,
  computerFilterMatches,
  computerGpuLabel,
  computerListInMemory,
  computerMatch,
  computerNormalizeQuery,
  computerQueryParams,
  computerQueryWithout,
} from '~/utils/computadoras'
import type { ComputerPublicListing } from '~/utils/computadorasPublic'
import {
  pcGameNeeds,
  pcGameReason,
  pcGameRequirementRows,
  pcGameSearch,
  pcGameVerdict,
  pcNeedChecks,
  pcNeedMatch,
  type PcGame,
  type PcGameNeed,
} from '~/utils/pcGames'

const TODAY = '2026-12-28'

const need = (over: Partial<PcGameNeed> = {}): PcGameNeed => ({
  cpu: null,
  gpu: null,
  vramGb: null,
  ramGb: null,
  storageGb: null,
  rt: false,
  cpuText: null,
  gpuText: null,
  ...over,
})
const game = (name: string, rank: number, over: Partial<PcGame> = {}): PcGame => ({
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name,
  source: 'steam',
  url: 'https://store.steampowered.com/app/1/',
  image: null,
  year: 2023,
  rank,
  min: need({ cpu: 40, gpu: 25, ramGb: 8 }),
  rec: need({ cpu: 50, gpu: 35, vramGb: 8, ramGb: 16 }),
  readAt: '2026-12-28T00:00:00.000Z',
  ...over,
})

/** La PC con la que empezó todo: Ryzen 7 3700X, 32 GB y una RTX 2060 de 6 GB. */
const pc = (over: Record<string, unknown> = {}): ComputerPublicListing =>
  ({
    slug: 'fb-1',
    kind: 'desktop',
    kindGroup: 'computer',
    lastSeen: TODAY,
    title: 'PC gamer',
    cpuBrand: 'amd',
    cpu: { brand: 'amd', family: 'ryzen-7', model: '3700X', label: 'AMD Ryzen 7 3700X' },
    gpu: { brand: 'nvidia', model: 'RTX 2060', label: 'RTX 2060', vramGb: 6, integrated: false },
    gpuModel: 'rtx-2060',
    gpuDedicated: true,
    ramGb: 32,
    storage: [],
    performance: { score: 50, cpu: 59, gpu: 40, ram: 80, storage: 50, approx: false },
    ...over,
  }) as unknown as ComputerPublicListing

const integrated = { brand: 'intel', model: null, label: 'Intel', vramGb: null, integrated: true }
const MACHINES: Record<string, ComputerPublicListing> = {
  dueño: pc(),
  'sin RAM declarada': pc({ ramGb: null }),
  'poca RAM': pc({ ramGb: 8 }),
  'procesador sin modelo': pc({
    cpu: { family: 'core-i7', model: null },
    performance: { score: 20, cpu: 20, gpu: 40 },
  }),
  'placa sin memoria': pc({ gpu: { model: 'RTX 3060', vramGb: null, integrated: false } }),
  'placa con piso de 8 GB': pc({
    gpu: { model: 'RTX 3060', vramGb: null, vramFloorGb: 8, integrated: false },
    gpuModel: 'rtx-3060',
  }),
  'sin placa nombrada': pc({ gpu: null, gpuModel: null, gpuDedicated: null, performance: null }),
  integrada: pc({
    gpu: integrated,
    gpuModel: null,
    gpuDedicated: false,
    performance: { score: 30, cpu: 59, gpu: 5 },
  }),
  mac: pc({ cpuBrand: 'apple', performance: { score: 90, cpu: 90, gpu: 90 } }),
  'RX 580': pc({ gpu: { model: 'RX 580', vramGb: 8, integrated: false }, gpuModel: 'rx-580' }),
  'RX 6600': pc({ gpu: { model: 'RX 6600', vramGb: 8, integrated: false }, gpuModel: 'rx-6600' }),
}
const NEEDS: Record<string, PcGameNeed> = {
  nada: need(),
  liviano: need({ cpu: 10, gpu: 3, vramGb: 1, ramGb: 4 }),
  medio: need({ cpu: 40, gpu: 25, ramGb: 16 }),
  'con 8 GB de video': need({ gpu: 38, vramGb: 8 }),
  'sólo memoria de video': need({ vramGb: 4 }),
  'poca memoria de video': need({ vramGb: 1 }),
  'trazado de rayos': need({ rt: true }),
  imposible: need({ cpu: 99, gpu: 99 }),
}

describe('el veredicto y el filtro son la misma regla', () => {
  for (const [machine, row] of Object.entries(MACHINES))
    for (const [asked, wanted] of Object.entries(NEEDS))
      it(`${machine} · ${asked}`, () => {
        const reaches = Object.values(pcNeedChecks(row, wanted)).every(check => check === true)
        expect(computerFilterMatches({ $and: pcNeedMatch(wanted) }, row)).toBe(reaches)
      })
  it('también con los dos niveles juntos, publique el juego uno o los dos', () => {
    const levels = [...Object.values(NEEDS), null]
    for (const row of Object.values(MACHINES))
      for (const min of levels)
        for (const rec of levels) {
          const verdict = pcGameVerdict(row, { min, rec })
          const kept = (level: 'min' | 'rec') => {
            const needs = pcGameNeeds({ min, rec }, level)
            return !!needs && computerFilterMatches({ $and: needs.flatMap(pcNeedMatch) }, row)
          }
          const passes = verdict?.state === 'min' || verdict?.state === 'rec'
          expect(kept('min')).toBe(passes)
          expect(kept('rec')).toBe(passes && !verdict.short.length)
        }
  })
})

describe('pcGameVerdict', () => {
  it('dice hasta dónde llega y qué pieza se queda corta', () => {
    const verdict = pcGameVerdict(pc(), game('Resident Evil Requiem', 1))!
    expect(verdict).toEqual({ state: 'min', parts: [], short: ['vram'], uncompared: [] })
    expect(pcGameReason(verdict)).toEqual({
      text: 'No llega a lo recomendado por:',
      parts: ['Memoria de la placa'],
    })
    expect(pcGameVerdict(pc({ gpu: { model: 'RTX 2070', vramGb: 8 } }), game('X', 1))?.state).toBe(
      'rec'
    )
  })

  it('un dato que el aviso no trae no es un «no»', () => {
    const verdict = pcGameVerdict(MACHINES['sin RAM declarada']!, game('X', 1))!
    expect(verdict).toMatchObject({ state: 'unknown', parts: ['ram'] })
    expect(pcGameVerdict(MACHINES['procesador sin modelo']!, game('X', 1))?.parts).toEqual(['cpu'])
    // Pero si algo seguro no llega, es que no.
    expect(
      pcGameVerdict(pc({ ramGb: null, performance: { cpu: 10, gpu: 40 } }), game('X', 1))
    ).toMatchObject({ state: 'no', parts: ['cpu'] })
  })

  it('para lo recomendado separa lo que no llega de lo que no se sabe', () => {
    const verdict = pcGameVerdict(MACHINES['placa sin memoria']!, game('X', 1))!
    expect(verdict).toEqual({
      state: 'min',
      parts: [],
      short: ['vram'],
      unsure: true,
      uncompared: [],
    })
    expect(pcGameReason(verdict).text).toBe('Para saber si llega a lo recomendado falta:')
  })

  it('una Mac nunca corre requisitos de Windows', () => {
    expect(pcGameVerdict(MACHINES.mac!, game('X', 1))).toMatchObject({
      state: 'no',
      parts: ['mac'],
    })
  })
})

describe('un juego que no nombra una pieza comparable', () => {
  const only = (vramGb: number) => game('X', 1, { min: need({ cpu: 20, vramGb }), rec: null })
  it('una placa integrada no cumple un pedido de memoria de video', () => {
    expect(pcGameVerdict(MACHINES.integrada!, only(4))).toMatchObject({
      state: 'no',
      parts: ['vram'],
    })
    expect(pcGameVerdict(MACHINES.integrada!, only(1))).toMatchObject({
      state: 'min',
      uncompared: ['gpu'],
    })
  })
  it('dice qué no comparó', () => {
    const verdict = pcGameVerdict(
      pc(),
      game('X', 1, { min: need({ gpu: 10 }), rec: need({ gpu: 20 }) })
    )!
    expect(verdict).toMatchObject({ state: 'rec', uncompared: ['cpu'] })
    expect(pcGameReason(verdict).text).toBe('Lo que pudimos comparar llega.')
  })
})

describe('pcGameSearch', () => {
  const games = [
    game('Grand Theft Auto V Enhanced', 5),
    game('Resident Evil 4', 40),
    game('Resident Evil 2', 30),
    game('Resident Evil Requiem', 10),
    game('Counter-Strike 2', 1),
    game("Baldur's Gate 3", 20),
    game('Red Dead Redemption 2', 6),
    game('F1 25', 60),
    game('DARK SOULS III', 70),
  ]
  const find = (text: string) => pcGameSearch(games, text, 5).map(({ name }) => name)
  it.each([
    ['resident evil', ['Resident Evil Requiem', 'Resident Evil 2', 'Resident Evil 4']],
    ['re4', ['Resident Evil 4']],
    ['gta 5', ['Grand Theft Auto V Enhanced']],
    ['gta v', ['Grand Theft Auto V Enhanced']],
    ['cs2', ['Counter-Strike 2']],
    ['baldurs', ["Baldur's Gate 3"]],
    ['red de', ['Red Dead Redemption 2']],
    ['f1 25', ['F1 25']],
    ['ds3', ['DARK SOULS III']],
    ['zzz', []],
  ])('%s', (text, expected) => expect(find(text)).toEqual(expected))
  it('sin texto, los más jugados', () => expect(find('')[0]).toBe('Counter-Strike 2'))
})

describe('los requisitos en pantalla', () => {
  it('sólo las filas que el juego publica', () => {
    const rows = pcGameRequirementRows({ min: need({ cpuText: 'i5-8500', ramGb: 16 }), rec: null })
    expect(rows).toEqual([
      { part: 'Procesador', min: 'i5-8500', rec: '—' },
      { part: 'Memoria RAM', min: '16 GB', rec: '—' },
    ])
  })
})

describe('el filtro del directorio', () => {
  const q = (raw: Record<string, unknown>) => computerNormalizeQuery(raw)
  const query = q({ juego: 'resident-evil-4,gta-v', juegoNivel: 'rec' })

  it('viaja en la URL, y el nivel sólo con un juego', () => {
    expect(computerQueryParams(query)).toEqual({
      juego: 'gta-v,resident-evil-4',
      juegoNivel: 'rec',
    })
    expect(computerQueryParams(q({ juegoNivel: 'rec' }))).toEqual({})
    expect(computerQueryParams(computerQueryWithout(query, ['juego']))).toEqual({})
  })

  it('el chip nombra todos los juegos', () => {
    const facets = { games: [{ value: 'gta-v', label: 'GTA V' }] } as never
    expect(computerFilterChips(query, facets).map(chip => chip.label)).toEqual([
      'Corre GTA V y Resident evil 4 con lo recomendado',
    ])
  })

  it('un juego que no se conoce no devuelve avisos, y convive con los demás filtros', () => {
    const rows = [pc(), pc({ slug: 'fb-2', ramGb: 4 })]
    const total = (raw: Record<string, unknown>, games: PcGameNeed[] | null = null) =>
      computerListInMemory(rows, null, q(raw), TODAY, games).total
    expect(total({ juego: 'no-existe' })).toBe(0)
    expect(total({ juego: 'x' }, [need({ ramGb: 8 })])).toBe(1)
    expect(total({ juego: 'x', vramMin: '6' }, [need({ ramGb: 8 })])).toBe(1)
    expect(total({ juego: 'x', vramMin: '8' }, [need({ ramGb: 8 })])).toBe(0)
    expect(total({})).toBe(2)
  })

  it('la memoria mínima cuenta el piso de fábrica', () => {
    const match = computerMatch(q({ vramMin: '8' }), TODAY, 4)
    expect(computerFilterMatches(match, MACHINES['placa con piso de 8 GB'])).toBe(true)
    expect(computerFilterMatches(match, pc())).toBe(false)
  })
})

describe('la memoria de la placa en su nombre', () => {
  it('va con el modelo, no después de la aclaración', () => {
    const label = (gpu: object) => computerGpuLabel({ gpu } as never)
    expect(label({ label: 'RTX 2060', vramGb: 6 })).toBe('RTX 2060 6 GB')
    expect(label({ label: 'RTX 3050 (de notebook)', vramGb: 4 })).toBe(
      'RTX 3050 4 GB (de notebook)'
    )
    expect(label({ label: 'RTX 3060 12 GB', vramGb: 12 })).toBe('RTX 3060 12 GB')
    expect(label({ label: 'RTX 2060', vramGb: 6, vramInferred: true })).toBe('RTX 2060 ≈6 GB')
    expect(label({ label: 'RTX 3060', vramGb: null })).toBe('RTX 3060')
  })
})
