// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as vue from 'vue'
import * as offer from '../../utils/holidayHomeSiteOffer'
import { compileComponent, evaluateComponent, registerStubs } from './helpers/sfc'

const source = compileComponent('components/holidayHomeSite/HolidayHomeSiteOffer.vue', 'band')
const viewer = vue.ref('ads')
const owner = vue.ref(false)
const mark = vi.fn(() => (owner.value = true))
let app: vue.App | null = null

async function mount(audience: string, path = '/registro') {
  const band = evaluateComponent(
    source,
    {
      useLocalePath: () => (to: string) => to,
      useRoute: () => ({ path }),
      useTrack: () => vi.fn(),
      useAdFreeViewer: () => viewer,
      useHomeOwner: () => ({ isOwner: owner, mark }),
      localStorage,
      sessionStorage,
    },
    {
      '~/utils/holidayHomeSite': { HOLIDAY_HOME_SITE_PAGE: { path: '/web' } },
      '~/utils/holidayHomeSiteOffer': offer,
    }
  )
  app?.unmount()
  const root = document.createElement('div')
  app = vue.createApp(band, { audience })
  registerStubs(app)
  const box = {
    setup:
      (_: unknown, { slots }: vue.SetupContext) =>
      () =>
        vue.h('div', slots.default?.()),
  }
  app.component('SurfaceCard', box)
  app.component('VBtn', {
    setup:
      (_: unknown, { slots }: vue.SetupContext) =>
      () =>
        vue.h('button', slots.default?.()),
  })
  app.mount(root)
  await vue.nextTick()
  await vue.nextTick()
  return {
    shown: () => root.textContent!.includes('¿Alquilás tu casa en temporada?'),
    no: async () => {
      root.querySelectorAll('button')[1]!.click()
      await vue.nextTick()
    },
  }
}

describe('the band on a page', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    viewer.value = 'ads'
    owner.value = false
    mark.mockClear()
  })
  afterEach(() => {
    app?.unmount()
    app = null
  })

  it('waits, on a page guests read too, until the reader acts as an owner', async () => {
    const band = await mount('mixed')
    expect(band.shown()).toBe(false)
    expect(mark).not.toHaveBeenCalled()
    owner.value = true
    await vue.nextTick()
    expect(band.shown()).toBe(true)
  })

  it('never shows to who reads without ads, nor before knowing it', async () => {
    for (const value of ['unknown', 'supporter']) {
      viewer.value = value
      expect((await mount('owners')).shown()).toBe(false)
    }
  })

  it('goes for good with «No me interesa»', async () => {
    const band = await mount('owners')
    expect(band.shown()).toBe(true)
    await band.no()
    expect(band.shown()).toBe(false)
    sessionStorage.clear()
    expect((await mount('owners')).shown()).toBe(false)
  })

  it('shows on one page per visit', async () => {
    expect((await mount('owners', '/una')).shown()).toBe(true)
    expect((await mount('owners', '/otra')).shown()).toBe(false)
    expect((await mount('owners', '/una')).shown()).toBe(true)
  })
})
