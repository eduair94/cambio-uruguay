// Cuatro arreglos chicos que salieron de medir la página publicada (sondas del 2026-11-20, 390x844,
// tema claro, axe + objetivos táctiles de menos de 40 px):
//
//  1. La bandera de la tarjeta de auto («Menciona choque, airbags o reparaciones») es justo la
//     advertencia que el lector tiene que ver, y salía en ámbar #ff8f00 a 12 px sobre blanco:
//     2,28:1. La de «Bajó US$ 900» (teal #00897b) daba 4,31:1. Las dos fallan 4,5:1 a 12 px. El tema
//     oscuro ya contrasta y no se toca.
//  2. «Configurar cookies», la única forma de volver a abrir el consentimiento, medía 105x18 en el pie.
//  3. «Usar» en cada banco de /herramientas/calculadora-plazo-fijo medía 56x28 en el teléfono, y es
//     la única acción de la fila.
//  4. La foto principal de la ficha del auto es el LCP del teléfono (2,8 s) y no pedía prioridad.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from '@vue/compiler-sfc'
import { describe, expect, it } from 'vitest'

const APP = join(__dirname, '..', '..')

function sfc(path: string) {
  const filename = join(APP, path)
  const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
  const css = descriptor.styles
    .map(style => style.content.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''))
    .join('\n')
  return { template: descriptor.template?.content ?? '', css }
}

function bodyOf(css: string, selector: string): string {
  const escaped = selector.replace(/[.()[\]]/g, m => `\\${m}`).replace(/\s+/g, '\\s+')
  const match = css.match(new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`))
  expect(match, selector).not.toBeNull()
  return match![1]!
}

/** Contraste WCAG 2.x de un color hexadecimal contra blanco. */
function contrastOnWhite(hex: string): number {
  const channels = hex
    .replace('#', '')
    .match(/../g)!
    .map(part => parseInt(part, 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  const luminance = 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
  return 1.05 / (luminance + 0.05)
}

// Desde el 2026-12-05 las etiquetas viven en la hoja compartida de las tarjetas de aviso
// (assets/css/listing-cards.css) y el tono del tema claro es una tinta de assets/css/tokens.css.
function globalCss(path: string): string {
  return readFileSync(join(APP, path), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
}

describe('las etiquetas de la tarjeta de aviso contrastan en el tema claro', () => {
  const tokens = globalCss('assets/css/tokens.css')
  const cards = globalCss('assets/css/listing-cards.css')
  const { css: carCss } = sfc('components/cars/ListingCard.vue')
  const TONES = { flag: 'warning', drop: 'info' } as const

  it('la prueba mide lo que midió axe', () => {
    // Los dos colores que salían en producción, para que la función no apruebe cualquier cosa.
    expect(contrastOnWhite('#ff8f00')).toBeLessThan(2.4)
    expect(contrastOnWhite('#00897b')).toBeLessThan(4.5)
  })

  for (const [modifier, tone] of Object.entries(TONES)) {
    it(`--cu-${tone}-ink tiene en el tema claro un color propio con 4,5:1 o más`, () => {
      const body = bodyOf(tokens, '.v-theme--light')
      const color = body.match(new RegExp(`--cu-${tone}-ink:\\s*(#[0-9a-fA-F]{6})`))?.[1]
      expect(color, `--cu-${tone}-ink sin color fijo en el tema claro`).toBeDefined()
      expect(contrastOnWhite(color!)).toBeGreaterThanOrEqual(4.5)
    })

    it(`.cu-listing-card__tag--${modifier} usa la tinta --cu-${tone}-ink`, () => {
      expect(bodyOf(cards, `.cu-listing-card__tag--${modifier}`)).toMatch(
        new RegExp(`color:\\s*var\\(--cu-${tone}-ink\\)`)
      )
    })
  }

  it.each(['success', 'error'])('--cu-%s-ink también llega a 4,5:1 sobre blanco', tone => {
    const color = bodyOf(tokens, '.v-theme--light').match(
      new RegExp(`--cu-${tone}-ink:\\s*(#[0-9a-fA-F]{6})`)
    )?.[1]
    expect(contrastOnWhite(color!)).toBeGreaterThanOrEqual(4.5)
  })

  it('el tema oscuro sigue tomando los colores del tema', () => {
    const dark = bodyOf(tokens, '.v-theme--dark')
    expect(dark).toMatch(/--cu-warning-ink:\s*rgb\(var\(--v-theme-warning\)\)/)
    expect(dark).toMatch(/--cu-info-ink:\s*rgb\(var\(--v-theme-info\)\)/)
    expect(dark).toMatch(/--cu-success-ink:\s*rgb\(var\(--v-theme-success\)\)/)
    expect(bodyOf(carCss, '.car-badge--deal')).toMatch(/var\(--cu-success-ink\)/)
  })
})

