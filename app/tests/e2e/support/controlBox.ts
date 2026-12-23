import { expect, type Locator } from '@playwright/test'

/**
 * A button that opens something keeps its BOX: inside the column, level with its neighbour, and the
 * same place and width before and after the tap, arrow included.
 *
 * Its text can be aligned while the box is not: a text button paints no background until it is
 * touched. That is how «Filtros aplicados» shipped 16px out of the column, with a width that changed
 * on every tap (2026-12-23).
 */
export async function expectSteadyToggle(toggle: Locator, neighbour: Locator, column: Locator) {
  const box = async (target: Locator) => {
    const { x, width } = (await target.boundingBox())!
    return { left: x, right: x + width }
  }
  const read = async () => ({
    toggle: await box(toggle),
    arrow: await box(toggle.locator('.v-btn__append .v-icon')),
  })
  const near = (actual: number, expected: number, what: string) =>
    expect(Math.abs(actual - expected), what).toBeLessThanOrEqual(1)

  const before = await read()
  const around = await box(column)
  near(before.toggle.left, (await box(neighbour)).left, 'starts where its neighbour starts')
  near(before.toggle.left, around.left, 'starts on the column')
  near(before.toggle.right, around.right, 'ends on the column')
  expect(before.arrow.right, 'the arrow is inside the box').toBeLessThan(before.toggle.right)
  expect(before.arrow.right - before.arrow.left, 'the arrow has a size').toBeGreaterThan(8)

  const expanded = await toggle.getAttribute('aria-expanded')
  await toggle.click()
  await expect(toggle).not.toHaveAttribute('aria-expanded', expanded!)
  const after = await read()
  near(after.toggle.left, before.toggle.left, 'the box does not move on tap')
  near(after.toggle.right, before.toggle.right, 'the box keeps its width on tap')
  near(after.arrow.left, before.arrow.left, 'the arrow does not move on tap')
}
