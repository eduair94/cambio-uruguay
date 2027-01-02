// @vitest-environment jsdom
import * as vue from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as advertFacts from '../../utils/advertFacts'
import { compileComponent, evaluateComponent } from './helpers/sfc'

// Los dos menús comparten una sola lista en la dirección (`dice`): elegir en uno no puede borrar lo
// elegido en el otro, y la cuenta de cada opción sale de la búsqueda.
const source = compileComponent('components/directory/AdvertFactsFields.vue', 'advert-fields')

interface Menu {
  modelValue: string[]
  items: Array<{ title: string; value: string }>
  'onUpdate:modelValue': (picked: string[] | null) => void
}
let app: vue.App | null = null
afterEach(() => app?.unmount())

function mount(props: Record<string, unknown>, dice: string[]) {
  const picked = vue.ref(dice)
  const menus = new Map<string, Menu>()
  const Fields = evaluateComponent(source, {}, { '~/utils/advertFacts': advertFacts })
  app = vue.createApp({
    render: () =>
      vue.h(Fields, {
        ...props,
        dice: picked.value,
        'onUpdate:dice': (next: string[]) => (picked.value = next),
      }),
  })
  app.component('DirectoryManySelect', {
    inheritAttrs: false,
    setup:
      (_: unknown, { attrs }: { attrs: Record<string, unknown> }) =>
      () => {
        menus.set(String(attrs['data-testid']), {
          ...(attrs as unknown as Menu),
          modelValue: (attrs.modelValue ?? attrs['model-value']) as string[],
        })
        return null
      },
  })
  for (const name of ['VTextField', 'DirectoryFieldHelp'])
    app.component(name, { render: () => vue.h('i', { 'data-stub': name }) })
  const root = document.createElement('div')
  app.mount(root)
  return { picked, menus, root }
}

describe('DirectoryAdvertFactsFields', () => {
  it('elegir en un menú conserva lo elegido en el otro, y vaciarlo también', async () => {
    const { picked, menus } = mount({ claims: advertFacts.CAR_ADVERT_CLAIMS }, ['unico_dueno'])
    menus.get('advert-pay')!['onUpdate:modelValue'](['financia', 'permuta'])
    await vue.nextTick()
    expect(picked.value).toEqual(['unico_dueno', 'financia', 'permuta'])
    menus.get('advert-says')!['onUpdate:modelValue'](null)
    await vue.nextTick()
    expect(picked.value).toEqual(['financia', 'permuta'])
  })

  it('ofrece lo que algún aviso dice, con su cuenta, y no saca lo que está puesto', () => {
    const { menus } = mount(
      {
        claims: advertFacts.CAR_ADVERT_CLAIMS,
        counts: [{ slug: 'financia', count: 1200 }],
      },
      ['permuta']
    )
    expect(menus.get('advert-pay')!.items.map(({ title }) => title)).toEqual([
      'Ofrece financiación (1.200)',
      'Acepta permuta',
    ])
  })

  it('un alquiler no tiene campo de entrega ni menú de pago', () => {
    const { menus, root } = mount(
      { claims: { pay: [], says: advertFacts.RENTAL_ADVERT_CLAIMS } },
      []
    )
    expect([...menus.keys()]).toEqual(['advert-says'])
    expect(root.querySelector('[data-stub="VTextField"]')).toBeNull()
  })
})
