import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { escapeEmailHtml, renderEmail, type EmailInput } from '../../utils/emailTemplate'
import {
  adFreeExpiryEmail,
  adFreeThanksEmail,
  adFreeActivateEmail,
  adFreeUnpaidEmail,
  rateAlertEmail,
} from '../../utils/transactionalEmails'
import { bankosAlertEmail } from '../../utils/bankosAlerts'
import { feedbackEmail, sanitizeFeedback } from '../../utils/siteFeedback'
import type { PanelWeek } from '../../utils/propertyPanel'
import { panelWeeklyEmail } from '../../utils/propertyPanelEmail'
import { buildConfirmEmail, buildDailyEmail } from '../../server/utils/newsletter'
import { buildTopicConfirmEmail, buildTopicNoticeEmail } from '../../server/utils/topics'

const APP = join(__dirname, '../..')

const base: EmailInput = {
  lang: 'es',
  preheader: 'Lo que dice la bandeja',
  title: 'Un título',
  intro: 'La primera línea.',
  blocks: [{ type: 'paragraph', content: 'Un párrafo.' }],
  cta: { href: 'https://cambio-uruguay.com/x?a=1&b=2', label: 'Ver más' },
  footer: {
    reason: 'Recibís este correo porque sí.',
    unsubscribe: { href: 'https://cambio-uruguay.com/api/u?token=abc', label: 'Darme de baja' },
  },
}

describe('renderEmail: the standard frame', () => {
  const { html, text } = renderEmail(base)

  it('is a complete responsive document', () => {
    expect(html.startsWith('<!doctype html>')).toBe(true)
    expect(html).toContain('<html lang="es"')
    expect(html).toContain('<meta name="viewport" content="width=device-width,initial-scale=1">')
    expect(html).toContain('<meta name="color-scheme" content="light dark">')
    expect(html).toContain('<meta name="supported-color-schemes" content="light dark">')
    expect(html).toContain('max-width:600px')
    expect(html).toContain('@media (max-width:600px)')
    expect(html).toContain('@media (prefers-color-scheme:dark)')
    // Outlook for Windows gets a fixed 600 px table; everyone else the fluid one.
    expect(html).toContain('<!--[if mso]><table role="presentation" width="600"')
  })

  it('marks every layout table as presentation', () => {
    const tables = html.match(/<table\b[^>]*>/g) ?? []
    expect(tables.length).toBeGreaterThan(3)
    for (const table of tables) expect(table).toContain('role="presentation"')
  })

  it('hides the preheader and puts it first in the body', () => {
    const body = html.slice(html.indexOf('<body'))
    const preheader = body.indexOf('Lo que dice la bandeja')
    expect(preheader).toBeGreaterThan(0)
    expect(preheader).toBeLessThan(body.indexOf('Un título'))
    expect(body).toMatch(/<div class="cu-preheader" style="display:none;[^"]*mso-hide:all/)
  })

  it('draws a bulletproof call to action at least 44 px tall', () => {
    expect(html).toContain('class="cu-btn"')
    expect(html).toContain('href="https://cambio-uruguay.com/x?a=1&amp;b=2"')
    // 14 px + 20 px line + 14 px = 48 px.
    expect(html).toMatch(
      /class="cu-btn-a" style="display:inline-block;padding:14px 28px;[^"]*line-height:20px/
    )
    expect(html).toContain('mso-padding-alt:14px 28px')
  })

  it('carries the reason and the unsubscribe link in the footer', () => {
    expect(html).toContain('Recibís este correo porque sí.')
    expect(html).toContain('href="https://cambio-uruguay.com/api/u?token=abc"')
    expect(html).toContain('>Darme de baja</a>')
  })

  it('draws links without underline, in weight 600, like the site', () => {
    const { html } = renderEmail({
      ...base,
      intro: ['Mirá ', { text: 'el dólar', href: 'https://cambio-uruguay.com/' }, '.'],
    })
    expect(html).not.toMatch(/text-decoration:\s*underline/)
    expect(html).toContain(
      'href="https://cambio-uruguay.com/" class="cu-link" style="color:#1565c0;text-decoration:none;font-weight:600;"'
    )
  })

  it('needs no external image or font', () => {
    expect(html).not.toMatch(/<img\b/)
    expect(html).not.toMatch(/<link\b/)
    expect(html).not.toMatch(/url\(/)
  })

  it('writes the same email as plain text', () => {
    expect(text).toBe(
      [
        'Un título',
        '',
        'La primera línea.',
        '',
        'Un párrafo.',
        '',
        'Ver más: https://cambio-uruguay.com/x?a=1&b=2',
        '',
        '--',
        'Recibís este correo porque sí.',
        'Darme de baja: https://cambio-uruguay.com/api/u?token=abc',
      ].join('\n')
    )
    expect(text).not.toMatch(/<[a-z]/i)
  })
})

