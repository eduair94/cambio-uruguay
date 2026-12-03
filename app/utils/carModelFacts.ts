import { CAR_TRANSMISSION_LABELS } from './cars'
import { CAR_DRIVETRAIN_LABELS } from './carsSpecs'
import type { PublicCarModelFact, PublicCarModelFacts } from './carsPublic'

/**
 * Lo que el aviso no dice y su modelo sí (classes/autos/modelFacts.ts), listo para la ficha y la
 * vista rápida: siempre con «≈» y con la aclaración de que no lo declara este vendedor.
 */
export interface CarModelFactRow {
  label: string
  value: string
}

export function carModelFactRows(facts: PublicCarModelFacts | null | undefined): CarModelFactRow[] {
  if (!facts) return []
  const row = <T>(
    label: string,
    fact: PublicCarModelFact<T> | null,
    text: (value: T) => string
  ): CarModelFactRow[] => (fact ? [{ label, value: `≈ ${text(fact.value)}` }] : [])
  return [
    ...row('Caja', facts.transmission, value => CAR_TRANSMISSION_LABELS[value]),
    ...row('Motor', facts.engine, value => (value === 'EV' ? 'Eléctrico' : value)),
    ...row('Tracción', facts.drivetrain, value => CAR_DRIVETRAIN_LABELS[value]),
    ...row('Puertas', facts.doors, String),
    ...row('Plazas', facts.seats, String),
  ]
}

export const CAR_MODEL_FACTS_NOTE =
  'Los datos con «≈» no los dice este aviso: son los que declaran casi todos los vendedores del mismo modelo (al menos 8, con 95 % de acuerdo). Una versión puntual puede ser distinta: confirmalo con el vendedor.'
