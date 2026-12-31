import { describe, expect, it } from 'vitest'
import { applyBranchCorrections, GALES_HOURS_CORRECTIONS } from '../../utils/branchCorrections'
import { parseOpeningHours, weeklyHoursTable } from '../../utils/branches'
import { CASA_ACCESS } from '../../utils/casaAccessData'
import { GALES_BRANCH_WHATSAPP, galesWeekend, galesWhatsapp } from '../../utils/galesNetwork'

const row = (id: string, hours: string) => ({
  origin: 'gales',
  id,
  address: '',
  dept: 'MONTEVIDEO',
  phone: '',
  hours,
})

/** Lo que muestra la ficha del local un día de la semana. */
const on = (hours: string, day: string) => weeklyHoursTable(hours).find(d => d.day === day)!.hours

describe('los horarios de Cambio Gales', () => {
  it.each(GALES_HOURS_CORRECTIONS.map(c => [c.name, c] as const))(
    '%s sigue a la casa y dice qué figura en el BCU',
    (_, c) => {
      const fixed = applyBranchCorrections(row(c.id, c.observed))
      expect(fixed.hours).toBe(c.hours)
      expect(c.hours).not.toBe(c.observed)
      expect(fixed.fieldSources?.hours).toMatchObject({
        publisher: 'Cambio Gales',
        note: 'bank-hours',
        registry: c.observed,
      })
      expect(parseOpeningHours(fixed.hours).length).toBeGreaterThan(0)
    }
  )

  it('deja de corregir cuando el BCU publica otra cosa', () => {
    const changed = row('2566-1', 'Lunes a Viernes de 9:30 a 18 - Sábados de 9:30 a 13')
    expect(applyBranchCorrections(changed)).toBe(changed)
    const same = row('2566-11', 'Lunes a Domingos de 12 a 4 am')
    expect(applyBranchCorrections(same)).toBe(same)
  })

  it('la ficha muestra el cierre nuevo, y el casino abre de tarde los siete días', () => {
    const hours = (id: string) => GALES_HOURS_CORRECTIONS.find(c => c.id === id)!.hours
    expect(on(hours('2566-1'), 'Lunes')).toBe('09:30 a 18:00')
    expect(on(hours('2566-1'), 'Sábado')).toBe('09:30 a 13:00')
    expect(on(hours('2566-1'), 'Domingo')).toBe('Sin informar')
    expect(on(hours('2566-17'), 'Domingo')).toBe('13:00 a 05:00')
  })
})

describe('el WhatsApp y el fin de semana', () => {
  it('cada local con WhatsApp lo muestra como se marca, y el resto no inventa uno', () => {
    expect(galesWhatsapp('2566-1')).toEqual({
      href: 'https://wa.me/59892300889',
      label: '092 300 889',
    })
    expect(galesWhatsapp('2566-11')).toBeNull()
    expect(galesWhatsapp(undefined)).toBeNull()
    for (const number of Object.values(GALES_BRANCH_WHATSAPP)) expect(number).toMatch(/^5989\d{7}$/)
    expect(CASA_ACCESS.gales!.branchWhatsapp).toBe(GALES_BRANCH_WHATSAPP)
  })

  it('separa los que abren el domingo de los que sólo abren el sábado', () => {
    const branch = (slug: string, hoursLabel: string) => ({ slug, addressLabel: slug, hoursLabel })
    const hours = Object.fromEntries(GALES_HOURS_CORRECTIONS.map(c => [c.id, c.hours]))
    const weekend = galesWeekend([
      branch('noche', 'Lunes a Domingos de 12 a 4 am'),
      branch('casino', hours['2566-17']!),
      branch('centro', hours['2566-1']!),
      branch('ciudad-vieja', hours['2566-4']!),
    ])
    expect(weekend.sunday.map(l => l.slug)).toEqual(['noche', 'casino'])
    expect(weekend.saturdayOnly).toBe(1)
  })
})