describe('renderEmail: escaping', () => {
  const evil = '<img src=x onerror=alert(1)>"\'&'
  const { html, text } = renderEmail({
    ...base,
    preheader: evil,
    title: evil,
    tagline: evil,
    intro: [evil, { text: evil, href: `https://x.test/?q="><script>`, strong: true }],
    blocks: [
      { type: 'heading', text: evil },
      { type: 'paragraph', content: `${evil}\nsegunda`, preserveLines: true },
      { type: 'list', items: [evil] },
      { type: 'table', head: [evil], rows: [[evil]] },
      { type: 'facts', rows: [[evil, evil]] },
      { type: 'cards', items: [{ title: evil, lines: [evil], link: { href: evil, label: evil } }] },
    ],
    footer: { reason: evil, unsubscribe: { href: evil, label: evil } },
  })

  it('escapes every string it is given', () => {
    expect(html).not.toContain('<img')
    expect(html).not.toContain('<script>')
    expect(html).not.toContain('"><script>')
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;&quot;&#39;&amp;')
  })

  it('keeps the line breaks of a typed message, and nothing else', () => {
    expect(html).toContain('&amp;<br>segunda')
  })

  it('leaves the plain text unescaped', () => {
    expect(text).toContain(evil)
  })

  it('lets only an html block through, as given', () => {
    const out = renderEmail({
      ...base,
      blocks: [
        {
          type: 'html',
          html: '<p style="margin:0">ya <strong>escapado</strong></p>',
          text: 'ya escapado',
        },
      ],
    })
    expect(out.html).toContain('<p style="margin:0">ya <strong>escapado</strong></p>')
    expect(out.text).toContain('ya escapado')
  })

  it('refuses a lang attribute that is not a language tag', () => {
    expect(renderEmail({ ...base, lang: 'es" onload="x' }).html).toContain('<html lang="es" dir')
    expect(renderEmail({ ...base, lang: 'pt' }).html).toContain('<html lang="pt" dir')
  })

  it('escapes the five HTML characters', () => {
    expect(escapeEmailHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;'
    )
  })
})

describe('renderEmail: blocks', () => {
  it('keeps data tables as tables a screen reader can read', () => {
    const { html, text } = renderEmail({
      ...base,
      blocks: [
        {
          type: 'table',
          head: ['', 'Venta', 'Casa'],
          rows: [['USD', '$ 40,10', 'BROU']],
          align: ['left', 'right', 'left'],
        },
      ],
    })
    expect(html).toMatch(/<table class="cu-data"/)
    expect(html).toContain('<th scope="col"')
    expect(text).toContain('USD · Venta: $ 40,10 · Casa: BROU')
  })

  it('stacks key/value facts on a phone', () => {
    const { html, text } = renderEmail({
      ...base,
      blocks: [{ type: 'facts', rows: [['Tipo', 'Error']] }],
    })
    expect(html).toContain('<th scope="row"')
    expect(html).toContain('.cu-facts th,.cu-facts td{display:block!important')
    expect(text).toContain('Tipo: Error')
  })

  it('numbers an ordered list in both parts', () => {
    const { html, text } = renderEmail({
      ...base,
      blocks: [{ type: 'list', ordered: true, items: ['uno', 'dos'] }],
    })
    expect(html).toContain('<ol ')
    expect(text).toContain('1. uno\n2. dos')
  })

  it('omits the unsubscribe line when there is no list to leave', () => {
    const { html, text } = renderEmail({ ...base, footer: { reason: 'Porque sí.' } })
    expect(html).not.toContain('&middot;')
    expect(text.trim().endsWith('Porque sí.')).toBe(true)
  })
})

