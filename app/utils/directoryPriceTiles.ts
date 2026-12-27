/** Una cifra de «Cuánto se pide hoy» (components/directory/PriceTiles.vue), ya escrita. */
export interface DirectoryPriceTile {
  key: string
  label: string
  median: string
  /** La mitad del medio de los avisos: «(US$ 9.000 a 14.500)». */
  range: string
  /** «14 avisos». */
  n: string
  /** Es el filtro puesto en la lista. */
  active: boolean
}
