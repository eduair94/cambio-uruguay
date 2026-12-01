// Pure logic for the "new discount" push alerts on /descuentos-con-tarjeta-uruguay.
// No Vue, no I/O, no Firebase — the scheduled task (server/tasks/bankos/alerts.ts) supplies the
// catalog, the stored state and the sender, so every decision here is unit-testable.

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

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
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

  const htmlGroups = groups
    .map(g => {
      const rows = g.items
        .map(
          i =>
            `<li style="margin:0 0 8px"><strong>${esc(plainText(i.brand, 80))}</strong>${
              i.text ? `<br><span style="color:#444">${esc(plainText(i.text))}</span>` : ''
            }</li>`
        )
        .join('')
      const more = g.more ? `<p style="margin:0 0 8px">Y ${g.more} más.</p>` : ''
      return (
        `<h2 style="font-size:18px;margin:24px 0 8px">${esc(g.bankName)}</h2>` +
        `<ul style="padding-left:20px;margin:0 0 8px">${rows}</ul>${more}` +
        `<p style="margin:0"><a href="${esc(bankUrl(g.bankId))}">Ver los descuentos de ${esc(g.bankName)} en el mapa</a></p>`
      )
    })
    .join('')

  const intro =
    'Aparecieron descuentos que ayer no estaban, para tarjetas que marcaste en Cambio Uruguay. ' +
    'El texto de cada descuento es el que publica el emisor: confirmá condiciones y topes antes de pagar.'
  const html =
    `<!doctype html><html lang="es"><body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.5;color:#111;max-width:600px;margin:0 auto;padding:16px">` +
    `<h1 style="font-size:22px;margin:0 0 8px">${esc(subject)}</h1><p style="margin:0 0 8px">${esc(intro)}</p>${htmlGroups}` +
    `<hr style="margin:24px 0;border:0;border-top:1px solid #ddd"><p style="font-size:13px;color:#555;margin:0">` +
    `Recibís este correo porque activaste los avisos de descuentos nuevos en <a href="${esc(pageUrl)}">cambio-uruguay.com</a>. ` +
    `<a href="${esc(unsubscribeUrl)}">Dejar de recibir estos correos</a>.</p></body></html>`

  const text = [
    subject,
    '',
    intro,
    ...groups.flatMap(g => [
      '',
      g.bankName.toUpperCase(),
      ...g.items.map(i =>
        i.text ? `- ${plainText(i.brand, 80)}: ${plainText(i.text)}` : `- ${plainText(i.brand, 80)}`
      ),
      ...(g.more ? [`Y ${g.more} más.`] : []),
      bankUrl(g.bankId),
    ]),
    '',
    `Dejar de recibir estos correos: ${unsubscribeUrl}`,
  ].join('\n')

  return { subject, html, text, listUnsubscribeUrl: unsubscribeUrl }
}

/** The text a discount shows: the credit description, else the debit one. */
export function describeDiscount(entry: unknown): string | null {
  const e = (entry ?? {}) as { creditDescription?: unknown; debitDescription?: unknown }
  const credit = typeof e.creditDescription === 'string' ? e.creditDescription.trim() : ''
  const debit = typeof e.debitDescription === 'string' ? e.debitDescription.trim() : ''
  return credit || debit || null
}
