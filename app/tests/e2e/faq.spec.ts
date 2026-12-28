import { expect, test } from '@playwright/test'

test.describe('FAQ hub page', () => {
  test('renders questions and FAQPage JSON-LD', async ({ page }) => {
    await page.goto('/preguntas-frecuentes')

    // The questions are the accordion of FaqPanels, closed, and every answer is already in the
    // document: a crawler reads it without a click, a person opens it with a tap.
    const block = page.getByTestId('faq-block')
    await expect(block).toBeVisible()

    const questions = block.locator('.v-expansion-panel')
    expect(await questions.count()).toBeGreaterThan(0)

    const first = questions.first()
    const answer = first.locator('.v-expansion-panel-text')
    await expect(answer).toBeHidden()
    expect(((await answer.textContent()) ?? '').trim().length).toBeGreaterThan(20)
    await expect(async () => {
      await first.locator('.v-expansion-panel-title').click()
      await expect(answer).toBeVisible({ timeout: 2_000 })
    }).toPass()

    // ...and the hub still covers the topic it exists for.
    await expect(
      block.locator('.v-expansion-panel-title').filter({ hasText: /dólar/i }).first()
    ).toBeVisible()

    // FAQPage structured data is in the document.
    const ldJson = await page.locator('script[type="application/ld+json"]').allTextContents()
    const hasFaqPage = ldJson.some(t => t.includes('"FAQPage"') && t.includes('acceptedAnswer'))
    expect(hasFaqPage).toBe(true)
  })
})

test.describe('FAQ embeds', () => {
  test('home shows the data-grounded FAQ block (USD + evergreen) with schema', async ({ page }) => {
    await page.goto('/')
    const block = page.getByTestId('faq-block')
    await expect(block).toBeVisible()
    // Home subset = USD live answers + evergreen items.
    await expect(block.locator('[data-faq-id="rate-USD"]')).toBeVisible()
    await expect(block.locator('[data-faq-id="types"]')).toBeVisible()
    // The other currencies' live items are NOT on the home subset.
    await expect(block.locator('[data-faq-id="rate-EUR"]')).toHaveCount(0)
    // Exactly one FAQPage block on the home URL (no duplicate from the old static schema).
    const ldJson = await page.locator('script[type="application/ld+json"]').allTextContents()
    const faqPageCount = ldJson.filter(t => t.includes('"FAQPage"')).length
    expect(faqPageCount).toBe(1)
  })
})
