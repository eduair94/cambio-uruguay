import { describe, expect, it } from 'vitest'
import {
  SITE_REVIEW_BODY_MAX_BYTES,
  SITE_REVIEW_CONTENT_QUESTIONS,
  SITE_REVIEW_EMPTY_MESSAGE,
  SITE_REVIEW_GROUPS,
  SITE_REVIEW_QUESTIONS,
  SITE_REVIEW_SHOT_MAX_BYTES,
  SITE_REVIEW_SHOTS_MAX,
  SITE_REVIEW_TEXT_MAX,
  sanitizeSiteReview,
  siteReviewEmail,
  siteReviewFailure,
  siteReviewHasContent,
  siteReviewPagePath,
  siteReviewSectionFor,
  siteReviewSource,
} from '../../utils/siteReview'
import { rentalMessages } from '../../utils/rentalMessages'

// /opinion-detallada: closed lists, bounded texts, the origin list, and a review that says nothing
// refused. The questions are the page's and the server's at once.

describe('the questions', () => {
  it('have unique ids', () => {
    const ids = SITE_REVIEW_QUESTIONS.map(question => question.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('bound every text to 1000 characters or less', () => {
    for (const question of SITE_REVIEW_QUESTIONS)
      if (question.kind === 'text')
        expect(question.maxLength, question.id).toBeLessThanOrEqual(SITE_REVIEW_TEXT_MAX)
  })

  it('name the rental filter groups as the filter panel does', () => {
    const sobra = SITE_REVIEW_QUESTIONS.find(question => question.id === 'sobra')!
    const labels = sobra.kind === 'multi' ? sobra.options.map(option => option.label) : []
    const es = rentalMessages.es as Record<string, string>
    for (const key of [
      'whereSearch',
      'rentBudget',
      'homeSearch',
      'totalAndExpenses',
      'features',
      'conditions',
      'neighborhoodServices',
      'sourceAndAvailability',
      'nearby',
    ])
      expect(labels, key).toContain(`Filtro «${es[key]}»`)
  })

  it('a body with three screenshots at the cap fits the request cap', () => {
    expect(SITE_REVIEW_BODY_MAX_BYTES).toBeGreaterThan(
      (SITE_REVIEW_SHOTS_MAX * SITE_REVIEW_SHOT_MAX_BYTES * 4) / 3
    )
    expect(SITE_REVIEW_GROUPS.map(group => group.id)).toContain('prioridad')
  })
})

describe('sanitizeSiteReview', () => {
  it('keeps closed lists and texts, apart', () => {
    const result = sanitizeSiteReview({
      source: 'whatsapp',
      answers: {
        seccion: 'alquileres',
        url: '/alquileres-uruguay?barrio=pocitos',
        dispositivo: 'iphone',
        navegador: 'safari',
        sobra: ['filtro-portal', 'cookies', 'inventado'],
        fallo: ['login-google'],
        pasos: '1. Abrí\n2. Toqué Google',
        facilidad: 2,
        inventada: 'x',
      },
      email: ' Persona@Example.com ',
      contactOk: true,
    })
    expect(result).toEqual({
      record: {
        source: 'whatsapp',
        surveyVersion: '2026-12',
        section: 'alquileres',
        page: '/alquileres-uruguay?barrio=pocitos',
        device: 'iphone',
        browser: 'safari',
        answers: { sobra: ['filtro-portal', 'cookies'], fallo: ['login-google'], facilidad: 2 },
        texts: { pasos: '1. Abrí\n2. Toqué Google' },
        email: 'persona@example.com',
        contactOk: true,
        technical: true,
      },
    })
  })

  it('refuses a review that only says where', () => {
    expect(
      sanitizeSiteReview({ answers: { seccion: 'autos', dispositivo: 'android', url: '/x' } })
    ).toEqual({ error: 'empty' })
    expect(sanitizeSiteReview({})).toEqual({ error: 'empty' })
    expect(sanitizeSiteReview({ answers: { falto: '   ' } })).toEqual({ error: 'empty' })
  })

  it('takes a screenshot alone as an answer', () => {
    const result = sanitizeSiteReview({ answers: { seccion: 'autos' } }, 1)
    expect('record' in result && result.record.section).toBe('autos')
  })

  it('cuts every text at its bound', () => {
    const result = sanitizeSiteReview({
      answers: { falto: 'a'.repeat(5000), url: 'b'.repeat(900) },
    })
    expect('record' in result && result.record.texts.falto).toHaveLength(SITE_REVIEW_TEXT_MAX)
    expect('record' in result && result.record.page).toHaveLength(300)
  })

  it('refuses a malformed email, and contact permission needs an email', () => {
    expect(sanitizeSiteReview({ answers: { falto: 'x' }, email: 'no-es-correo' })).toEqual({
      error: 'email',
    })
    const result = sanitizeSiteReview({ answers: { falto: 'x' }, contactOk: true })
    expect('record' in result && result.record.contactOk).toBe(false)
    expect('record' in result && result.record.technical).toBe(false)
  })

  it('stores an unknown origin as otro', () => {
    expect(siteReviewSource('whatsapp')).toBe('whatsapp')
    expect(siteReviewSource('correo')).toBe('correo')
    expect(siteReviewSource('redes')).toBe('redes')
    expect(siteReviewSource('tiktok')).toBe('otro')
    expect(siteReviewSource(undefined)).toBe('otro')
    expect(siteReviewSource(['whatsapp'])).toBe('otro')
  })
})

describe('?pagina= prefill', () => {
  it('keeps same-site paths only', () => {
    expect(siteReviewPagePath('/alquileres-uruguay')).toBe('/alquileres-uruguay')
    expect(siteReviewPagePath('https://cambio-uruguay.com/autos-usados-uruguay?x=1')).toBe(
      '/autos-usados-uruguay?x=1'
    )
    expect(siteReviewPagePath('https://evil.example/a')).toBe('')
    expect(siteReviewPagePath('//evil.example/a')).toBe('')
    expect(siteReviewPagePath('/a"><script>')).toBe('')
    expect(siteReviewPagePath(['/x'])).toBe('')
  })

  it('maps a path to its section', () => {
    expect(siteReviewSectionFor('/alquileres-uruguay')).toBe('alquileres')
    expect(siteReviewSectionFor('/alquiler/montevideo/pocitos')).toBe('alquileres')
    expect(siteReviewSectionFor('/autos-usados-uruguay/precios/chevrolet-onix')).toBe('autos')
    expect(siteReviewSectionFor('/equipar-casa-uruguay')).toBe('equipar')
    expect(siteReviewSectionFor('/descuentos-con-tarjeta-uruguay')).toBe('tarjetas')
    expect(siteReviewSectionFor('/')).toBe('portada')
    expect(siteReviewSectionFor('/en')).toBe('portada')
    expect(siteReviewSectionFor('/guias/como-comprar-dolares')).toBe('otra')
    expect(siteReviewSectionFor('')).toBeNull()
  })
})

describe('siteReviewHasContent', () => {
  it('ignores the locating answers', () => {
    expect(siteReviewHasContent({ seccion: 'autos', navegador: 'chrome' }, 0)).toBe(false)
    expect(siteReviewHasContent({ facilidad: 4 }, 0)).toBe(true)
    expect(siteReviewHasContent({ sobra: [] }, 0)).toBe(false)
    expect(siteReviewHasContent({}, 2)).toBe(true)
  })
})

describe('siteReviewEmail', () => {
  it('lists the answers by their labels and escapes what the person wrote', () => {
    const result = sanitizeSiteReview({
      source: 'correo',
      answers: {
        seccion: 'alquileres',
        sobra: ['filtro-salud'],
        una_cosa: '<b>menos filtros</b>',
        facilidad: 2,
      },
    })
    if (!('record' in result)) throw new Error('expected a record')
    const mail = siteReviewEmail(result.record, { shots: 2, at: new Date('2026-12-03T12:00:00Z') })
    expect(mail.subject).toBe(
      '[Cambio Uruguay] Opinión detallada (Alquileres): <b>menos filtros</b>'
    )
    expect(mail.text).toContain('Filtro «Cerca de un centro de salud»')
    expect(mail.text).toContain('2 de 5')
    expect(mail.text).toContain('Correo')
    expect(mail.html).not.toContain('<b>menos filtros</b>')
    expect(mail.html).toContain('&lt;b&gt;menos filtros&lt;/b&gt;')
  })
})

// What /opinion-detallada says when sending fails, read from the exact statusMessage strings
// server/api/site-review/index.post.ts throws (siteReviewApi.test.ts pins those on the server side).
describe('siteReviewFailure', () => {
  const names = ['inicio.png', 'filtros.png']

  it('names the screenshot the server refused and points at it', () => {
    const result = siteReviewFailure({ status: 400, reasons: ['shot:type:1'], shotNames: names })
    expect(result).toEqual({
      message:
        'La captura «filtros.png»: no es una imagen PNG, JPG o WebP. Quitala y probá de nuevo.',
      shot: 1,
    })
    expect(siteReviewFailure({ reasons: ['shot:size:0'], shotNames: names }).shot).toBe(0)
  })

  it('does not point at a screenshot the person no longer has', () => {
    const result = siteReviewFailure({ status: 400, reasons: ['shot:count:3'], shotNames: names })
    expect(result.shot).toBeUndefined()
    expect(result.message).toMatch(/^Una captura: hay más de 3 capturas\./)
  })

  it('reads the bot check, the size, the rate, the load and the answers', () => {
    const message = (status: number | undefined, ...reasons: string[]) =>
      siteReviewFailure({ status, reasons, shotNames: [] }).message
    expect(message(403, 'bot-check:reused')).toMatch(/robot/)
    expect(message(413, 'Review too large')).toMatch(/pesan demasiado juntas/)
    expect(message(429, 'Too many reviews')).toMatch(/varias seguidas/)
    expect(message(503, 'Busy, try again')).toMatch(/mucha gente/)
    expect(message(400, 'Invalid review: empty')).toBe(SITE_REVIEW_EMPTY_MESSAGE)
    expect(message(400, 'Invalid review: email')).toBe('Revisá el correo.')
    expect(message(undefined)).toMatch(/No pudimos enviarlo/)
  })
})

describe('the page counts only what can be sent', () => {
  it('leaves «Dónde» out of the count', () => {
    const ids = SITE_REVIEW_CONTENT_QUESTIONS.map(question => question.id)
    for (const locating of ['seccion', 'url', 'dispositivo', 'navegador'])
      expect(ids).not.toContain(locating)
    expect(ids).toContain('sobra')
    expect(ids).toContain('facilidad')
  })

  it('draws the long locating lists as drop-downs, not a screen of radios', () => {
    const where = SITE_REVIEW_GROUPS.find(group => group.id === 'donde')!.questions
    const radios = where
      .filter(question => question.kind === 'single' && question.display !== 'select')
      .reduce(
        (sum, question) => sum + (question.kind === 'single' ? question.options.length : 0),
        0
      )
    expect(radios).toBeLessThanOrEqual(4)
    for (const question of where)
      if (question.kind === 'single' && question.display === 'select')
        expect(question.label).toBeTruthy()
  })
})