// Every email the app sends goes through the frame: one call per builder, the same markers.
describe('every app email uses the standard template', () => {
  const unsub = 'https://cambio-uruguay.com/api/newsletter/unsubscribe?token=abc'
  const daily = {
    date: '2026-12-01',
    currencies: [{ code: 'USD', bestSellRate: 40.1, changePct: 0.2, bestBuyHouse: 'BROU' }],
    news: [],
    ai: '',
  }
  const feedback = sanitizeFeedback({ kind: 'bug', message: 'hola', path: '/pizarra' })
  if (!('record' in feedback)) throw new Error('expected a record')
  const emails: Record<string, { html: string; text: string }> = {
    newsletterConfirm: buildConfirmEmail(
      'es',
      'https://cambio-uruguay.com/api/newsletter/confirm?token=a'
    ),
    newsletterDaily: buildDailyEmail(daily, 'es', unsub),
    topicConfirm: buildTopicConfirmEmail('aumento-jubilaciones-2027', 'es', 'https://x.test/c'),
    topicNotice: buildTopicNoticeEmail(
      'aumento-jubilaciones-2027',
      'definitivo',
      'es',
      'https://x.test/g',
      'https://x.test/u',
      { pct: 5.8, provisorioPct: 5.5, norma: null, fecha: null, url: null }
    ),
    feedback: feedbackEmail(feedback.record, { siteUrl: 'https://cambio-uruguay.com' }),
    bankos: bankosAlertEmail(
      [{ bankId: 'itau', bankName: 'Itaú', items: [{ brand: 'Super X', text: '15%' }], more: 0 }],
      'https://x.test/u'
    )!,
    rateAlert: rateAlertEmail({
      subject: 'USD compra < 39',
      body: 'La compra de USD está en 38,9.',
      accountUrl: 'https://cambio-uruguay.com/cuenta?tab=alerts',
      cancelUrl: 'https://x.test/u',
    }),
    adFree: adFreeThanksEmail({
      amount: '$ 400',
      provider: 'Mercado Pago',
      until: '1 de diciembre de 2027',
      pageUrl: 'https://cambio-uruguay.com/cuenta/sin-publicidad',
    }),
    adFreeExpiry: adFreeExpiryEmail({
      until: '1 de diciembre de 2027',
      daysLeft: 30,
      pageUrl: 'https://cambio-uruguay.com/cuenta/sin-publicidad',
    }),
    adFreeActivate: adFreeActivateEmail({
      amount: '$ 199',
      provider: 'Mercado Pago',
      email: 'persona@example.org',
      pageUrl: 'https://cambio-uruguay.com/cuenta/sin-publicidad',
    }),
    adFreeUnpaid: adFreeUnpaidEmail({
      amount: '$ 590',
      provider: 'Mercado Pago',
      pageUrl: 'https://cambio-uruguay.com/cuenta/sin-publicidad',
    }),
    panelWeekly: panelWeeklyEmail(
      {
        summary: { homes: 3, above: 1, price: 1, below: 1, late: 1 } as PanelWeek['summary'],
        changed: [],
        changedTotal: 0,
        stuck: [],
        stuckTotal: 0,
        zones: [],
      },
      { site: 'https://cambio-uruguay.com', unsubscribe: 'https://x.test/u' }
    ),
  }

  it.each(Object.keys(emails))('%s', name => {
    const { html, text } = emails[name]!
    expect(html).toContain('class="cu-container"')
    expect(html).toContain('class="cu-preheader"')
    expect(html).toContain('<meta name="color-scheme" content="light dark">')
    expect(html).toContain('Cambio Uruguay</p>')
    expect(text.length).toBeGreaterThan(0)
    expect(text).not.toMatch(/<\/?(p|a|table|td|div)\b/)
  })

  // A sender that builds its own markup again drifts out of the frame without failing anything.
  it('no sender writes its own email markup', () => {
    const files: string[] = []
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir)) {
        const path = join(dir, entry)
        if (statSync(path).isDirectory()) walk(path)
        else if (path.endsWith('.ts')) files.push(path)
      }
    }
    for (const dir of ['server/api', 'server/tasks', 'server/utils', 'utils']) walk(join(APP, dir))
    const offenders = files.filter(path => {
      if (path.endsWith('emailTemplate.ts')) return false
      const source = readFileSync(path, 'utf8')
      if (!source.includes('sendMail(') && !source.includes('renderEmail(')) return false
      return ['<!doctype html', '<p>', '<p style=', '<a href=', '<li>', '<h1'].some(tag =>
        source.toLowerCase().includes(tag)
      )
    })
    expect(offenders.map(path => relative(APP, path).replace(/\\/g, '/'))).toEqual([])
  }, 30_000)
})
