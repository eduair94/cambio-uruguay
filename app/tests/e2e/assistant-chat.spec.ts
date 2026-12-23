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
      ai: {
        chat: async (messages: unknown) => {
          ;(window as unknown as { asked: unknown }).asked = messages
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

/** A phone's photo: bigger than what the models read, and saying where it was taken. */
async function photo(page: Page): Promise<Buffer> {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 3000
    canvas.height = 2000
    const pen = canvas.getContext('2d')!
    const sky = pen.createLinearGradient(0, 0, 3000, 2000)
    sky.addColorStop(0, '#2b6cb0')
    sky.addColorStop(1, '#f6e05e')
    pen.fillStyle = sky
    pen.fillRect(0, 0, 3000, 2000)
    pen.fillStyle = '#c53030'
    pen.fillRect(900, 900, 1200, 500)
    return canvas.toDataURL('image/jpeg', 0.95).split(',')[1]!
  })
  const jpeg = Buffer.from(base64, 'base64')
  const exif = Buffer.from('Exif\0\0GPS -34.9011 -56.1645', 'latin1')
  const size = Buffer.alloc(2)
  size.writeUInt16BE(exif.length + 2)
  return Buffer.concat([
    jpeg.subarray(0, 2),
    Buffer.from([0xff, 0xe1]),
    size,
    exif,
    jpeg.subarray(2),
  ])
}

for (const { width, theme } of [
  { width: 360, theme: 'light' },
  { width: 1280, theme: 'dark' },
] as const) {
  test(`una imagen se achica, llega al modelo y sigue ahí al volver (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.addInitScript(mode => localStorage.setItem('cu_theme', mode), theme)
    const shot = (name: string) =>
      page.screenshot({ path: test.info().outputPath(`${name}-${width}.png`) })
    const noScroll = async () =>
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
      ).toBe(true)
    const question = '¿Cuánto vale un auto como este?'
    await simulate(page, [says('Se parece a un Citroën C3.'), says('Sí, el rojo.')])
    await page.goto('/asistente-ia', { waitUntil: 'domcontentloaded' })
    const box = page.getByLabel('Contale qué buscás')
    await expect(box).toBeVisible()
    const input = page.getByTestId('assistant-image-input')

    // A drawing that can carry code is refused, and says what works.
    await input.setInputFiles({
      name: 'dibujo.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
    })
    await expect(page.getByTestId('assistant-image-error')).toContainText('JPG, PNG, WebP o GIF')

    const buffer = await photo(page)
    const file = { name: 'foto.jpg', mimeType: 'image/jpeg', buffer }
    await input.setInputFiles([file, file])
    await expect(page.getByTestId('assistant-image-error')).toHaveCount(0)
    await expect(page.getByAltText('Imagen 2 para enviar')).toBeVisible()
    await page.getByAltText('Imagen 2 para enviar').scrollIntoViewIfNeeded()
    await shot('adjuntas')
    await page.getByRole('button', { name: 'Quitar la imagen 2' }).click()
    await expect(page.getByAltText('Imagen 2 para enviar')).toHaveCount(0)

    await box.fill(question)
    await box.press('Enter')
    await expect(page.locator('.answer')).toContainText('Citroën C3')
    // It starts below the bars, not behind them.
    await expect
      .poll(async () => {
        const bar = await page.locator('.chat-bar').boundingBox()
        const answer = await page.locator('.answer').boundingBox()
        return answer!.y - (bar!.y + bar!.height)
      })
      .toBeGreaterThanOrEqual(0)
    await expect(page.getByAltText('Imagen 1 para enviar')).toHaveCount(0)
    const url = await page.evaluate(() => {
      const messages = (window as unknown as { asked: { content: unknown }[] }).asked
      const parts = messages.flatMap(({ content }) =>
        Array.isArray(content) ? (content as { image_url?: { url: string } }[]) : []
      )
      return parts.flatMap(part => part.image_url?.url ?? [])
    })
    expect(url).toHaveLength(1)
    expect(url[0]).toMatch(/^data:image\/(?:webp|jpeg);base64,/)
    const sent = Buffer.from(url[0]!.split(',')[1]!, 'base64')
    expect(sent.length).toBeLessThan(600_000)
    expect(sent.includes('GPS')).toBe(false)

    const picture = page.getByTestId('assistant-image')
    const pixels = () => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)
    await expect(picture).toBeVisible()
    await expect.poll(pixels).toBe(1568)

    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('.bubble')).toHaveText(question)
    await expect(picture).toBeVisible()
    await expect.poll(pixels).toBe(1568)
    await picture.evaluate(img => img.scrollIntoView({ block: 'center' }))
    await shot('imagen-retomada')
    await noScroll()

    // Large, and back to the conversation.
    await page.getByRole('button', { name: 'Ver la imagen 1 en grande' }).click()
    const viewer = page.getByRole('dialog').filter({ has: page.locator('img') })
    await expect(viewer).toBeVisible()
    await shot('imagen-grande')
    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    await expect(page.locator('.bubble')).toHaveText(question)
  })
}
