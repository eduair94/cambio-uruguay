// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import {
  describeDomRecovery,
  domTranslated,
  installDomMutationTolerance,
  type DomRecoveryOp,
} from '../../utils/domMutationTolerance'

const recovered: Array<{ op: DomRecoveryOp; dom_parent: string; dom_target: string }> = []

beforeAll(() => {
  expect(
    installDomMutationTolerance(Node.prototype, (op, detail) =>
      recovered.push({ op, ...describeDomRecovery(detail) })
    )
  ).toBe(true)
})
beforeEach(() => {
  recovered.length = 0
})

describe('tolerant DOM operations', () => {
  it('installs once and leaves normal operations alone', () => {
    expect(installDomMutationTolerance(Node.prototype)).toBe(false)
    const parent = document.createElement('div')
    const a = parent.appendChild(document.createElement('a'))
    const b = document.createElement('b')
    parent.insertBefore(b, a)
    expect([...parent.childNodes]).toEqual([b, a])
    parent.removeChild(b)
    expect([...parent.childNodes]).toEqual([a])
    expect(recovered).toEqual([])
  })

  it('a Vue section survives an extension that wrapped its anchor (issues 3A, 3B)', async () => {
    const root = document.createElement('div')
    const open = ref(false)
    const app = createApp({
      render: () =>
        h('section', { class: 'cu-card' }, [
          open.value ? h('p', { key: 'p' }, 'detalle') : null,
          h('b', { key: 'b' }, 'precio'),
        ]),
    })
    app.mount(root)
    const section = root.querySelector('section')!
    const wrapper = document.createElement('span')
    wrapper.className = 'ext-wrap user@example.com'
    const price = section.querySelector('b')!
    section.replaceChild(wrapper, section.firstChild!)
    wrapper.appendChild(price)
    open.value = true
    await nextTick()
    expect(section.textContent).toContain('detalle')
    expect(recovered.length).toBeGreaterThan(0)
    expect(JSON.stringify(recovered)).not.toContain('user@example.com')
  })

  it('appends when the anchor moved, and removes a moved node from where it is', () => {
    const parent = document.createElement('div')
    parent.className = 'cu-card'
    const anchor = parent.appendChild(document.createTextNode('Hola'))
    parent.appendChild(document.createElement('font')).appendChild(anchor)
    const node = document.createElement('span')
    parent.insertBefore(node, anchor)
    expect(node.parentNode).toBe(parent)
    expect(recovered.at(-1)).toEqual({
      op: 'insertBefore',
      dom_parent: 'div.cu-card',
      dom_target: '#text in font',
    })
    parent.removeChild(anchor)
    expect(anchor.parentNode).toBeNull()
    expect(parent.removeChild(anchor)).toBe(anchor)
    expect(recovered.at(-1)?.dom_target).toBe('#text detached')
  })
})

describe('domTranslated', () => {
  it('knows the marks translators leave', () => {
    expect(domTranslated(document)).toBe(false)
    document.documentElement.classList.add('translated-ltr')
    expect(domTranslated(document)).toBe(true)
    document.documentElement.classList.remove('translated-ltr')
    document.body.innerHTML = '<font style="vertical-align: inherit;">x</font>'
    expect(domTranslated(document)).toBe(true)
    document.body.innerHTML = ''
  })
})
