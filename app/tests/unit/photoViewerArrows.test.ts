// @vitest-environment jsdom
// components/directory/PhotoViewer.vue with the real VWindow. Sentry CAMBIO-URUGUAY-BACKEND-40
// (27/12/2026): zooming a photo in and out removed the arrows and mounted VWindow's cached ones
// again. On the live site «next» was gone from then on, and moving to another photo inserted
// «previous» next to a node of the button that was no longer there.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import { compileScript, parse } from '@vue/compiler-sfc'
import * as vue from 'vue'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'

const require = createRequire(import.meta.url)
const { createVuetify, components } = require('vuetify/dist/vuetify.js')

const filename = resolve(__dirname, '../../components/directory/PhotoViewer.vue')
const { descriptor } = parse(readFileSync(filename, 'utf8'), { filename })
const script = compileScript(descriptor, { id: 'photo-viewer', inlineTemplate: true }).content
const { outputText } = ts.transpileModule(script, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})

// The dialog only wraps the viewer: drawn in place, it keeps the test on the window.
const dialog = {
  setup:
    (_: unknown, { slots }: any) =>
    () =>
      vue.h('div', slots.default?.()),
}
const context: Record<string, unknown> = {
  ...vue,
  exports: {} as any,
  require: (name: string) => {
    if (name === 'vue')
      return {
        ...vue,
        resolveComponent: (n: string) =>
          n === 'VDialog' ? dialog : (components[n] ?? vue.resolveComponent(n)),
      }
    if (name === 'vuetify') return { useDisplay: () => ({ smAndDown: vue.ref(false) }) }
    throw new Error(`Unexpected import: ${name}`)
  },
  useOverlayHistory: () => {},
  usePhotoDownload: () => ({ saving: vue.ref(false), download: () => {} }),
  useI18n: () => ({ t: (key: string) => key }),
  Array,
  Date,
  Map,
  Math,
}
runInNewContext(outputText, context)
const PhotoViewer = (context.exports as any).default

let app: vue.App | undefined
afterEach(() => {
  app?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mount() {
  const g = globalThis as any
  g.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  window.matchMedia ??= (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as any
  const index = vue.ref(0)
  const host = document.createElement('div')
  document.body.appendChild(host)
  app = vue.createApp({
    render: () =>
      vue.h(PhotoViewer, {
        open: true,
        pictures: ['/a.jpg', '/b.jpg', '/c.jpg'],
        index: index.value,
        title: 'Toyota Corolla',
        downloadName: 'toyota',
        'onUpdate:index': (next: number) => (index.value = next),
      }),
  })
  app.use(createVuetify({ components }))
  app.mount(host)
  return { host, index }
}

const settle = async () => {
  for (let i = 0; i < 4; i++) await vue.nextTick()
}

/** What stands in the arrows' row, in order. */
const arrows = (host: HTMLElement) =>
  [...host.querySelector('.v-window__controls')!.children].map(node =>
    node.classList.contains('v-window__left')
      ? 'previous'
      : node.classList.contains('v-window__right')
        ? 'next'
        : 'none'
  )

async function toggleZoom(host: HTMLElement, at: number) {
  // The viewer ignores a second toggle within 350 ms.
  vi.spyOn(Date, 'now').mockReturnValue(at)
  host
    .querySelector('.photo-viewer__frame')!
    .dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
  await settle()
}

describe('photo viewer: the arrows after a zoom', () => {
  it('keeps «previous» on its side when the photo changes after zooming in and out', async () => {
    const { host, index } = mount()
    await settle()
    expect(arrows(host)).toEqual(['none', 'next'])
    const next = host.querySelector<HTMLElement>('.v-window__right')

    await toggleZoom(host, 10_000)
    expect(host.querySelector('.photo-viewer__frame--zoomed')).not.toBeNull()
    await toggleZoom(host, 20_000)
    expect(host.querySelector('.photo-viewer__frame--zoomed')).toBeNull()

    // The very same button, never taken out of the page: that is what keeps it working.
    expect(host.querySelector('.v-window__right')).toBe(next)
    next!.click()
    await settle()
    expect(index.value).toBe(1)
    expect(arrows(host)).toEqual(['previous', 'next'])
  })

  it('hides the arrows while the photo is zoomed', async () => {
    const { host } = mount()
    await toggleZoom(host, 10_000)
    expect(host.querySelector('.photo-viewer__window--zoomed')).not.toBeNull()
    expect(descriptor.styles.map(style => style.content).join('')).toMatch(
      /\.photo-viewer__window--zoomed :deep\(\.v-window__controls\) \{\s*visibility: hidden/
    )
  })
})
