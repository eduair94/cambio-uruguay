// @vitest-environment jsdom
import { createApp, h, nextTick, reactive, type App, type Component } from 'vue'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The site's VSelect, VAutocomplete and VCombobox (pickers/): Vuetify's own, whose list opens as a
// popup on a phone (composables/usePhonePopup.ts). These tests mount the REAL Vuetify components:
// the wrapper leans on their slots and menu props, and a Vuetify upgrade that renames one would
// leave every select of the site with its old anchored menu and nothing red.
//
// `~/components/DialogHeader.vue` is replaced: vitest has no Vue SFC plugin here.
vi.mock('~/components/DialogHeader.vue', () => ({
  default: {
    props: ['title', 'closeLabel', 'compact'],
    emits: ['close'],
    methods: { focus() {} },
    render(this: any) {
      return h('div', { class: 'header' }, [
        h('h2', this.title),
        h('button', { class: 'close', onClick: () => this.$emit('close') }, this.closeLabel),
      ])
    },
  },
}))

let phone = true
let app: App | null = null

function stubBrowser() {
  const g = globalThis as any
  class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  g.ResizeObserver ??= Observer
  g.IntersectionObserver ??= Observer
  window.matchMedia = ((query: string) => ({
    matches: phone && query.includes('599.98px'),
    addEventListener() {},
    removeEventListener() {},
  })) as any
  const view: any = new EventTarget()
  Object.assign(view, { height: 700, width: 360, offsetTop: 0, offsetLeft: 0, scale: 1 })
  g.visualViewport = view
  window.scrollTo = () => {}
}

