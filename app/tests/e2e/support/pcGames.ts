import type { PcGame, PcGameNeed } from '../../../utils/pcGames'

const need = (over: Partial<PcGameNeed>): PcGameNeed => ({
  cpu: 20,
  gpu: 10,
  vramGb: null,
  ramGb: 8,
  storageGb: 60,
  rt: false,
  cpuText: 'Intel Core i5-8400 / AMD Ryzen 3 3300X',
  gpuText: 'NVIDIA GeForce GTX 1060 3 GB / AMD Radeon RX 580 4 GB',
  ...over,
})
const game = (rank: number, name: string, min: PcGameNeed, rec: PcGameNeed): PcGame => ({
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  name,
  source: 'steam',
  url: 'https://store.steampowered.com/app/1/',
  image: null,
  year: 2025,
  rank,
  min,
  rec,
  readAt: '2026-12-28T00:00:00.000Z',
})

/** Contra una i5-12400F con RTX 5050 de 8 GB y 16 GB: cumple todo, lo mínimo y nada. */
export const PC_GAMES: PcGame[] = [
  game(1, 'Resident Evil 4', need({}), need({ gpu: 30, ramGb: 16 })),
  game(
    2,
    'Cyberpunk 2077',
    need({ cpu: null, cpuText: '6 núcleos a 3,5 GHz' }),
    need({ cpu: null, gpu: 70, vramGb: 12, gpuText: 'NVIDIA GeForce RTX 4070' })
  ),
  game(3, 'Juego imposible', need({ gpu: 95, ramGb: 64 }), need({ gpu: 99, ramGb: 64 })),
]
