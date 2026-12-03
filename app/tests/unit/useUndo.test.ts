// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as vue from 'vue'

/** The composable uses Nuxt's auto-imports; here they are Vue's own. */
for (const name of ['ref', 'watch', 'onMounted', 'onBeforeUnmount'] as const)
  vi.stubGlobal(name, vue[name])

const { useUndo } = await import('../../composables/useUndo')

let undo: ReturnType<typeof useUndo>
let app: vue.App
let items: string[]
const commit = vi.fn<() => Promise<unknown>>()

function remove(name: string) {
  const before = [...items]
  items = items.filter(item => item !== name)
  undo.offer({ text: `${name} borrado`, undo: () => (items = before), commit, failed: 'sigue ahí' })
}
const close = async () => {
  undo.open.value = false
  await vue.nextTick()
  await Promise.resolve()
  await vue.nextTick()
}

beforeEach(() => {
  items = ['a', 'b']
  commit.mockReset().mockResolvedValue(undefined)
  app = vue.createApp({
    setup() {
      undo = useUndo()
      return () => null
    },
  })
  app.mount(document.createElement('div'))
})
afterEach(() => app.unmount())

describe('useUndo', () => {
  it('borra en el servidor recién cuando el aviso se cierra', async () => {
    remove('a')
    expect(undo.open.value).toBe(true)
    expect(commit).not.toHaveBeenCalled()
    await close()
    expect(commit).toHaveBeenCalledTimes(1)
    expect(items).toEqual(['b'])
  })

  it('«Deshacer» devuelve el mismo registro y no llama al servidor', async () => {
    remove('a')
    undo.undo()
    await vue.nextTick()
    expect(items).toEqual(['a', 'b'])
    expect(commit).not.toHaveBeenCalled()
  })

  it('si el servidor no lo borró, vuelve a la pantalla y lo dice', async () => {
    commit.mockRejectedValueOnce(new Error('503'))
    remove('a')
    await close()
    expect(items).toEqual(['a', 'b'])
    expect(undo.text.value).toBe('sigue ahí')
    expect(undo.open.value).toBe(true)
    expect(undo.canUndo.value).toBe(false)
  })

  it('irse de la página confirma el borrado pendiente', () => {
    remove('a')
    window.dispatchEvent(new Event('pagehide'))
    expect(commit).toHaveBeenCalledTimes(1)
  })

  it('un segundo borrado confirma el primero', () => {
    remove('a')
    remove('b')
    expect(commit).toHaveBeenCalledTimes(1)
    expect(undo.text.value).toBe('b borrado')
    expect(undo.canUndo.value).toBe(true)
  })
})
