import { expect, test, type Page } from '@playwright/test'

/**
 * The converter is in the server HTML (since 2026-11-20), so the amount field is
 * visible before Vue hydrates: a fill or a click that lands before hydration is
 * lost or overwritten. Click the 1000 preset until the field reads it back —
 * the default amount is 100, so only a hydrated page can pass. Same
 * click-until-hydrated idea as casas-directory.spec.ts; `toPass` bounds the
 * retries, so it fails after 90 s instead of looping forever.
 */
async function waitHydrated(page: Page) {
  const amountInput = page.getByTestId('amount-input').locator('input')
  await expect(async () => {
    await page.getByTestId('preset-1000').click()
    await expect(amountInput).toHaveValue('1000', { timeout: 2_000 })
  }).toPass({ timeout: 90_000 })
}

// e2e for the "Cambio Rápido" converter on the home page. Uses the dev server
// configured via `baseURL` in playwright.config.ts.
test.describe('currency converter', () => {
  // Cold Nuxt dev start compiles the route on first hit and the converter waits
  // on a live API call, so allow generous time for the initial load.
  test.setTimeout(120_000)

  test('converts an amount, applies a preset, and swaps currencies', async ({ page }) => {
    await page.goto('/')

    // The converter is server-rendered with the rates, so the amount input is
    // visible before hydration: wait for it, then for Vue to take over.
    const amountInput = page.getByTestId('amount-input').locator('input')
    await expect(amountInput).toBeVisible({ timeout: 90_000 })
    await waitHydrated(page)

    // Enter an amount.
    await amountInput.fill('250')
    await expect(amountInput).toHaveValue(/250/)

    // The result follows the field: there is no button to press.
    const result = page.getByTestId('conversion-result')
    await expect(result).toBeVisible()
    const resultAmount = page.getByTestId('result-amount')
    await expect(resultAmount).toBeVisible()
    // The headline figure should contain a currency-formatted number.
    await expect(resultAmount).toContainText(/\$/)
    await expect(resultAmount).not.toHaveText(/^\s*\$\s*0,00\s*$/)

    // Click a preset chip and assert the amount field updates. The field is
    // intentionally left unformatted (no thousands separator) - see the
    // regression tests below for why.
    await page.getByTestId('preset-1000').click()
    await expect(amountInput).toHaveValue('1000')

    // «Compro» asks the houses' other price for the same amount: a dollar costs more than it pays.
    const pesos = async () =>
      Number(((await resultAmount.textContent()) ?? '').replace(/[^\d,]/g, '').replace(',', '.'))
    const selling = await pesos()
    await page.getByTestId('operation-buy').click()
    await expect(page).toHaveURL(/dir=r/)
    await expect(amountInput).toHaveValue('1000')
    await expect.poll(pesos).not.toBe(selling)

    // The amount written in pesos is the same operation: the currencies trade places.
    const fromBefore = (await page.getByTestId('from-currency').textContent())?.trim()
    const toBefore = (await page.getByTestId('to-currency').textContent())?.trim()
    expect([fromBefore, toBefore]).toEqual(['USD', 'UYU'])
    await page.getByTestId('swap-btn').click()
    await expect(page.getByTestId('from-currency')).toHaveText('UYU')
    await expect(page.getByTestId('to-currency')).toHaveText('USD')
    await expect(page.getByTestId('operation-buy')).toHaveClass(/v-btn--active/)
    await expect(resultAmount).toHaveText(/1\.000,00 USD|999,99 USD|1\.000,01 USD/)
  })

  // Regression: typing a 5-digit amount keystroke-by-keystroke used to get
  // mangled once the live es-UY thousands separator ("2.500" while typing
  // "25000") was reinterpreted as a decimal point on the next keystroke,
  // silently truncating the value to "2,5". `.fill()` sets the value in one
  // shot and can't reproduce this, so this test types character by character.
  // The field is intentionally left unformatted (no "." inserted, ever), so
  // it should read back exactly what was typed - before and after blur.
  test('typing a multi-digit amount keystroke-by-keystroke does not get mangled', async ({
    page,
  }) => {
    await page.goto('/')

    const amountInput = page.getByTestId('amount-input').locator('input')
    await expect(amountInput).toBeVisible({ timeout: 90_000 })
    await waitHydrated(page)

    await amountInput.click()
    await amountInput.press('Control+A')
    await amountInput.pressSequentially('25000', { delay: 50 })
    await expect(amountInput).toHaveValue('25000')

    await amountInput.blur()
    await expect(amountInput).toHaveValue('25000')
  })

  // Regression: a first fix reformatted the field on blur (adding "." as a
  // thousands separator) and re-synced it via a `watch` on the display ref.
  // That watch fired even for the fix's own programmatic writes, so toggling
  // direction after blurring "25000" (now displayed as "25.000") reparsed
  // that formatted text and silently collapsed it to 25. The field must
  // never gain a grouping "." separator, and toggling direction must not
  // shrink the entered amount by orders of magnitude (a genuine decimal
  // point from the recomputed reverse amount, e.g. "25410.87", is fine and
  // unambiguous - only a *grouping* dot mixed with decimal parsing is not).
  test('changing the operation after blur does not corrupt a multi-digit amount', async ({
    page,
  }) => {
    await page.goto('/')

    const amountInput = page.getByTestId('amount-input').locator('input')
    await expect(amountInput).toBeVisible({ timeout: 90_000 })
    await waitHydrated(page)

    await amountInput.click()
    await amountInput.press('Control+A')
    await amountInput.pressSequentially('25000', { delay: 50 })
    await amountInput.blur()
    await expect(amountInput).toHaveValue('25000')

    await page.getByTestId('operation-buy').click()
    await expect(amountInput).toHaveValue('25000')

    // In pesos it is a much larger figure, never one collapsed by a misread separator.
    await page.getByTestId('swap-btn').click()
    await expect
      .poll(async () => Number((await amountInput.inputValue()).replace(',', '.')))
      .toBeGreaterThan(25000)
  })
})
