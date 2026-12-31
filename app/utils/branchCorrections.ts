/** Field-level corrections: keep the source row intact and never mask an unseen update. */
export interface BranchFieldSource {
  publisher: string
  url: string
  verifiedAt: string
  note: 'phone-conflict' | 'hours-refresh' | 'bank-hours'
  /** Lo que dice el registro del BCU, cuando la página sigue a la casa (`bank-hours`). */
  registry?: string
}

export type BranchFieldSources = Partial<Record<'phone' | 'hours', BranchFieldSource>>

interface CorrectableBranch {
  origin: string
  id: string
  address: string
  dept: string
  phone: string
  hours: string
  lat?: number
  lng?: number
  mapUrl?: string
  fieldSources?: BranchFieldSources
}

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()
const officialContact = 'https://cambioprincipal.com.uy/contacto/'

interface PlaceCorrection {
  origin: string
  id: string
  address: string
  /** The wrong values we saw. If the source changes them, the correction stops applying. */
  observed: { lat: number; lng: number; dept: string }
  lat?: number
  lng?: number
  dept?: string
  /** The full street address, when the source only has a fragment of it. */
  fullAddress?: string
  /** Where the right value was read, and when. */
  source: string
  verifiedAt: string
}

/**
 * Branches whose stored point (or department) is plainly wrong and that no BCU pin can reach:
 * the banks, OCA and Cambilex rows come from their own feeds, not from `research.json`.
 */
export const PLACE_CORRECTIONS: readonly PlaceCorrection[] = [
  {
    // Drawn in Buenos Aires. The row's own Maps link resolves to this corner.
    origin: 'cambilex',
    id: 'cambilex-82',
    address: 'Piedras 249 esq. Pérez Castellanos',
    observed: { lat: -34.6111207, lng: -58.37766399999998, dept: 'MONTEVIDEO' },
    lat: -34.9059767,
    lng: -56.2114157,
    source: 'https://goo.gl/maps/8JfoBVubBesxSCmh8',
    verifiedAt: '2026-12-24',
  },
  {
    // The feed lost both minus signs.
    origin: 'oca',
    id: 'oca-local-autoservicio-metraje-portones',
    address: 'Portones Shopping : Avda Italia 5775 Local 2 Primer nivel',
    observed: { lat: 34.881561, lng: 56.081081, dept: 'MONTEVIDEO' },
    lat: -34.881561,
    lng: -56.081081,
    source: 'https://www.google.com/maps/place/OCA/@-34.8816036,-56.0811737,17z',
    verifiedAt: '2026-12-24',
  },
  {
    // 44 km inland from the shopping.
    origin: 'oca',
    id: 'oca-shopping-costa-urbana',
    address: 'Av. Giannattasio Km: 21 local 131-b',
    observed: { lat: -34.525639, lng: -56.286488, dept: 'CANELONES' },
    lat: -34.8402086,
    lng: -55.9930474,
    source: 'https://www.google.com/maps/place/OCA/@-34.8402086,-55.9930474,17z',
    verifiedAt: '2026-12-24',
  },
  {
    // Drawn 85 km away, near Nueva Palmira.
    origin: 'scotiabank',
    id: '1128-53',
    address: 'Gral. Flores 429',
    observed: { lat: -33.86001, lng: -58.404737, dept: 'COLONIA' },
    lat: -34.470336,
    lng: -57.8456375,
    source: 'https://www.google.com/maps/place/Scotiabank+Uruguay/@-34.470336,-57.8456375,17z',
    verifiedAt: '2026-12-24',
  },
  {
    // Right point, wrong department: the BCU files this Carrasco branch under Rivera.
    origin: 'cambio_sir',
    id: '2557-14',
    address: 'Avenida Arocena 1649 local 003',
    observed: { lat: -34.88765941642393, lng: -56.058277912182945, dept: 'RIVERA' },
    dept: 'MONTEVIDEO',
    source: 'https://www.cambiosir.com.uy/',
    verifiedAt: '2026-12-24',
  },
  {
    // The BCU row says only "av". The casa's site and Google Maps give the street, with the same
    // phone as the BCU. The point is the pin of `research.json` (2589-5).
    origin: 'alter_cambio',
    id: '2589-5',
    address: 'av',
    observed: { lat: -34.8807712, lng: -56.0621293, dept: 'MONTEVIDEO' },
    fullAddress: 'Av. Alfredo Arocena 2005 esq. Mones Roses',
    source: 'https://altercambio.com.uy/',
    verifiedAt: '2026-12-25',
  },
  {
    // Stored with the point of the other Misiones branch (1482, cambilex-121), a block away.
    origin: 'cambilex',
    id: 'cambilex-140',
    address: 'Misiones 1414 entre Rincón y 25 de mayo',
    observed: { lat: -34.9062695, lng: -56.20666449999999, dept: 'MONTEVIDEO' },
    lat: -34.906755,
    lng: -56.206347,
    source: 'https://goo.gl/maps/QJsXnR4N9tNzGeF38',
    verifiedAt: '2026-12-28',
  },
  {
    // Stored with the point of «Bergalli y Santa Teresa» (cambilex-38), 430 m away. Google Maps
    // has this one with the same phone as the row.
    origin: 'cambilex',
    id: 'cambilex-50',
    address: 'Sarandí s/n esq. Román Bergalli',
    observed: { lat: -34.9047746, lng: -54.9532083, dept: 'MALDONADO' },
    lat: -34.9046477,
    lng: -54.9578847,
    source: 'https://goo.gl/maps/q5WkCeEDvmn4EereA',
    verifiedAt: '2026-12-28',
  },
]

