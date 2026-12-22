import { expect, test, type Page } from '@playwright/test'

// El chat de /asistente-ia con Puter y el buscador simulados: ninguna consulta gasta el cupo de nadie.
test.setTimeout(180_000)

/** What the model says, in order; without a reply left it never answers. */
async function simulate(page: Page, replies: object[]) {
  await page.addInitScript(list => {
    const queue = [...list]
    ;(window as unknown as { puter: unknown }).puter = {
      auth: {
        isSignedIn: () => true,
        signIn: async () => ({ username: 'prueba' }),
        getUser: async () => ({ username: 'prueba' }),
        signOut: () => {},
      },
      ai: { chat: async () => queue.shift() ?? new Promise(() => {}) },
    }
  }, replies)
  await page.route('https://mcp.cambio-uruguay.com/**', async route => {
    const { id, method } = route.request().postDataJSON()
    const result =
      method === 'initialize'
        ? { instructions: 'Buscá.' }
        : method === 'tools/list'
          ? { tools: [{ name: 'search_used_cars', inputSchema: { type: 'object' } }] }
          : { content: [{ type: 'text', text: '3 autos' }] }
    await route.fulfill({ json: { jsonrpc: '2.0', id, result } })
  })
}

const search = (id: string) => ({
  id,
  type: 'function',
  function: { name: 'search_used_cars', arguments: '{"brand":"citroen"}' },
})

for (const width of [360, 1280]) {
  test(`una respuesta que no llega se puede detener y reintentar (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await simulate(page, [
      { message: { role: 'assistant', content: '', tool_calls: [search('a'), search('b')] } },
    ])
    await page.goto('/asistente-ia', { waitUntil: 'domcontentloaded' })
    const box = page.getByLabel('Contale qué buscás')
    await box.fill('Buscar un Citroën de hasta 10 mil dólares')
    await box.press('Enter')
    await expect(page.locator('.step.done')).toHaveCount(2)
    await expect(page.locator('.step.running')).toHaveText('Armando la respuesta')
    await page.screenshot({ path: test.info().outputPath(`turno-${width}.png`) })
    await page.getByRole('button', { name: 'Detener' }).click()
    const unanswered = page.getByTestId('assistant-unanswered')
    await expect(unanswered).toContainText('Detuviste la respuesta.')
    await expect(page.locator('.bubble')).toHaveText('Buscar un Citroën de hasta 10 mil dólares')
    await expect(unanswered.getByRole('button', { name: 'Reintentar' })).toBeVisible()
    await page.screenshot({ path: test.info().outputPath(`sin-respuesta-${width}.png`) })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    ).toBe(true)
  })
}
