import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  adFreeActivateEmail,
  adFreeThanksEmail,
  withdrawalCopyEmail,
  withdrawalNoticeEmail,
} from '../../utils/transactionalEmails'
import { WITHDRAWAL_LABEL, withdrawalMoment, withdrawalRequestOf } from '../../utils/withdrawal'
import { PROTECTED_LEGAL_NAMES } from '../../scripts/i18n/lib/machine-translate.mjs'

const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')
const LINK = 'https://cambio-uruguay.com/boton-de-arrepentimiento'

// Ley 17.250 art. 16, as replaced by Ley 20.531 art. 108: «en forma visible, en un lugar destacado y
// en el primer acceso, un vínculo que se debe denominar "Botón de arrepentimiento"».
describe('the «Botón de arrepentimiento» that the law asks for', () => {
  it('has the name of the law, untranslated in every language', () => {
    expect(WITHDRAWAL_LABEL).toBe('Botón de arrepentimiento')
    expect(PROTECTED_LEGAL_NAMES).toContain(WITHDRAWAL_LABEL)
    for (const file of [
      'components/WithdrawalLink.vue',
      'components/Footer.vue',
      'components/MobileNavList.vue',
      'components/NavMoreMenu.vue',
      'pages/pizarra.vue',
      'pages/terminos.vue',
      'pages/cuenta/sin-publicidad.vue',
      'pages/boton-de-arrepentimiento.vue',
    ])
      expect(read(file), file).toMatch(
        /<span lang="es"(?: dir="ltr")? translate="no">\{\{ WITHDRAWAL_LABEL \}\}<\/span>/
      )
  })

  const templateOf = (path: string) => {
    const file = read(path)
    return file.slice(file.indexOf('<template>'), file.lastIndexOf('</template>'))
  }

  it('is a real link on the first screen of the home page and of the page that sells', () => {
    expect(templateOf('pages/index.vue')).toMatch(
      /<TrustBar [^>]*\/>\s*<!--[^>]*-->\s*<div class="hero-anim mb-6">\s*<WithdrawalLink place="home" \/>/
    )
    const checkout = templateOf('pages/cuenta/sin-publicidad.vue')
    const head = checkout.slice(checkout.indexOf('<header'), checkout.indexOf('</header>'))
    expect(head).toMatch(
      /<\/p>\s*<!--[^>]*-->\s*<WithdrawalLink place="checkout" class="mt-4" \/>\s*$/
    )

    const link = read('components/WithdrawalLink.vue')
    expect(templateOf('components/WithdrawalLink.vue')).toContain(
      ':to="localePath(WITHDRAWAL_PATH)"'
    )
    expect(templateOf('components/WithdrawalLink.vue')).not.toMatch(/v-if|v-show|ClientOnly/)
    expect(link).not.toMatch(/display:\s*none|visibility:\s*hidden/)
  })

  it('is in the menus and the footer of every page, and not in the site bar', () => {
    for (const path of [
      'components/MobileNavList.vue',
      'components/NavMoreMenu.vue',
      'components/Footer.vue',
    ])
      expect(templateOf(path), path).toContain(':href="localePath(WITHDRAWAL_PATH)"')
    // It opens without the layout's menus and footer, so it has its own.
    expect(templateOf('pages/pizarra.vue')).toMatch(
      /<footer class="pz-foot">[\s\S]*?:to="localePath\(WITHDRAWAL_PATH\)"[\s\S]*?<\/footer>/
    )
    expect(read('layouts/default.vue')).not.toMatch(/Withdrawal/i)
  })

  it('is in both emails that follow a payment', () => {
    const pageUrl = 'https://cambio-uruguay.com/cuenta/sin-publicidad'
    const amount = { amount: '$ 400', provider: 'Mercado Pago', pageUrl }
    for (const mail of [
      adFreeThanksEmail({ ...amount, until: '1 de diciembre de 2027' }),
      adFreeActivateEmail({ ...amount, email: 'a@b.com', pageUrl: `${pageUrl}?orden=1` }),
    ]) {
      expect(mail.html).toContain(`href="${LINK}"`)
      expect(mail.text).toContain(WITHDRAWAL_LABEL)
    }
  })
})

describe('the request', () => {
  it('needs only the email', () => {
    expect(withdrawalRequestOf({ email: ' Ana@Example.com ' })).toEqual({
      request: { email: 'ana@example.com', payment: '', comment: '' },
    })
  })

  it('writes the moment in the time of Uruguay', () => {
    expect(withdrawalMoment('2027-01-01T01:15:00Z')).toBe('31 de diciembre de 2026, 22:15')
  })
})

describe('its emails', () => {
  const request = {
    reference: 'BA-20270102-ABC234',
    email: 'ana@example.com',
    payment: '"><script>',
    comment: 'uno\ndos',
    locale: 'es',
    createdAt: new Date('2027-01-02T15:04:00Z'),
  }

  it.each([
    ['es', 'es', '2 de enero de 2027, 12:04', LINK],
    ['en', 'en', '2 January 2027, 12:04', LINK.replace('.com/', '.com/en/')],
    ['pt', 'pt', '2 de janeiro de 2027, 12:04', LINK.replace('.com/', '.com/pt/')],
    ['fr', 'es', '2 de enero de 2027, 12:04', LINK],
  ])('the receipt in %s has the number, the date and the time', (locale, lang, moment, link) => {
    const mail = withdrawalCopyEmail({ ...request, locale }, 'https://cambio-uruguay.com')
    expect(mail.html).toContain(`lang="${lang}"`)
    expect(mail.text).toContain(moment)
    expect(mail.subject).toContain(request.reference)
    expect(mail.html).toContain(`href="${link}"`)
    expect(mail.text).toContain(WITHDRAWAL_LABEL)
  })

  it('the notice escapes what the buyer wrote', () => {
    const { html } = withdrawalNoticeEmail(request)
    expect(html).not.toContain('<script>')
    expect(html).toContain('&lt;script&gt;')
  })
})
