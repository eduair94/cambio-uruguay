// ¿El teléfono de un contacto tiene WhatsApp? Lo dice `phonewachecks` (APP DB, un documento por
// número), que llena el job `currency-wa-check` con la API del WhatsApp Checker. Las mesas de
// contactos (viviendas, autos y productos) lo cruzan con las mismas etapas. Ver docs/app/CONTACTOS_WHATSAPP.md.
import { getQuery, type H3Event } from 'h3'
import { WA_FILTERS, maskPhone, type WaFilter } from '../../utils/propertyLeads'
import {
  waGreeting,
  waMeUrl,
  type LeadWaProfile,
  type LeadWhatsappDetail,
} from '../../utils/leadWhatsapp'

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

/** Lo que `phonewachecks` guarda de un número (classes/wacheck/store.ts + profile.ts). */
export interface StoredWaCheck {
  phone: string
  status?: 'yes' | 'no' | null
  type?: string | null
  checkedAt?: string | null
  profile?: (LeadWaProfile & { isBusiness?: boolean }) | null
  profileAt?: string | null
}

/**
 * El popup de UN contacto, con el mismo permiso que el teléfono de la fila: sin el número completo
 * viaja sólo lo que no identifica a nadie (el veredicto, el tipo de línea, la fecha y si es una
 * cuenta de empresa); el perfil y el botón, sólo a quien ya ve el número. El perfil se muestra sólo
 * si el número sigue con WhatsApp: el de un número que lo perdió es de otra época.
 */
export function whatsappDetail(
  phone: string,
  stored: StoredWaCheck | null,
  full: boolean,
  title: string | null
): LeadWhatsappDetail {
  const status = stored?.status === 'yes' || stored?.status === 'no' ? stored.status : null
  const current = status === 'yes' ? (stored?.profile ?? null) : null
  const profile: LeadWaProfile | null =
    full && current
      ? {
          name: current.name ?? null,
          about: current.about ?? null,
          aboutHistory: Array.isArray(current.aboutHistory) ? current.aboutHistory : [],
          photoUrl: current.photoUrl ?? null,
          isEnterprise: current.isEnterprise === true,
          isVerified: current.isVerified === true,
          business: current.business ?? null,
        }
      : null
  return {
    phone: full ? phone : maskPhone(phone),
    masked: !full,
    status,
    lineType: stored?.type ?? null,
    checkedAt: stored?.checkedAt ?? null,
    isBusiness: current ? current.isBusiness === true : null,
    profile,
    profileAt: profile ? (stored?.profileAt ?? null) : null,
    waUrl: full && status === 'yes' ? waMeUrl(phone, waGreeting(title)) : null,
  }
}
