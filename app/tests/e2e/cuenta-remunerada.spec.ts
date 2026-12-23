import { expect, test } from '@playwright/test'

test('muestra las condiciones actuales y aplica el tope BIND con IVA', async ({ page }) => {
  await page.goto('/cuenta-remunerada-uruguay', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText(/Tope de 1,15\s%\sanual \+ IVA/)).toBeVisible()
  await expect(
    page.getByText(/Sin carga mínima para activar; partidas de inversión desde/)
  ).toContainText('$ 100')

  const calculator = page.locator('#calculadora')
  const fee = calculator.getByRole('spinbutton', { name: 'Comisión anual (con IVA)' })
  await expect(async () => {
    await calculator.getByRole('button', { name: /Tope BIND/ }).click()
    await expect(fee).toHaveValue('1.403', { timeout: 1000 })
  }).toPass({ timeout: 20_000 })
})
