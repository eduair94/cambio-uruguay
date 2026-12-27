// La localidad de una sucursal, tal como la carga el BCU, a veces es «Montevideo» en una casa de
// Rivera, Rocha, Artigas, Salto, Tacuarembó o Maldonado (ocho sucursales activas el 27/12/2026). El
// departamento de esas filas coincide con su dirección, así que lo que sobra es la localidad: se
// deja vacía en vez de adivinar la ciudad. Donde lo mal cargado es el departamento, lo arregla antes
// `PLACE_CORRECTIONS` (branchCorrections.ts).
//
// PURO: lo usan las rutas de Nitro, las páginas y vitest.
import { applyBranchCorrections } from './branchCorrections'
import type { RegistryResponse } from './bcuRegistry'

const plain = (value: string) =>
  value.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase()

/** La localidad, o `''` cuando contradice al departamento. */
export function trustedLocality(
  locality: string | null | undefined,
  dept: string | null | undefined
): string {
  const text = String(locality ?? '').trim()
  const department = plain(String(dept ?? ''))
  return plain(text) === 'montevideo' && department && department !== 'montevideo' ? '' : text
}

/** «Las Piedras, CANELONES»; sin localidad, o si se llama igual que el departamento, uno solo. */
export function localityAndDept(branch: { locality?: string; dept?: string }): string {
  const locality = branch.locality?.trim() ?? ''
  const dept = branch.dept?.trim() ?? ''
  if (!locality || !dept) return locality || dept
  return plain(locality) === plain(dept) ? locality : `${locality}, ${dept}`
}

/** El registro del BCU con el lugar de cada sucursal corregido, para todo lo que lo lee. */
export function correctRegistryPlaces(registry: RegistryResponse): RegistryResponse {
  return {
    ...registry,
    institutions: registry.institutions.map(institution => ({
      ...institution,
      branches: institution.branches.map(branch => {
        const { dept: department } = applyBranchCorrections({
          origin: institution.origin ?? '',
          id: `${institution.nroinst}-${branch.n}`,
          address: branch.address,
          dept: branch.department,
          phone: branch.phone,
          hours: branch.hours,
          lat: branch.lat ?? undefined,
          lng: branch.lng ?? undefined,
        })
        return { ...branch, department, locality: trustedLocality(branch.locality, department) }
      }),
    })),
  }
}