interface DuplicateBranch {
  origin: string
  id: string
  address: string
  /** The row of the same counter that stays. */
  sameAs: { id: string; address: string }
  source: string
  verifiedAt: string
}

/** One counter the BCU lists twice. Only when the casa's own site lists it once. */
export const DUPLICATE_BRANCHES: readonly DuplicateBranch[] = [
  {
    // Same address, same two phones. The casa lists one branch there, «Carrasco».
    origin: 'cambio_sir',
    id: '2557-14',
    address: 'Avenida Arocena 1649 local 003',
    sameAs: { id: '2557-3', address: 'Avda. Arocena 1649 Local 003' },
    source: 'https://www.cambiosir.com.uy/',
    verifiedAt: '2026-12-28',
  },
]

/** Drops the repeated row, and only while both rows still say what they said when verified. */
export function dropDuplicateBranches<T extends { origin: string; id: string; address: string }>(
  branches: readonly T[]
): T[] {
  const has = (origin: string, id: string, address: string) =>
    branches.some(
      b => b.origin === origin && b.id === id && normalize(b.address) === normalize(address)
    )
  const repeated = DUPLICATE_BRANCHES.filter(
    d => has(d.origin, d.id, d.address) && has(d.origin, d.sameAs.id, d.sameAs.address)
  )
  return branches.filter(b => !repeated.some(d => d.origin === b.origin && d.id === b.id))
}

interface BankHoursCorrection {
  id: string
  /** Cómo la nombra la página: «Aiguá». */
  name: string
  /** El horario del BCU que vimos. Si el BCU lo cambia, la corrección deja de aplicarse. */
  observed: string
  hours: string
  /** En una fila que junta dos locales, el tramo del que no coincide: lo que dice el aviso. */
  own?: { observed: string; hours: string }
}

const BROU_HOURS_READ = '2026-12-27'
const BROU_BRANCHES_URL = 'https://www.brou.com.uy/sucursales-y-servicios'

/**
 * Sucursales del BROU donde el banco publica otro horario que el registro del BCU. Manda el banco,
 * que es quien abre la puerta, y la fila dice al lado qué figura en el BCU. El 27/12/2026 se
 * compararon las 113 filas; el resto coincide.
 */
