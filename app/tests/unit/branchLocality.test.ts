import { describe, expect, it } from 'vitest'
import { projectBackendBranch } from '../../server/utils/locations'
import { correctRegistryPlaces, localityAndDept, trustedLocality } from '../../utils/branchLocality'
import { emptyRegistry, type RegistryInstitution } from '../../utils/bcuRegistry'

describe('trustedLocality', () => {
  it('deja vacía la localidad «Montevideo» de otro departamento', () => {
    expect(trustedLocality('Montevideo', 'RIVERA')).toBe('')
    expect(trustedLocality(' MONTEVIDEO ', 'TACUAREMBÓ')).toBe('')
  })

  it('no toca las demás', () => {
    expect(trustedLocality('Montevideo', 'MONTEVIDEO')).toBe('Montevideo')
    expect(trustedLocality('Montevideo', '')).toBe('Montevideo')
    expect(trustedLocality('Las Piedras', 'CANELONES')).toBe('Las Piedras')
    expect(trustedLocality(undefined, 'SALTO')).toBe('')
  })
})

describe('localityAndDept', () => {
  it('no deja una coma suelta ni repite el nombre', () => {
    expect(localityAndDept({ locality: '', dept: 'RIVERA' })).toBe('RIVERA')
    expect(localityAndDept({ locality: 'Montevideo', dept: 'MONTEVIDEO' })).toBe('Montevideo')
    expect(localityAndDept({ locality: 'Las Piedras', dept: 'CANELONES' })).toBe(
      'Las Piedras, CANELONES'
    )
    expect(localityAndDept({})).toBe('')
  })
})

// Cambio Sir 14 está en Carrasco y el BCU la carga en Rivera: ahí sobra el departamento.
const AROCENA = {
  address: 'Avenida Arocena 1649 local 003',
  locality: 'Montevideo',
  lat: -34.88765941642393,
  lng: -56.058277912182945,
}

describe('el lugar corregido en cada fuente', () => {
  it('en /api/locations', () => {
    const row = { origin: 'cambial', id: '2482-1', address: 'Sarandi 301- Rivera', lat: -30.9 }
    const rivera = projectBackendBranch({
      ...row,
      lng: -55.5,
      dept: 'RIVERA',
      locality: 'Montevideo',
    })
    expect(rivera).toMatchObject({ dept: 'RIVERA', locality: '' })
    const sir = projectBackendBranch({
      ...AROCENA,
      origin: 'cambio_sir',
      id: '2557-14',
      dept: 'RIVERA',
    })
    expect(sir).toMatchObject({ dept: 'MONTEVIDEO', locality: 'Montevideo' })
  })

  it('en el registro del BCU', () => {
    const institution = {
      nroinst: '2557',
      origin: 'cambio_sir',
      branches: [
        { ...AROCENA, n: '14', department: 'RIVERA', phone: '', hours: '' },
        {
          n: '99',
          address: 'Uruguay 601 - Salto',
          locality: 'Montevideo',
          department: 'SALTO',
          phone: '',
          hours: '',
          lat: null,
          lng: null,
        },
      ],
    } as unknown as RegistryInstitution
    const fixed = correctRegistryPlaces({ ...emptyRegistry(), institutions: [institution] })
    expect(fixed.institutions[0]!.branches).toMatchObject([
      { department: 'MONTEVIDEO', locality: 'Montevideo' },
      { department: 'SALTO', locality: '' },
    ])
  })
})
