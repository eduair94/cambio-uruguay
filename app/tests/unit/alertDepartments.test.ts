import { describe, expect, it } from 'vitest'
import {
  UY_DEPARTMENT_NAMES,
  canonicalDepartment,
  departmentOfLocation,
  departmentOfPoint,
  readAlertDepartments,
  sanitizeAlertDepartments,
} from '../../utils/alertDepartments'

describe('the nineteen departments', () => {
  it('are the canonical names, accents included', () => {
    expect(UY_DEPARTMENT_NAMES).toHaveLength(19)
    expect(UY_DEPARTMENT_NAMES).toContain('San José')
    expect(UY_DEPARTMENT_NAMES).toContain('Treinta y Tres')
    expect(UY_DEPARTMENT_NAMES).toContain('Paysandú')
  })

  it('reads any spelling of a department and nothing else', () => {
    expect(canonicalDepartment('san jose')).toBe('San José')
    expect(canonicalDepartment('RÍO NEGRO')).toBe('Río Negro')
    expect(canonicalDepartment('Buenos Aires')).toBeNull()
    expect(canonicalDepartment(7)).toBeNull()
  })
})

describe('alertDepartments preference', () => {
  it('keeps only real departments, once, in canonical order', () => {
    expect(
      sanitizeAlertDepartments(['montevideo', 'Canelones', 'Montevideo', 'Narnia', 3])
    ).toEqual(['Canelones', 'Montevideo'])
  })

  it('anything that is not a list means all of Uruguay', () => {
    expect(sanitizeAlertDepartments(undefined)).toEqual([])
    expect(sanitizeAlertDepartments('Montevideo')).toEqual([])
    expect(sanitizeAlertDepartments(null)).toEqual([])
  })

  it('a PUT body: absent stays absent, a non-list is refused, a list is sanitised', () => {
    expect(readAlertDepartments(undefined)).toBeUndefined()
    expect(readAlertDepartments('Montevideo')).toBeNull()
    expect(readAlertDepartments({ 0: 'Montevideo' })).toBeNull()
    expect(readAlertDepartments(Array.from({ length: 51 }, () => 'Salto'))).toBeNull()
    expect(readAlertDepartments([])).toEqual([])
    expect(readAlertDepartments(['salto', 'nope'])).toEqual(['Salto'])
  })
})

describe('department of a store', () => {
  it('places capitals and coastal towns, approximately', () => {
    expect(departmentOfPoint(-56.19, -34.905)).toBe('Montevideo')
    expect(departmentOfPoint(-54.95, -34.96)).toBe('Maldonado') // Punta del Este
    expect(departmentOfPoint(-57.96, -31.38)).toBe('Salto')
    // Ciudad de la Costa: Montevideo's capital is nearer, but the point is outside its box.
    expect(departmentOfPoint(-55.95, -34.82)).toBe('Canelones')
  })

  it('a point outside Uruguay has no department', () => {
    expect(departmentOfPoint(-58.38, -34.6)).toBeNull() // Buenos Aires
    expect(departmentOfPoint(Number.NaN, -34.9)).toBeNull()
  })

  it('the address wins over the coordinate, and nothing is guessed without either', () => {
    expect(
      departmentOfLocation({
        address: 'Av. Gorlero 900, Punta del Este, Departamento de Maldonado',
        location: { coordinates: [-56.19, -34.905] },
      })
    ).toBe('Maldonado')
    expect(departmentOfLocation({ location: { coordinates: [-56.19, -34.905] } })).toBe(
      'Montevideo'
    )
    expect(departmentOfLocation({ address: 'Centro' })).toBeNull()
    expect(departmentOfLocation(null)).toBeNull()
  })
})
