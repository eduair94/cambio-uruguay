/** Field-level corrections: keep the source row intact and never mask an unseen update. */
export interface BranchFieldSource {
  publisher: string
  url: string
  verifiedAt: string
  note: 'phone-conflict' | 'hours-refresh'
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
]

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
  const branch = correctPlace(input)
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