beforeEach(() => {
  phone = true
  vi.resetModules()
  vi.stubGlobal('useI18n', () => ({ t: (key: string) => key }))
  stubBrowser()
})
afterEach(() => {
  app?.unmount()
  app = null
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

const settle = async () => {
  for (let i = 0; i < 4; i++) {
    await nextTick()
    await new Promise(resolve => setTimeout(resolve, 20))
  }
}

async function mount(name: 'VSelect' | 'VAutocomplete' | 'VCombobox', props: Record<string, any>) {
  const Picker = (
    name === 'VSelect'
      ? (await import('../../pickers/VSelect')).VSelect
      : name === 'VAutocomplete'
        ? (await import('../../pickers/VAutocomplete')).VAutocomplete
        : (await import('../../pickers/VCombobox')).VCombobox
  ) as Component
  const state = reactive<Record<string, any>>({ ...props })
  const host = document.createElement('div')
  document.body.appendChild(host)
  app = createApp({
    render: () =>
      h(components.VApp, null, () =>
        h(Picker, {
          ...state,
          'onUpdate:modelValue': (value: unknown) => (state.modelValue = value),
        })
      ),
  })
  app.use(createVuetify())
  app.mount(host)
  await settle()
  return { state, host }
}

const popup = () => document.querySelector<HTMLElement>('.cu-picker')
// Vuetify takes the closed menu out of the document.
const isOpen = () => Boolean(popup()?.closest('.v-overlay--active'))
const options = () =>
  [...document.querySelectorAll('.v-overlay__content [role="option"]')].map(el =>
    el.textContent!.trim()
  )
const option = (text: string) =>
  [...document.querySelectorAll<HTMLElement>('.v-overlay__content [role="option"]')].find(
    el => el.textContent!.trim() === text
  )!
async function openField() {
  document
    .querySelector('.v-field')!
    .dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  await settle()
}
async function type(text: string) {
  const input = document.querySelector<HTMLInputElement>('.cu-picker__search input')!
  input.focus()
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}

describe('VSelect on a phone', () => {
  it('opens a popup named after the field, over a scrim', async () => {
    await mount('VSelect', { label: 'Departamento', items: ['Artigas', 'Rocha'], modelValue: null })
    expect(popup()).toBeNull()
    await openField()
    expect(popup()!.getAttribute('role')).toBe('dialog')
    expect(popup()!.getAttribute('aria-label')).toBe('Departamento')
    expect(popup()!.querySelector('h2')!.textContent).toBe('Departamento')
    expect(popup()!.closest('.v-overlay')!.querySelector('.v-overlay__scrim')).not.toBeNull()
    expect(popup()!.classList.contains('v-select__content')).toBe(true)
    expect(options()).toEqual(['Artigas', 'Rocha'])
  })

  it('picks one and closes; the cross closes without picking', async () => {
    const { state } = await mount('VSelect', { label: 'x', items: ['a', 'b'], modelValue: 'a' })
    await openField()
    option('b').click()
    await settle()
    expect(state.modelValue).toBe('b')
    expect(isOpen()).toBe(false)
    await openField()
    expect(isOpen()).toBe(true)
    popup()!.querySelector<HTMLElement>('.close')!.click()
    await settle()
    expect(isOpen()).toBe(false)
    expect(state.modelValue).toBe('b')
  })

  it('stays open and offers «Listo» when it takes several', async () => {
    const { state } = await mount('VSelect', {
      label: 'x',
      items: ['a', 'b'],
      modelValue: [],
      multiple: '',
    })
    await openField()
    option('a').click()
    await settle()
    option('b').click()
    await settle()
    expect(state.modelValue).toEqual(['a', 'b'])
    const done = popup()!.querySelector<HTMLElement>('footer .v-btn')!
    expect(done.textContent).toBe('picker.done')
    done.click()
    await settle()
    expect(isOpen()).toBe(false)
  })

  it('follows a label that changes', async () => {
    const { state } = await mount('VSelect', { label: 'Pagás', items: ['a'], modelValue: 'a' })
    state.label = 'Recibís'
    await settle()
    await openField()
    expect(popup()!.getAttribute('aria-label')).toBe('Recibís')
  })

  it('keeps the menu props of the page, in either spelling, but not its height', async () => {
    await mount('VSelect', {
      label: 'x',
      items: ['a'],
      modelValue: null,
      'menu-props': { maxHeight: 460, contentProps: { 'data-clarity-mask': 'true' } },
    })
    await openField()
    expect(popup()!.dataset.clarityMask).toBe('true')
    expect(popup()!.style.maxHeight).toBe('')
  })

  it('closes with Back through CloseWatcher, and lets go of it when it closes another way', async () => {
    const watchers: Array<{ onclose: (() => void) | null; destroyed: boolean }> = []
    class CloseWatcher {
      onclose: (() => void) | null = null
      destroyed = false
      constructor() {
        watchers.push(this)
      }

      destroy() {
        this.destroyed = true
      }
    }
    vi.stubGlobal('CloseWatcher', CloseWatcher)
    await mount('VSelect', { label: 'x', items: ['a'], modelValue: null })
    expect(watchers).toHaveLength(0)
    await openField()
    expect(watchers).toHaveLength(1)
    watchers[0]!.onclose!()
    await settle()
    expect(isOpen()).toBe(false)
    await openField()
    option('a').click()
    await settle()
    expect(watchers[1]!.destroyed).toBe(true)
  })

  // Many pages write the URL with every choice, with the list still open. An entry of the popup's
  // own took that write with it when it closed, and a router.replace closed a list of several
  // options at the first one.
  it('adds nothing to the browser history', async () => {
    const push = vi.spyOn(window.history, 'pushState')
    const go = vi.spyOn(window.history, 'go')
    await mount('VSelect', { label: 'x', items: ['a'], modelValue: null })
    await openField()
    option('a').click()
    await settle()
    expect(push).not.toHaveBeenCalled()
    expect(go).not.toHaveBeenCalled()
  })

  it('stays the popup until it closes when the phone is turned', async () => {
    let turn = () => {}
    window.matchMedia = (() => ({
      matches: true,
      addEventListener: (_: string, listen: (event: { matches: boolean }) => void) => {
        turn = () => listen({ matches: false })
      },
      removeEventListener() {},
    })) as any
    await mount('VSelect', { label: 'x', items: ['a'], modelValue: null })
    await openField()
    turn()
    await settle()
    expect(isOpen()).toBe(true)
    option('a').click()
    await settle()
    expect(isOpen()).toBe(false)
    await openField()
    expect(popup()).toBeNull()
    expect(options()).toEqual(['a'])
  })
})

describe('VAutocomplete on a phone', () => {
  const items = ['Centro', 'Cordón', 'Pocitos']

  it('moves the typing into the popup, and the field behind opens no keyboard', async () => {
    const { host, state } = await mount('VAutocomplete', {
      label: 'Barrio',
      items,
      modelValue: null,
    })
    expect(host.querySelector('input[role="combobox"]')!.getAttribute('inputmode')).toBe('none')
    await openField()
    expect(options()).toEqual(items)
    await type('poc')
    expect(options()).toEqual(['Pocitos'])
    option('Pocitos').click()
    await settle()
    expect(state.modelValue).toBe('Pocitos')
  })

  it('opens on the whole list with an empty search when something is already chosen', async () => {
    await mount('VAutocomplete', { label: 'Barrio', items, modelValue: 'Centro' })
    await openField()
    expect(document.querySelector<HTMLInputElement>('.cu-picker__search input')!.value).toBe('')
    expect(options()).toEqual(items)
  })

  it('opens with an empty list that is asked for while typing, and says what to do', async () => {
    await mount('VAutocomplete', {
      label: 'Dirección',
      items: [],
      modelValue: null,
      'hide-no-data': true,
      'no-filter': '',
    })
    await openField()
    expect(popup()!.textContent).toContain('picker.typeToSearch')
  })
})

describe('VCombobox on a phone', () => {
  it('accepts what was typed even when it is not on the list', async () => {
    const { state } = await mount('VCombobox', {
      label: 'Puesto',
      items: ['Cajero'],
      modelValue: '',
    })
    await openField()
    await type('Panadero')
    expect(popup()!.textContent).toContain('picker.useTyped')
    popup()!.querySelector<HTMLElement>('footer .v-btn')!.click()
    await settle()
    expect(state.modelValue).toBe('Panadero')
  })
})

describe('on a larger screen', () => {
  it('leaves the anchored menu of Vuetify as it was', async () => {
    phone = false
    const { host } = await mount('VAutocomplete', {
      label: 'x',
      items: ['a', 'b'],
      modelValue: null,
    })
    expect(host.querySelector('input[role="combobox"]')!.hasAttribute('inputmode')).toBe(false)
    await openField()
    expect(options()).toEqual(['a', 'b'])
    expect(popup()).toBeNull()
    expect(document.querySelector('.cu-picker__search')).toBeNull()
  })
})