describe('«Configurar cookies» del pie es un objetivo táctil', () => {
  const { template, css } = sfc('components/Footer.vue')

  it('el botón sigue en el pie', () => {
    expect(template).toMatch(/<button type="button" class="cu-footer__cookies"/)
  })

  it('mide al menos 44 px de alto', () => {
    const body = bodyOf(css, '.cu-footer__cookies')
    expect(Number(body.match(/min-height:\s*(\d+)px/)?.[1])).toBeGreaterThanOrEqual(44)
    // Un botón inline no toma el alto: tiene que ser una caja flexible centrada.
    expect(body).toMatch(/display:\s*inline-flex/)
    expect(body).toMatch(/align-items:\s*center/)
  })
})

describe('los botones «Usar» de la calculadora de plazo fijo', () => {
  const { template, css } = sfc('pages/herramientas/calculadora-plazo-fijo.vue')

  it('los dos botones llevan la clase que los agranda en el teléfono', () => {
    // El texto pasa a «En uso» cuando la tasa ya está puesta: se lee el de elegirla.
    const buttons = [
      ...template.matchAll(/<VBtn\b[^>]*>[^<]*'(Usar(?: esta tasa)?)' \}\}\s*<\/VBtn>/g),
    ]
    expect(buttons.map(m => m[1])).toEqual(['Usar', 'Usar esta tasa'])
    for (const [tag] of buttons) expect(tag).toMatch(/class="rate-use-btn"/)
  })

  it('en xs miden 44 px de alto; en escritorio quedan como estaban', () => {
    // Por CSS y no con useDisplay(): el HTML se cachea en el borde y servidor y cliente tienen
    // que dibujar el mismo marcado.
    const media = css.match(/@media \(max-width: 599\.98px\)\s*\{([\s\S]*?)\n\}/)
    expect(media, 'falta el bloque xs').not.toBeNull()
    const rule = media![1]!.match(/\.rate-use-btn\s*\{([^}]*)\}/)
    expect(rule).not.toBeNull()
    expect(Number(rule![1]!.match(/min-height:\s*(\d+)px/)?.[1])).toBeGreaterThanOrEqual(44)
    expect(template.match(/class="rate-use-btn"/g)).toHaveLength(2)
    expect(template).not.toMatch(/useDisplay/)
  })
})

describe('la foto principal de la ficha del auto pide prioridad', () => {
  // Desde el 11/12/2026 la foto la dibuja la galería compartida (directory/Gallery): la ficha le
  // pide prioridad y la galería se la da a la primera foto, sin lazy.
  const page = sfc('pages/autos-usados-uruguay/[key].vue').template
  const gallery = sfc('components/directory/Gallery.vue').template
  const tag = page.match(/<DirectoryGallery\b([^>]*)\/>/)
  const photo = gallery.match(/<img\s([^>]*class="dir-gallery__photo"[^>]*)\/>/)

  it('la ficha usa la galería compartida y le pide prioridad', () => {
    expect(tag, 'la ficha dejó de usar DirectoryGallery').not.toBeNull()
    expect(tag![1]).toMatch(/\spriority\b/)
    expect(tag![1]).toMatch(/:pictures="gallery"/)
  })

  it('la galería da fetchpriority="high" a la primera foto, decodifica aparte y eager a la actual', () => {
    expect(photo, 'cambió el marcado de la foto de la galería').not.toBeNull()
    expect(photo![1]).toMatch(/:fetchpriority="priority && position === 0 \? 'high' : undefined"/)
    // Con `priority` (la ficha) nunca frena el dibujo de la página; `sync` es de la vista rápida.
    expect(photo![1]).toContain(`:decoding="position === current && !priority ? 'sync' : 'async'"`)
    expect(photo![1]).toMatch(/:loading="position === current \? 'eager' : 'lazy'"/)
  })
})
