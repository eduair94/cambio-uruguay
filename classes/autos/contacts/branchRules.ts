// Espejo de app/utils/carBranchRules.ts con prueba de paridad en tests/autos/dealerWeb.test.ts.
export const CAR_BRANCH_RULES = {
  'arispe-prado': {
    name: 'G Arispe Automotores',
    office: 'Prado',
    department: 'Montevideo',
    neighborhood: 'Prado',
    url: 'https://garispe.com/',
    evidence: 'catalog_link',
  },
  'fidocar-costa': {
    name: 'Usados Fidocar',
    office: 'Ciudad de la Costa',
    department: 'Canelones',
    neighborhood: 'General Líber Seregni',
    url: 'https://www.usadosfidocar.com.uy/contacto',
    evidence: 'address',
  },
  'silca-cruces': {
    name: 'Silca',
    office: 'Tres Cruces',
    department: 'Montevideo',
    neighborhood: 'Tres Cruces',
    url: 'https://silca.uy/usados/',
    evidence: 'address',
  },
  'silca-piedras': {
    name: 'Silca',
    office: 'Las Piedras',
    department: 'Canelones',
    neighborhood: 'Las Piedras',
    url: 'https://silca.uy/usados/',
    evidence: 'address',
  },
} as const
