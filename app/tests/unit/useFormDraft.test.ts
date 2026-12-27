// @vitest-environment jsdom
// 27/12/2026: recargar la calculadora de sueldo líquido volvía a los $ 80.000 de ejemplo.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, onMounted, ref, watch } from 'vue'
import { useFormDraft } from '~/composables/useFormDraft'

Object.assign(globalThis, { onMounted, watch })

function form() {
  const nominal = ref<number | null>(80000)
  const mode = ref('nominal')
  const spouse = ref(false)
  const wrapper = createApp({
    setup() {
      useFormDraft('prueba', { nominal, mode, spouse })
      return () => h('i')
    },
  })
  wrapper.mount(document.createElement('div'))
  return { nominal, mode, spouse, wrapper }
}

describe('useFormDraft', () => {
  beforeEach(() => sessionStorage.clear())

  it('devuelve lo cargado después de recargar', async () => {
    const first = form()
    first.nominal.value = 45000.5
    first.mode.value = 'liquido'
    first.spouse.value = true
    await nextTick()
    first.wrapper.unmount()

    const second = form()
    expect([second.nominal.value, second.mode.value, second.spouse.value]).toEqual([
      45000.5,
      'liquido',
      true,
    ])
  })
  it('un campo vaciado vuelve vacío, y sin tocar nada no se guarda nada', async () => {
    const first = form()
    await nextTick()
    expect(sessionStorage.length).toBe(0)
    first.nominal.value = null
    await nextTick()
    first.wrapper.unmount()
    expect(form().nominal.value).toBeNull()
  })
  it('ignora lo ilegible y lo que no es del tipo del campo', () => {
    sessionStorage.setItem('cu_draft_prueba', '{roto')
    expect(form().nominal.value).toBe(80000)
    sessionStorage.setItem('cu_draft_prueba', '{"nominal":"x","mode":3,"spouse":null}')
    const { nominal, mode, spouse } = form()
    expect([nominal.value, mode.value, spouse.value]).toEqual([80000, 'nominal', false])
  })
  it('la calculadora de sueldo líquido lo usa', () => {
    const page = readFileSync(
      resolve(__dirname, '../../pages/herramientas/calculadora-sueldo-liquido.vue'),
      'utf8'
    )
    expect(page).toMatch(/useFormDraft\('sueldo-liquido', \{[^}]*nominalInput[^}]*\}\)/)
  })
})
