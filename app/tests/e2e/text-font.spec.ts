import { expect, test } from '@playwright/test'

// The text font and the first paint (utils/textFont.ts). Only a real build can show these two:
// the preload link is written from the client manifest, and the stand-in face lives in a stylesheet
// the build bundles. A unit test reads the sources; this reads what a visitor receives.
const PATHS = ['/', '/descuentos-con-tarjeta-uruguay']

for (const path of PATHS) {
  test(`${path}: the server HTML preloads the Latin text font, and only that font`, async ({
    request,
  }) => {
    const html = await (await request.get(path)).text()
    const fontPreloads = [...html.matchAll(/<link[^>]+rel="preload"[^>]*>/g)]
      .map(match => match[0])
      .filter(tag => tag.includes('as="font"'))
    expect(fontPreloads).toHaveLength(1)
    expect(fontPreloads[0]).toMatch(/Open_Sans-normal-400-latin\.[\w-]+\.woff2"/)
    // Without `crossorigin` the browser downloads the file twice: fonts are always fetched in
    // CORS mode and a preload in another mode is not reused.
    expect(fontPreloads[0]).toContain(' crossorigin')
    expect(fontPreloads[0]).toContain('type="font/woff2"')
  })
}

test('the preloaded file is the one the stylesheet uses', async ({ page }) => {
  const fontRequests: string[] = []
  page.on('request', req => {
    if (req.resourceType() === 'font' && req.url().includes('Open_Sans'))
      fontRequests.push(req.url())
  })
  await page.goto('/descuentos-con-tarjeta-uruguay')
  await page.evaluate(() => document.fonts.ready)
  const latin = fontRequests.filter(url => /Open_Sans-normal-400-latin\./.test(url))
  // One download: a second one would mean the preload named another URL than the CSS.
  expect(new Set(latin).size).toBe(1)
  expect(latin).toHaveLength(1)
})

test('while the web font is missing, text is set in the stand-in with its widths', async ({
  page,
}) => {
  // The web font never arrives: what is measured is the first paint of a first visit.
  await page.route(/Open_Sans[^/]*\.woff2/, route => route.abort())
  await page.goto('/descuentos-con-tarjeta-uruguay')
  const result = await page.evaluate(async () => {
    const family = getComputedStyle(document.querySelector('h1')!).fontFamily
    const context = document.createElement('canvas').getContext('2d')!
    const text = 'Marcá tus tarjetas y mirá en el mapa qué comercios te dan descuento.'
    const width = (font: string) => {
      context.font = font
      return context.measureText(text).width
    }
    return {
      family,
      // A family nobody declared: the width the browser falls back to when a face is not there.
      missing: width('400 100px "Open Sans Fallback"') === width('400 100px "No Such Family Cu"'),
      regular: width('400 100px "Open Sans Fallback"') / width('400 100px Arial'),
      semibold: width('600 100px "Open Sans Fallback"') / width('700 100px Arial'),
      bold: width('700 100px "Open Sans Fallback"') / width('700 100px Arial'),
    }
  })
  expect(result.family).toContain('Open Sans Fallback')
  // A machine without Arial (the CI runner, Android) skips the face by design: the stack goes on
  // to `sans-serif` and there is nothing to measure.
  test.skip(result.missing, 'no local Arial on this machine')
  expect(result.regular).toBeCloseTo(1.027, 2)
  expect(result.semibold).toBeCloseTo(1, 2)
  expect(result.bold).toBeCloseTo(1.028, 2)
})
