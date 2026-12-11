import { describe, expect, it } from 'vitest'
import { actionPageHtml } from '../../server/utils/actionPage'
import { EMAIL_COLORS } from '../../utils/emailTemplate'

describe('actionPageHtml: the page behind a link in an email', () => {
  const page = actionPageHtml({
    lang: 'es',
    title: 'Dejar de recibir <estos> correos',
    body: 'Vas a dejar de recibir "esto".',
    form: { action: '/api/x/unsubscribe?token=abc&y=1', label: 'Darme de baja' },
    link: { href: '/cuenta', label: 'Ir a mi cuenta' },
  })

  it('wears the site palette in light and dark, not a bare page', () => {
    expect(page).toContain(`background:${EMAIL_COLORS.action}`)
    expect(page).toContain(`background:${EMAIL_COLORS.midnight}`)
    expect(page).toContain('@media (prefers-color-scheme:dark)')
    expect(page).not.toContain('#16c784')
    expect(page).toContain('class="brand" href="/">Cambio Uruguay</a>')
  })

  it('escapes every string and keeps the act behind a POST', () => {
    expect(page).toContain('Dejar de recibir &lt;estos&gt; correos')
    expect(page).toContain('&quot;esto&quot;')
    expect(page).toContain('<form method="post" action="/api/x/unsubscribe?token=abc&amp;y=1">')
    expect(page).not.toContain('<script')
    expect(page).toContain('noindex,nofollow')
  })

  it('links without underline and keeps touch targets', () => {
    expect(page).not.toMatch(/text-decoration:\s*underline/)
    expect(page).toContain('min-height:48px')
    expect(page).toContain('min-height:44px')
  })

  it('drops the form when there is nothing to do and sends other languages to their home', () => {
    const done = actionPageHtml({
      lang: 'pt',
      title: 'Pronto',
      body: 'x',
      link: { href: '/pt/', label: 'Início' },
    })
    expect(done).not.toContain('<form')
    expect(done).toContain('<html lang="pt"')
    expect(done).toContain('class="brand" href="/pt">')
    expect(
      actionPageHtml({ lang: 'es" x', title: 't', body: 'b', link: { href: '/', label: 'h' } })
    ).toContain('<html lang="es"')
  })
})
