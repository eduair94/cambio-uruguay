// Las secciones de /videos-de-tiktok-uruguay, con el nombre que ve el lector. Las claves son las de
// classes/tiktokuy/sections.ts (tests/unit/tiktokUySectionsParity.test.ts).
export const TIKTOK_UY_SECTIONS = Object.freeze([
  { key: 'bolsillo', label: 'Plata y precios', icon: 'mdi-cash-multiple' },
  { key: 'trabajo', label: 'Trabajo', icon: 'mdi-briefcase-outline' },
  { key: 'tramites', label: 'Trámites y derechos', icon: 'mdi-file-document-check-outline' },
  { key: 'vivienda', label: 'Vivienda', icon: 'mdi-home-outline' },
  { key: 'vivir', label: 'Vivir en Uruguay', icon: 'mdi-account-group-outline' },
  { key: 'lugares', label: 'Lugares y paseos', icon: 'mdi-map-marker-outline' },
  { key: 'historia', label: 'Historia y curiosidades', icon: 'mdi-book-open-variant' },
  { key: 'comida', label: 'Comida', icon: 'mdi-silverware-fork-knife' },
  { key: 'transporte', label: 'Autos y transporte', icon: 'mdi-car-outline' },
  { key: 'actualidad', label: 'Actualidad', icon: 'mdi-newspaper-variant-outline' },
] as const)

export type TiktokUySectionKey = (typeof TIKTOK_UY_SECTIONS)[number]['key']

const labels = new Map<string, string>(TIKTOK_UY_SECTIONS.map(({ key, label }) => [key, label]))
export const tiktokUySectionLabel = (key: string): string => labels.get(key) ?? key
