// ¿El teléfono de un contacto tiene WhatsApp? Lo dice `phonewachecks` (APP DB, un documento por
// número), que llena el job `currency-wa-check` con la API del WhatsApp Checker. Las dos mesas de
// contactos (viviendas y autos) lo cruzan con las mismas etapas. Ver docs/app/CONTACTOS_WHATSAPP.md.
import { getQuery, type H3Event } from 'h3'
import { WA_FILTERS, type WaFilter } from '../../utils/propertyLeads'

export const WA_CHECK_COLLECTION = 'phonewachecks'

export function parseWaFilter(event: H3Event): WaFilter | null {
  return waFilterFrom(getQuery(event).wa)
}

export function waFilterFrom(raw: unknown): WaFilter | null {
  return typeof raw === 'string' && (WA_FILTERS as readonly string[]).includes(raw)
    ? (raw as WaFilter)
    : null
}

/**
 * `whatsapp`: true, false o null (todavía sin consultar, o la consulta no dio veredicto).
 * `localField`/`foreignField` sin `pipeline`, que el Mongo del VPS sí acepta y usa el índice único
 * de `phone`.
 */
export function whatsappStages(): Record<string, unknown>[] {
  return [
    {
      $lookup: {
        from: WA_CHECK_COLLECTION,
        localField: 'phone',
        foreignField: 'phone',
        as: 'wa',
      },
    },
    {
      $set: {
        whatsapp: {
          $switch: {
            branches: [
              { case: { $eq: [{ $first: '$wa.status' }, 'yes'] }, then: true },
              { case: { $eq: [{ $first: '$wa.status' }, 'no'] }, then: false },
            ],
            default: null,
          },
        },
        whatsappCheckedAt: { $ifNull: [{ $first: '$wa.checkedAt' }, null] },
      },
    },
    { $unset: 'wa' },
  ]
}

export function whatsappMatch(filter: WaFilter): Record<string, unknown> {
  if (filter === 'yes') return { $match: { whatsapp: true } }
  if (filter === 'no') return { $match: { whatsapp: false } }
  return { $match: { whatsapp: null } }
}

/**
 * Dónde van las etapas: con filtro, ANTES de paginar (si no, la página se filtra después y trae
 * menos filas que `perPage`); sin filtro, DESPUÉS del `$limit`, así el cruce toca sólo la página.
 */
export function withWhatsapp(
  filter: WaFilter | null,
  before: Record<string, unknown>[],
  page: Record<string, unknown>[],
  project: Record<string, unknown>
): { pipeline: Record<string, unknown>[]; rows: Record<string, unknown>[] } {
  const stages = whatsappStages()
  const pipeline = filter ? [...before, ...stages, whatsappMatch(filter)] : before
  const rows = filter ? [...page, project] : [...page, ...stages, project]
  return { pipeline, rows }
}

/** Para el CSV: lo que se lee en una planilla. */
export function whatsappCell(value: boolean | null | undefined): string {
  if (value === true) return 'si'
  if (value === false) return 'no'
  return 'sin verificar'
}
