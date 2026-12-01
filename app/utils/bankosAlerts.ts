// Pure logic for the "new discount" push alerts on /descuentos-con-tarjeta-uruguay.
// No Vue, no I/O, no Firebase — the scheduled task (server/tasks/bankos/alerts.ts) supplies the
// catalog, the stored state and the sender, so every decision here is unit-testable.

import { renderEmail, type EmailBlock } from './emailTemplate'

/** Stable identity of one discount: an issuer discounting a brand. */
export function discountPairKey(bankId: string, brandId: string): string {
  return `${bankId}::${brandId}`
}

export function parsePairKey(key: string): { bankId: string; brandId: string } | null {
  const i = key.indexOf('::')
  if (i <= 0) return null
  return { bankId: key.slice(0, i), brandId: key.slice(i + 2) }
}

/** Every (bank, brand) discount currently in the catalog. */
export function currentPairs(bankBrands: Record<string, Record<string, unknown>>): string[] {
  const out: string[] = []
  for (const [bankId, brands] of Object.entries(bankBrands ?? {})) {
    for (const brandId of Object.keys(brands ?? {})) out.push(discountPairKey(bankId, brandId))
  }
  return out
}

/** Pairs present now that were not in `seen`. Order-independent. */
export function newPairs(current: string[], seen: string[]): string[] {
  const known = new Set(seen)
  return current.filter(p => !known.has(p))
}

export interface BankNews {
  bankId: string
  brandIds: string[]
}

/** Group fresh pairs by issuer, so one user gets one message per issuer at most. */
export function groupByBank(pairs: string[]): BankNews[] {
  const byBank = new Map<string, string[]>()
  for (const p of pairs) {
    const parsed = parsePairKey(p)
    if (!parsed) continue
    if (!byBank.has(parsed.bankId)) byBank.set(parsed.bankId, [])
    byBank.get(parsed.bankId)!.push(parsed.brandId)
  }
  return [...byBank.entries()]
    .map(([bankId, brandIds]) => ({ bankId, brandIds: brandIds.sort() }))
    .sort((a, b) => b.brandIds.length - a.brandIds.length || a.bankId.localeCompare(b.bankId))
}

/**
 * What one subscriber should be told, given the issuers THEY carry.
 *
 * Returns null when nothing they hold changed — the task must never send an empty push.
 */
export function notificationFor(
  news: BankNews[],
  userBankIds: string[],
  bankName: (bankId: string) => string,
  brandName: (brandId: string) => string,
  maxBrandsInBody = 3
): { title: string; body: string } | null {
  const mine = news.filter(n => userBankIds.includes(n.bankId) && n.brandIds.length > 0)
  if (!mine.length) return null

  const total = mine.reduce((n, x) => n + x.brandIds.length, 0)
  const banks = mine.map(m => bankName(m.bankId))
  const bankList =
    banks.length === 1
      ? banks[0]!
      : `${banks.slice(0, -1).join(', ')} y ${banks[banks.length - 1]!}`

  const names = mine.flatMap(m => m.brandIds.map(brandName)).filter(Boolean)
  const shown = names.slice(0, maxBrandsInBody)
  const rest = names.length - shown.length
  const tail = rest > 0 ? ` y ${rest} más` : ''

  return {
    title:
      total === 1
        ? `Nuevo descuento con ${bankList}`
        : `${total} descuentos nuevos con ${bankList}`,
    body: shown.length ? `${shown.join(', ')}${tail}.` : 'Abrí el mapa para verlos.',
  }
}

/**
 * Cap how much state we keep: the seen set is a dedupe ledger, not an archive. The catalog holds
 * ~1.8k pairs, so this bound is generous and still stops unbounded growth if the feed churns ids.
 */
export const MAX_SEEN_PAIRS = 20_000

export function trimSeen(pairs: string[]): string[] {
  const unique = [...new Set(pairs)]
  return unique.length > MAX_SEEN_PAIRS ? unique.slice(unique.length - MAX_SEEN_PAIRS) : unique
}

// --- Email ----------------------------------------------------------------------------------------
// The push says "3 descuentos nuevos con Itaú"; the email has room for what the person wants to
// know: WHICH stores and WHAT the discount is, in the issuer's own words.

export interface DiscountEmailItem {
  brand: string
  /** The catalog's own description of the discount (credit text, else debit). Never rewritten. */
  text: string
}