export const BROU_HOURS_CORRECTIONS: readonly BankHoursCorrection[] = [
  {
    id: '1001-1',
    name: 'Aiguá',
    observed: 'Lunes, Miercoles y Viernes de 13 a 18hs',
    hours: 'Martes y Viernes de 13 a 18 hs.',
  },
  {
    id: '1001-9',
    name: 'Cerro Chato',
    observed: 'Lunes, Martes y Jueves de 13 a 18 hs.',
    hours: 'Lunes, Miércoles y Jueves de 13 a 18 hs.',
  },
  {
    id: '1001-25',
    name: 'Terminal Mercedes',
    observed: 'Lunes a Viernes de 13 a 18 hs./Lunes a Viernes de 13 a 18 hs.',
    hours: 'Lunes a Viernes de 13 a 18 hs. / Terminal: Lunes y Jueves de 13 a 18 hs.',
    own: {
      observed: 'Lunes a Viernes de 13 a 18 hs.',
      hours: 'Lunes y Jueves de 13 a 18 hs.',
    },
  },
  {
    id: '1001-31',
    name: 'Olimar',
    observed: 'Lunes, Miercoles y Viernes de 13 a 18hs',
    hours: 'Martes y Viernes de 13 a 18 hs.',
  },
  {
    id: '1001-39',
    name: 'Quebracho',
    observed: 'Lunes, Miércoles y Viernes de 13 a 18hs',
    hours: 'Martes y Viernes de 13 a 18 hs.',
  },
  {
    id: '1001-59',
    name: 'Vergara',
    observed: 'Lunes, Miércoles y Viernes de 13 a 18 hs.',
    hours: 'Lunes y Jueves de 13 a 18 hs.',
  },
  {
    id: '1001-64',
    name: 'Conchillas',
    observed: 'Lunes, Miércoles y Viernes de 13 a 18 hs.',
    hours: 'Martes y Viernes de 13 a 18 hs.',
  },
  {
    id: '1001-76',
    name: 'Velázquez',
    observed: 'Lunes y Jueves de 13a 18 hs.',
    hours: 'Martes y Viernes de 13 a 18 hs.',
  },
  {
    id: '1001-184',
    name: 'Nuevo Centro Shopping',
    observed: 'Lunes a Viernes de 13 a 18 hs./ Lunes a Viernes de 10 a 20 hs.',
    hours: 'Lunes a Viernes de 13 a 18 hs.',
    own: {
      observed: 'Lunes a Viernes de 10 a 20 hs.',
      hours: 'Lunes a Viernes de 13 a 18 hs.',
    },
  },
  {
    id: '1001-201',
    name: 'Punta Carretas Shopping',
    observed: 'Lunes a viernes de 10 a 20 hs.',
    hours: 'Lunes a Viernes de 13 a 18 hs.',
  },
]

export const GALES_READ = '2026-12-31'
export const GALES_BRANCHES_URL = 'https://www.gales.com.uy/sucursales'

/**
 * Sucursales de Cambio Gales donde la casa publica otro horario que el registro del BCU: nueve de
 * las trece, comparadas el 31/12/2026. En las otras cuatro coinciden.
 */
export const GALES_HOURS_CORRECTIONS: readonly BankHoursCorrection[] = [
  {
    id: '2566-1',
    name: 'Centro',
    observed: 'Lunes a Viernes de 9:30 a 18:30 - Sábados de 9:30 a 13',
    hours: 'Lunes a Viernes de 9:30 a 18 - Sábados de 9:30 a 13',
  },
  {
    id: '2566-4',
    name: 'Ciudad Vieja',
    observed: 'Lunes a Viernes de 10 a 18',
    hours: 'Lunes a Viernes de 9:30 a 18',
  },
  {
    id: '2566-5',
    name: 'World Trade Center',
    observed: 'Lunes a Viernes de 9 a 20 - Sábados de 9 a 15',
    hours: 'Lunes a Viernes de 9:30 a 18 - Sábados de 9:30 a 13',
  },
  {
    id: '2566-6',
    name: 'Pocitos',
    observed: 'Lunes a Viernes de 9:30 a 18:30 - Sábados de 9:30 a 13',
    hours: 'Lunes a Viernes de 9:30 a 18 - Sábados de 9:30 a 13',
  },
  {
    id: '2566-7',
    name: 'Carrasco',
    observed: 'Lunes a Viernes de 9 a 20 - Sábados de 9:30 a 13',
    hours: 'Lunes a Viernes de 10 a 18:30 - Sábados de 10 a 13:30',
  },
  {
    id: '2566-8',
    name: 'Reus',
    observed: 'Lunes a Viernes de 9 a 17 - Sábados de 9:30 a 13',
    hours: 'Lunes a Viernes de 9 a 17:30 - Sábados de 9:30 a 13',
  },
  {
    id: '2566-10',
    name: 'Portal Américas',
    observed: 'Lunes a Viernes de 9 a 20 - Sábados de 10 a 17:30',
    hours: 'Lunes a Viernes de 10 a 20 - Sábados de 10 a 17',
  },
  {
    id: '2566-17',
    name: 'Casino Carrasco',
    observed: 'DOMINGOS A JUEVES: DE 19 A 3 - VIERNES Y SABADOS: DE 20 A 4',
    hours: 'Lunes a Domingos de 13 a 5 am',
  },
  {
    id: '2566-18',
    name: 'Chuy',
    observed: 'Lunes a Viernes: 9:30 - 18:30 // Sábados: 9:30 - 13:30',
    hours: 'Lunes a Viernes de 9:30 a 18 - Sábados de 9:30 a 13',
  },
]

