import { describe, expect, it } from 'vitest'
import { applyBranchCorrections, BROU_HOURS_CORRECTIONS } from '../../utils/branchCorrections'
import { deptKey, dominantWeekdayHours, weeklyHoursTable } from '../../utils/branches'
import {
  brouHoursDiscrepancy,
  brouNetworkView,
  NO_COUNTER,
  opensSomeDays,
  type BrouNetworkData,
} from '../../utils/brouNetwork'
import raw from '../../utils/brouNetworkData.json'
import { discrepancyProblems } from '../../utils/sourceDiscrepancy'

const data: BrouNetworkData = raw
const row = (id: string, hours: string) => ({
  origin: 'brou',
  id,
  address: '',
  dept: 'MALDONADO',
  phone: '',
  hours,
})

describe('la red del BROU según el banco', () => {
  it('trae los diecinueve departamentos, con sucursales y cajeros completos', () => {
    expect(Object.keys(data.departments)).toHaveLength(19)
    for (const [key, dept] of Object.entries(data.departments)) {
      expect(deptKey(key)).toBe(key)
      expect(dept.branches.length, key).toBeGreaterThan(0)
      expect(dept.atms.length, key).toBeGreaterThan(0)
      for (const b of dept.branches) {
        expect(b.name && b.address, key).toBeTruthy()
        expect(b.hours).toMatch(/^(Sin atención al público|[A-Z].* de \d+(:\d+)? a \d+(:\d+)?)$/)
      }
      for (const a of dept.atms) {
        expect(a.place && a.area && a.address, key).toBeTruthy()
        expect(a.hours).toMatch(
          /^(24 horas|Horario bancario|(De|Lunes a viernes de) \d+(:\d+)? a \d+(:\d+)?)$/
        )
      }
    }
  })

  it('responde Maldonado como lo publica el banco', () => {
    const view = brouNetworkView(data, 'Maldonado')!
    const by = (name: string) => view.branches.find(b => b.name === name)!
    expect(by('Aiguá').hours).toBe('Martes y viernes de 13 a 18')
    expect(by('Punta Shopping').hours).toBe(NO_COUNTER)
    expect(by('Campus de Maldonado').cash).toBe(false)
    expect(view.totals).toEqual({ branches: 8, cash: 6, atms: 15, allDay: 11 })
  })

  it('acepta el departamento con guiones, tildes o espacios y rechaza el inventado', () => {
    expect(brouNetworkView(data, 'cerro-largo')?.atms.length).toBe(7)
    expect(brouNetworkView(data, 'Río Negro')?.branches.length).toBe(4)
    expect(brouNetworkView(data, 'narnia')).toBeNull()
    expect(brouNetworkView(data, 'constructor')).toBeNull()
  })

  it('el país lista sólo donde conviene mirar antes de ir, sin los 255 cajeros', () => {
    const view = brouNetworkView(data)!
    expect(view.totals.branches).toBe(125)
    expect(view.totals.atms).toBe(255)
    expect(view.atms).toEqual([])
    expect(view.branches.every(b => opensSomeDays(b) || b.hours === NO_COUNTER)).toBe(true)
    expect(view.branches.map(b => b.name)).toContain('Conchillas')
  })
})

describe('el horario del BROU cuando el banco y el BCU no coinciden', () => {
  it.each(BROU_HOURS_CORRECTIONS.map(c => [c.name, c] as const))('%s sigue al banco', (_n, c) => {
    const fixed = applyBranchCorrections(row(c.id, c.observed))
    expect(fixed.hours).toBe(c.hours)
    expect(fixed.fieldSources?.hours).toMatchObject({ note: 'bank-hours', registry: c.observed })
    const bank = Object.values(data.departments)
      .flatMap(d => d.branches)
      .find(b => b.name === c.name || c.name.startsWith(b.name))!
    const own = c.own?.hours ?? c.hours
    expect(own.replace(' hs.', '').toLowerCase()).toBe(bank.hours.toLowerCase())
  })

  it('deja de corregir cuando el BCU publica otra cosa, y no toca a otra casa', () => {
    const changed = row('1001-1', 'Martes y Viernes de 13 a 18 hs.')
    expect(applyBranchCorrections(changed)).toBe(changed)
    const other = { ...row('1001-1', BROU_HOURS_CORRECTIONS[0]!.observed), origin: 'itau' }
    expect(applyBranchCorrections(other)).toBe(other)
  })

  it('la ficha de Aiguá abre martes y viernes, no lunes', () => {
    const { hours } = applyBranchCorrections(row('1001-1', BROU_HOURS_CORRECTIONS[0]!.observed))
    const open = weeklyHoursTable(hours).filter(d => /\d/.test(d.hours))
    expect(open.map(d => d.day)).toEqual(['Martes', 'Viernes'])
    expect(dominantWeekdayHours([hours])).toBeNull()
  })

  it('el aviso del departamento da las dos versiones y se calla si coinciden', () => {
    const rows = BROU_HOURS_CORRECTIONS.map(c => applyBranchCorrections(row(c.id, c.observed)))
    for (const r of rows) {
      const notice = brouHoursDiscrepancy([r])!
      expect(discrepancyProblems(notice)).toEqual([])
    }
    expect(brouHoursDiscrepancy([rows[0]!])!.versions.map(v => v.says)).toEqual([
      'martes y viernes de 13 a 18 h',
      'lunes, miércoles y viernes de 13 a 18 h',
    ])
    const two = brouHoursDiscrepancy(rows.filter(r => /-(?:184|201)$/.test(r.id)))!
    expect(two.versions[0]!.says).toMatch(/^Nuevo Centro Shopping: .*; Punta Carretas Shopping: /)
    expect(two.versions[1]!.says).toBe(
      'Nuevo Centro Shopping: lunes a viernes de 10 a 20 h; Punta Carretas Shopping: lunes a viernes de 10 a 20 h'
    )
    expect(brouHoursDiscrepancy([row('1001-23', 'Lunes a Viernes de 13 a 18 hs.')])).toBeNull()
  })
})