export interface DiscountEmailGroup {
  bankId: string
  bankName: string
  items: DiscountEmailItem[]
  /** How many more new discounts this issuer has beyond `items`. */
  more: number
}

/** The new discounts for the issuers this subscriber carries, grouped and capped per issuer. */
export function emailGroups(
  news: BankNews[],
  userBankIds: string[],
  bankName: (bankId: string) => string,
  brandName: (brandId: string) => string,
  describe: (bankId: string, brandId: string) => string | null | undefined,
  perBank = 12
): DiscountEmailGroup[] {
  return news
    .filter(n => userBankIds.includes(n.bankId) && n.brandIds.length > 0)
    .map(n => {
      const items = n.brandIds
        .map(id => ({ brand: brandName(id), text: (describe(n.bankId, id) ?? '').trim() }))
        .filter(item => item.brand)
        .sort((a, b) => a.brand.localeCompare(b.brand, 'es'))
      return {
        bankId: n.bankId,
        bankName: bankName(n.bankId),
        items: items.slice(0, perBank),
        more: Math.max(0, items.length - perBank),
      }
    })
    .filter(g => g.items.length > 0)
}

/** Bounded, single-line text out of catalog data (third-party input). */
function plainText(value: string, max = 240): string {
  const flat = value.replace(/\s+/g, ' ').trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

export const BANKOS_ALERT_PAGE = '/descuentos-con-tarjeta-uruguay'

/**
 * The email for one subscriber. Returns null when there is nothing to say (never an empty email).
 * `unsubscribeUrl` must be absolute: it goes in the body and in the List-Unsubscribe header.
 */
export function bankosAlertEmail(
  groups: DiscountEmailGroup[],
  unsubscribeUrl: string,
  origin = 'https://cambio-uruguay.com'
): { subject: string; html: string; text: string; listUnsubscribeUrl: string } | null {
  if (!groups.length) return null
  const total = groups.reduce((n, g) => n + g.items.length + g.more, 0)
  const banks = groups.map(g => g.bankName)
  const bankList =
    banks.length === 1 ? banks[0]! : `${banks.slice(0, -1).join(', ')} y ${banks.at(-1)!}`
  const subject =
    total === 1 ? `Nuevo descuento con ${bankList}` : `${total} descuentos nuevos con ${bankList}`
  const pageUrl = `${origin}${BANKOS_ALERT_PAGE}`
  const bankUrl = (bankId: string) => `${pageUrl}?banco=${encodeURIComponent(bankId)}`

  const lead =
    'Aparecieron descuentos que ayer no estaban, para tarjetas que marcaste en Cambio Uruguay.'
  const intro =
    `${lead} ` +
    'El texto de cada descuento es el que publica el emisor: confirmá condiciones y topes antes de pagar.'
  const blocks: EmailBlock[] = groups.flatMap((g): EmailBlock[] => [
    { type: 'heading', text: g.bankName },
    {
      type: 'list',
      items: g.items.map(i => {
        const brand = { text: plainText(i.brand, 80), strong: true }
        return i.text ? [brand, `: ${plainText(i.text)}`] : [brand]
      }),
    },
    ...(g.more ? [{ type: 'paragraph' as const, content: `Y ${g.more} más.` }] : []),
    {
      type: 'paragraph',
      content: { text: `Ver los descuentos de ${g.bankName} en el mapa`, href: bankUrl(g.bankId) },
    },
  ])
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: lead,
    title: subject,
    intro,
    blocks,
    footer: {
      reason: [
        'Recibís este correo porque activaste los avisos de descuentos nuevos en ',
        { text: 'cambio-uruguay.com', href: pageUrl },
        '.',
      ],
      unsubscribe: { href: unsubscribeUrl, label: 'Dejar de recibir estos correos' },
    },
  })

  return { subject, html, text, listUnsubscribeUrl: unsubscribeUrl }
}

/** The text a discount shows: the credit description, else the debit one. */
export function describeDiscount(entry: unknown): string | null {
  const e = (entry ?? {}) as { creditDescription?: unknown; debitDescription?: unknown }
  const credit = typeof e.creditDescription === 'string' ? e.creditDescription.trim() : ''
  const debit = typeof e.debitDescription === 'string' ? e.debitDescription.trim() : ''
  return credit || debit || null
}