/** Las casas y bancos cuyo sitio se comparó sucursal por sucursal con el registro del BCU. */
const OWN_HOURS: Readonly<
  Record<string, { source: Omit<BranchFieldSource, 'note'>; rows: readonly BankHoursCorrection[] }>
> = {
  brou: {
    source: { publisher: 'BROU', url: BROU_BRANCHES_URL, verifiedAt: BROU_HOURS_READ },
    rows: BROU_HOURS_CORRECTIONS,
  },
  gales: {
    source: { publisher: 'Cambio Gales', url: GALES_BRANCHES_URL, verifiedAt: GALES_READ },
    rows: GALES_HOURS_CORRECTIONS,
  },
}

function correctBankHours<T extends CorrectableBranch>(branch: T): T {
  const own = Object.hasOwn(OWN_HOURS, branch.origin) ? OWN_HOURS[branch.origin] : undefined
  const fix = own?.rows.find(c => c.id === branch.id)
  if (!own || !fix || normalize(branch.hours) !== normalize(fix.observed)) return branch
  return {
    ...branch,
    hours: fix.hours,
    fieldSources: {
      ...branch.fieldSources,
      hours: {
        ...own.source,
        note: 'bank-hours',
        registry: fix.observed,
      },
    },
  }
}

const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 1e-5

function correctPlace<T extends CorrectableBranch>(branch: T): T {
  const fix = PLACE_CORRECTIONS.find(c => c.origin === branch.origin && c.id === branch.id)
  if (
    !fix ||
    normalize(branch.address) !== normalize(fix.address) ||
    normalize(branch.dept) !== normalize(fix.observed.dept) ||
    !near(branch.lat, fix.observed.lat) ||
    !near(branch.lng, fix.observed.lng)
  ) {
    return branch
  }
  const corrected = {
    ...branch,
    dept: fix.dept ?? branch.dept,
    address: fix.fullAddress ?? branch.address,
  }
  if (fix.lat !== undefined && fix.lng !== undefined) {
    corrected.lat = fix.lat
    corrected.lng = fix.lng
    // The stored link can carry the same wrong coordinates.
    corrected.mapUrl = `https://www.google.com/maps/search/?api=1&query=${fix.lat},${fix.lng}`
  }
  return corrected
}

/**
 * Verified 2026-09-14: BCU institution 2456 and the casa's contact page agree on
 * 46224521; BCU branch 2456-1 still says 26224521. The fresh branch response and
 * the casa agree on weekdays 08–18, while our stored row has an older schedule.
 * Match identity AND the observed old value. A future different source value
 * must surface for review, rather than be hidden behind this dated correction.
 */
export function applyBranchCorrections<T extends CorrectableBranch>(
  input: T
): T & { fieldSources?: BranchFieldSources } {
  const branch = correctBankHours(correctPlace(input))
  if (
    branch.origin !== 'cambio_principal' ||
    branch.id !== '2456-1' ||
    normalize(branch.dept) !== 'rivera' ||
    normalize(branch.address) !== 'treinta y tres orientales 1146 - rivera'
  ) {
    return branch
  }

  const corrected = { ...branch, fieldSources: { ...branch.fieldSources } }
  if (branch.phone.replace(/\D/g, '') === '26224521') {
    corrected.phone = '4622 4521'
    corrected.fieldSources.phone = {
      publisher: 'Cambio Principal',
      url: officialContact,
      verifiedAt: '2026-09-14',
      note: 'phone-conflict',
    }
  }
  if (normalize(branch.hours) === 'lunes a viernes 8:30 a 17:30 y sábado de 08:00 a 12:00') {
    corrected.hours = 'Lunes a Viernes 8:00 a 18:00'
    corrected.fieldSources.hours = {
      publisher: 'Cambio Principal',
      url: officialContact,
      verifiedAt: '2026-09-14',
      note: 'hours-refresh',
    }
  }
  return corrected
}
