/** One card of `<EquiparVariantBands>`: what equipar's and movilidad's catalog items both carry. */
export interface VariantBandItem {
  key: string
  variantLabel: string
  newBand: { median: number; p25: number; p75: number; n: number } | null
  usedBand: { median: number; n: number } | null
  usedSavingPct: number | null
}
