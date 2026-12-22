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

const says = (content: string) => ({ message: { role: 'assistant', content } })

for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 1280, theme: 'dark' },
] as const) {
  test(`las conversaciones se guardan, se retoman y se borran (${width}px)`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
    const shot = (name: string) =>
      page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`) })
    const noScroll = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true)
    const box = page.getByLabel('Contale qué buscás')
    const list = page.getByTestId('assistant-chats')
    const rows = page.getByTestId('assistant-chat-row')
    const openList = async () => {
      await page.getByRole('button', { name: 'Conversaciones', exact: true }).click()
      await expect(list).toBeVisible()
    }
    const first = 'Buscar un Citroën de hasta 10 mil dólares'
    const second = '¿A cuánto está el dólar hoy?'

    await simulate(page, [
      { message: { role: 'assistant', content: '', tool_calls: [search('a')] } },
      says('Hay **tres** Citroën C3 en ese precio.'),
      says('El dólar está a 40 pesos.'),
    ])
    await page.goto('/asistente-ia', { waitUntil: 'domcontentloaded' })
    await box.fill(first)
    await box.press('Enter')
    await expect(page.locator('.answer')).toContainText('tres Citroën')

    // A reload brings it back whole, and the next question continues it.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('.bubble')).toHaveText(first)
    await expect(page.locator('.answer')).toContainText('tres Citroën')
    await expect(page.getByTestId('assistant-read-at')).toContainText('Datos leídos el')
    await expect(page.getByTestId('assistant-chat-title')).toHaveText(first)
    await shot('retomada')
    await noScroll()

    // A second one, without losing the first.
    await page.getByRole('button', { name: 'Nueva conversación' }).click()
    await expect(page.locator('.bubble')).toHaveCount(0)
    await box.fill(second)
    await box.press('Enter')
    await expect(page.locator('.bubble')).toHaveText(second)
    await expect(page.locator('.answer')).toBeVisible()
    await openList()
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toHaveAttribute('aria-current', 'true')
    await expect(page.getByTestId('assistant-chats-home')).toContainText('en este navegador')
    await shot('lista')
    await noScroll()

    // Rename from the keyboard.
    await list.getByRole('button', { name: `Cambiar el nombre de ${first}` }).click()
    const name = list.getByLabel('Nombre de la conversación')
    await expect(name).toBeFocused()
    await name.fill('El auto')
    await name.press('Enter')
    await expect(rows.nth(1)).toContainText('El auto')

    // Switch: the other conversation, and Back would only close a popup that is already gone.
    await rows.nth(1).click()
    await expect(list).toBeHidden()
    await expect(page.locator('.bubble')).toHaveText(first)
    await expect(page.getByTestId('assistant-chat-title')).toHaveText('El auto')
    await expect(page).toHaveURL(/\/asistente-ia$/)

    // Another tab sees both; what it deletes leaves this one too, and undoing brings it back.
    const other = await context.newPage()
    await simulate(other, [])
    await other.goto('/asistente-ia', { waitUntil: 'domcontentloaded' })
    await other.getByRole('button', { name: 'Conversaciones', exact: true }).click()
    await other.getByRole('button', { name: 'Borrar la conversación El auto' }).click()
    await expect(other.getByTestId('assistant-chat-row')).toHaveCount(1)
    await expect(page.locator('.bubble')).toHaveCount(0)
    await other.getByTestId('assistant-chats-undo').click()
    await expect(other.getByTestId('assistant-chat-row')).toHaveCount(2)
    await other.close()

    // Deleting the one on screen leaves a new one; deleting all asks first.
    await openList()
    await expect(rows).toHaveCount(2)
    await page.getByTestId('assistant-chats-clear').click()
    const confirm = page.getByRole('alertdialog')
    await expect(confirm).toContainText('¿Borrar todas las conversaciones?')
    await shot('borrar-todas')
    await confirm.getByRole('button', { name: 'Borrar todas' }).click()
    await expect(rows).toHaveCount(0)
    await expect(list).toContainText('Todavía no hay ninguna')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(box).toBeVisible()
    await expect(page.locator('.bubble')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Conversaciones', exact: true })).toHaveCount(0)
  })
}

test('una pregunta por enlace no pisa la conversación guardada, y Atrás cierra la lista', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await simulate(page, [says('Una respuesta.')])
  await page.goto('/asistente-ia', { waitUntil: 'domcontentloaded' })
  const box = page.getByLabel('Contale qué buscás')
  await box.fill('Primera pregunta')
  await box.press('Enter')
  await expect(page.locator('.answer')).toBeVisible()
  await page.goto('/asistente-ia?q=Segunda%20pregunta', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.bubble')).toHaveText('Segunda pregunta')
  await expect(page.locator('.answer')).toBeVisible()
  await page.getByRole('button', { name: 'Conversaciones', exact: true }).click()
  await expect(page.getByTestId('assistant-chat-row')).toHaveCount(2)
  await page.goBack()
  await expect(page.getByTestId('assistant-chats')).toBeHidden()
  await expect(page.locator('.bubble')).toHaveText('Segunda pregunta')
})
