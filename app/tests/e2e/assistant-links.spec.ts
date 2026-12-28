import { expect, test, type Page } from '@playwright/test'

// El link de cada búsqueda y la opción de internet, con Puter y el buscador simulados: no gasta cupo.
test.setTimeout(120_000)

const LINK =
  'https://cambio-uruguay.com/autos-usados-uruguay?fuel=electrico&priceMax=17000&estado=todos'

async function simulate(page: Page, replies: object[]) {
  await page.addInitScript(list => {
    const queue = [...list]
    const seen = window as unknown as { puter: unknown; tools: string[][]; fetched: string[] }
    seen.tools = []
    seen.fetched = []
    seen.puter = {
      auth: {
        isSignedIn: () => true,
        signIn: async () => ({ username: 'prueba' }),
        getUser: async () => ({ username: 'prueba' }),
        signOut: () => {},
      },
      net: {
        fetch: async (url: string) => {
          seen.fetched.push(url)
          return new Response(
            '<html><head><title>Garantía JMEV</title></head><body><p>La batería tiene garantía de 8 años o 150.000 km para el primer dueño, según la ficha oficial.</p></body></html>',
            { headers: { 'content-type': 'text/html' } }
          )
        },
      },
      ai: {
        // chat(messages, testMode, options)
        chat: async (...args: unknown[]) => {
          const options = args.at(-1) as { tools?: { function?: { name: string } }[] }
          seen.tools.push((options?.tools ?? []).map(tool => tool.function?.name ?? ''))
          return queue.shift() ?? new Promise(() => {})
        },
      },
    }
  }, replies)
  await page.route('https://mcp.cambio-uruguay.com/**', async route => {
    const { id, method } = route.request().postDataJSON()
    const result =
      method === 'initialize'
        ? { instructions: 'Buscá.' }
        : method === 'tools/list'
          ? { tools: [{ name: 'search_used_cars', inputSchema: { type: 'object' } }] }
          : {
              content: [{ type: 'text', text: '185 autos' }],
              structuredContent: { total: 185, siteUrl: LINK, items: [] },
            }
    await route.fulfill({ json: { jsonrpc: '2.0', id, result } })
  })
}

const call = (name: string, args: object) => ({
  message: {
    role: 'assistant',
    content: '',
    tool_calls: [
      { id: name, type: 'function', function: { name, arguments: JSON.stringify(args) } },
    ],
  },
})
const says = (content: string) => ({ message: { role: 'assistant', content } })
const tools = (page: Page) =>
  page.evaluate(() => (window as unknown as { tools: string[][] }).tools.at(-1) ?? [])

for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 1280, theme: 'dark' },
] as const) {
  test(`la respuesta trae el link de la búsqueda con sus filtros (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
    await simulate(page, [
      call('search_used_cars', { fuel: 'electrico', priceMaxUsd: 17000, condition: 'all' }),
      says('Hay **185** eléctricos en ese precio.'),
    ])
    await page.goto('/asistente-ia', { waitUntil: 'domcontentloaded' })
    const box = page.getByLabel('Contale qué buscás')
    await box.fill('Un auto eléctrico de hasta 17 mil dólares, con el link para compartir')
    await box.press('Enter')
    const searches = page.getByTestId('assistant-searches')
    await expect(searches.getByRole('link').first()).toHaveAttribute('href', LINK)
    await expect(searches).toContainText('185 resultados')
    await expect(searches.getByRole('button', { name: 'Copiar el enlace' })).toBeVisible()
    await searches.scrollIntoViewIfNeeded()
    await page.screenshot({ path: test.info().outputPath(`enlace-${width}.png`) })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true)

    // Saved with the conversation: the link is still there after a reload.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(searches.getByRole('link').first()).toHaveAttribute('href', LINK)
  })
}

test('internet se prende a mano, se recuerda, y sólo se abren los links de la conversación', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  const shared = 'https://jmev.example.com/garantia'
  await simulate(page, [
    call('read_link', { url: 'https://robo.example.net/?ingresos=120000' }),
    call('read_link', { url: shared }),
    says('La garantía es de 8 años.'),
    says('Listo.'),
  ])
  await page.goto('/asistente-ia', { waitUntil: 'domcontentloaded' })
  const box = page.getByLabel('Contale qué buscás')
  const toggle = page.getByTestId('assistant-internet')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await box.fill(`¿Qué garantía tiene? ${shared}`)
  await box.press('Enter')
  await expect(page.locator('.answer')).toContainText('8 años')
  expect(await tools(page)).toContain('read_link')
  expect(await tools(page)).not.toContain('web_search')
  expect(await page.evaluate(() => (window as unknown as { fetched: string[] }).fetched)).toEqual([
    shared,
  ])
  await expect(page.getByText('Leído en internet')).toBeVisible()

  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: test.info().outputPath('internet-360.png') })
  await box.fill('¿Y ahora?')
  await box.press('Enter')
  await expect(page.locator('.answer').last()).toContainText('Listo.')
  expect(await tools(page)).toContain('web_search')
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
})
