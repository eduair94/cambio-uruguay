// El índice de la ficha de un auto: qué secciones tiene y, en una línea, qué responde cada una. La
// lista del celular muestra la respuesta para que se elija sabiendo qué hay, y no por el nombre.
// Cada `href` es el id de su sección en pages/autos-usados-uruguay/[key].vue, en el mismo orden.
import { formatCarUyu } from './carOwnership'
import { formatCarUsd } from './cars'
import type { PublicCarDealerOffer } from './carsPublic'
import { listingSections, type ListingSection } from './listingSections'

export interface CarSheetSectionsInput {
  /** El aviso trae texto del vendedor. */
  description?: boolean
  price: { verdict: string | null; cheaper: number } | null
  /** Un 0 km: ni papeles que revisar ni automotora que lo tome. */
  isNew?: boolean
  /** Ya no se ofrece: ni pasos antes de señar ni automotora que lo tome. */
  closed?: boolean
  /** null en uno que ya no se ofrece y que no declaraba nada. */
  check: { declared: readonly string[]; recalls: number } | null
  /** `monthlyUyu` null: hay desglose pero no una cifra para adelantar. */
  costs: { monthlyUyu: number | null } | null
  /** Los bloques de «Seguridad, repuestos, consumo y medidas» que tiene, en su orden. */
  figures: readonly string[]
  specs: { equipment: boolean } | null
  dealer: Pick<PublicCarDealerOffer, 'low' | 'high'> | null
  opportunity: boolean
  ownership: { annualDrop: number | null } | null
  modelInfo: { videos: number } | null
  /** `cars`: avisos con su tarjeta; puede haber sólo modelos. */
  alternatives: { cars: number } | null
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** «seguridad, consumo y medidas». */
export const joinFigures = (parts: readonly string[]): string =>
  capital(
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}` : (parts[0] ?? '')
  )

/** Qué trae el bloque del modelo; también lo usa el índice de la página de precios de ese modelo. */
export const carModelInfoNote = (videos: number): string =>
  videos > 1
    ? `Qué es y ${videos} videos que lo prueban`
    : videos === 1
      ? 'Qué es y un video que lo prueba'
      : 'Qué es, según la enciclopedia'

export function carSheetSections(input: CarSheetSectionsInput): ListingSection[] {
  const { price, isNew, closed, costs, figures, specs, dealer, ownership, modelInfo } = input
  const { alternatives } = input
  const check = input.check ?? { declared: [], recalls: 0 }
  const cheaper = price?.cheaper
    ? `${price.cheaper} ${price.cheaper === 1 ? 'igual más barato' : 'iguales más baratos'}`
    : null
  const warnings = [
    check.declared.length ? `Declara ${check.declared.join(', ').toLowerCase()}` : null,
    check.recalls
      ? `${check.recalls} ${check.recalls === 1 ? 'campaña' : 'campañas'} de retiro`
      : null,
  ].filter(Boolean)
  return listingSections([
    input.description && {
      href: '#descripcion',
      label: 'Descripción',
      icon: 'mdi-text-long',
      note: 'Lo que escribió el vendedor',
    },
    price && {
      href: '#precio',
      label: 'Precio',
      icon: 'mdi-tag-outline',
      note: [price.verdict, cheaper].filter(Boolean).join(' · ') || null,
    },
    input.check && {
      href: '#antes-de-senar',
      label: closed ? 'Lo que decía el aviso' : 'Antes de señar',
      icon: 'mdi-clipboard-check-outline',
      note:
        warnings.join(' · ') ||
        (closed ? null : isNew ? 'Precio final, entrega y garantía' : 'Papeles, deudas y mecánico'),
    },
    costs && {
      href: '#costos',
      label: 'Costos',
      icon: 'mdi-wallet-outline',
      // En cientos: en la sección se mueven los kilómetros y el seguro, y esto es para orientarse.
      note: costs.monthlyUyu
        ? `Unos ${formatCarUyu(Math.round(costs.monthlyUyu / 100) * 100)} por mes`
        : 'Nafta, patente, seguro y service',
    },
    figures.length
      ? {
          href: '#seguridad-y-medidas',
          label: joinFigures(figures.length > 2 ? [figures[0]!, figures.at(-1)!] : figures),
          icon: 'mdi-shield-car',
          note:
            figures.length > 2
              ? `También ${joinFigures(figures.slice(1, -1)).toLowerCase()}`
              : null,
        }
      : null,
    specs && {
      href: '#ficha-tecnica',
      label: 'Ficha técnica',
      icon: 'mdi-format-list-checks',
      note: specs.equipment ? 'Motor, medidas y equipamiento' : 'Motor y medidas',
    },
    !isNew &&
      !closed && {
        href: '#automotora',
        label: 'Automotora',
        icon: 'mdi-storefront-outline',
        note: dealer
          ? `Pagaría entre ${formatCarUsd(dealer.low)} y ${formatCarUsd(dealer.high)}`
          : 'Cuánto pagaría por este auto',
      },
    input.opportunity
      ? {
          href: '#oportunidad',
          label: 'Oportunidad',
          icon: 'mdi-star-outline',
          note: 'Por qué lo marcamos',
        }
      : null,
    ownership && {
      href: '#valor',
      label: ownership.annualDrop ? 'Pérdida de valor' : 'Repuestos',
      icon: 'mdi-trending-down',
      note: ownership.annualDrop
        ? `${Math.round(ownership.annualDrop * 100)} % por año`
        : 'Qué tan caros son',
    },
    modelInfo && {
      href: '#modelo',
      label: 'El modelo',
      icon: 'mdi-car-info',
      note: carModelInfoNote(modelInfo.videos),
    },
    alternatives && {
      href: '#alternativas',
      label: 'Alternativas',
      icon: 'mdi-swap-horizontal',
      note:
        alternatives.cars > 1
          ? `${alternatives.cars} autos para comparar`
          : alternatives.cars === 1
            ? 'Otro auto para comparar'
            : 'Otros modelos por la misma plata',
    },
  ])
}
