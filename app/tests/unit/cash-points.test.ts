import { describe, it, expect } from 'vitest'
import { dropMisplaced, parseBcuCsv } from '../../server/utils/cashPoints'

const HEADER =
  'Codigo;Tipo;CodigoPunto;Nombre;Ubicacion - Latitud;Ubicacion - Longitud;Direccion;Barrio;Depto;Pais;Telefonos;Horario;Servicios;RUT;Ref'
const rp = [
  HEADER,
  '6500;PTO;1;CAMBIO MATRIZ PLAZA MATRIZ;-34.907198;-56.203703;Sarandi 556 esq. Ituzaingo;CIUDAD VIEJA - MONTEVIDEO;MO;UY;29150800;Lunes a Viernes 09:00 a 18:00;25 - 30;214549310013;',
  '6500;PTO;2;SUC SIN COORD;;;Calle Falsa 123;X;MO;UY;;;;;', // no coords -> skipped
  '6500;PTO;3;FUERA DE UY;10.0;20.0;Otro pais;Y;XX;UY;;;;;', // outside UY bbox -> skipped
].join('\n')

describe('parseBcuCsv', () => {
  it('parses valid rows and tags the network', () => {
    const out = parseBcuCsv(rp, 'redpagos', 'Redpagos')
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({
      network: 'redpagos',
      label: 'Redpagos',
      id: 'redpagos-1',
      name: 'CAMBIO MATRIZ PLAZA MATRIZ',
      address: 'Sarandi 556 esq. Ituzaingo',
      locality: 'CIUDAD VIEJA - MONTEVIDEO',
      dept: 'MO',
      phone: '29150800',
    })
    expect(out[0].lat).toBeCloseTo(-34.907198)
    expect(out[0].lng).toBeCloseTo(-56.203703)
  })

  it('skips rows with missing/zero coords and rows outside the Uruguay bbox', () => {
    expect(parseBcuCsv(rp, 'redpagos', 'Redpagos').map(p => p.id)).toEqual(['redpagos-1'])
  })

  it('tolerates comma-decimal coordinates', () => {
    const csv =
      HEADER +
      '\n6509;PTO;434;Agencia 01/01;-34,8484573;-56,1698608;Avda San Martin 4250;Cerrito;MO;UY;22166045;L-V;;;'
    const out = parseBcuCsv(csv, 'abitab', 'Abitab')
    expect(out).toHaveLength(1)
    expect(out[0].lat).toBeCloseTo(-34.8484573)
    expect(out[0].network).toBe('abitab')
    expect(out[0].label).toBe('Abitab')
  })

  it('returns empty for header-only or blank input', () => {
    expect(parseBcuCsv(HEADER, 'abitab', 'Abitab')).toEqual([])
    expect(parseBcuCsv('', 'abitab', 'Abitab')).toEqual([])
  })
})

// Rows of the institutions' own files, as they were on 2026-12-28.
describe('dropMisplaced', () => {
  const points = (...rows: string[]) => parseBcuCsv([HEADER, ...rows].join('\n'), 'gales', 'Gales')
  const kept = (...rows: string[]) => dropMisplaced(points(...rows)).map(p => p.name)

  it('drops a pin that belongs to a branch in another department', () => {
    expect(
      kept(
        '1;PTO;16;CHUY EN RIVERA;-30.90304;-55.54211;AVDA BRASIL S/N;CHUY;RO;UY;;;;',
        '1;PTO;13;RIVERA EN TRINIDAD;-33.51147;-56.9015;SARANDI 301;RIVERA;RV;UY;;;;',
        '1;PTO;20;CARRASCO;-34.88027;-56.07538;AVDA ITALIA 6958;CARRASCO;MO ;UY;;;;'
      )
    ).toEqual(['CARRASCO'])
  })

  it('keeps the pin when another outlet of the town is next to it: the department was wrong', () => {
    const bellaUnion =
      '1;PTO;2;CON CODIGO MAL;-30.260342;-57.600865;AVDA ARTIGAS 901;BELLA UNION;CA;UY;;;;'
    expect(kept(bellaUnion)).toEqual([])
    expect(
      kept(
        bellaUnion,
        '1;PTO;3;VECINA;-30.2611;-57.5989;18 de Julio 1;CENTRO - Bella Unión;AR;UY;;;;'
      )
    ).toEqual(['CON CODIGO MAL', 'VECINA'])
  })

  it('does not let two wrong pins vouch for each other', () => {
    const wrong = (id: number) =>
      `1;PTO;${id};MAL ${id};-33.52044;-56.90245;18 DE JULIO 773;SAN CARLOS;MA;UY;;;;`
    expect(kept(wrong(1), wrong(2))).toEqual([])
  })

  it('keeps a row whose department code is unknown', () => {
    expect(kept('1;PTO;5;SIN CODIGO;-34.9;-56.18;Calle 1;CENTRO;XX;UY;;;;')).toEqual(['SIN CODIGO'])
  })
})
