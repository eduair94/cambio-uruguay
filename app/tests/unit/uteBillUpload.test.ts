import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { clarityRouteAllowed } from '../../utils/clarityPolicy'
import {
  addUteBillPage,
  UTE_BILL_PAGES_MAX,
  UTE_BILL_STATUS_MESSAGE,
  uteBillFailure,
  type UteBillPage,
} from '../../utils/uteBillUpload'

const APP = join(__dirname, '..', '..')
const image = (dataUrl: string): UteBillPage => ({ kind: 'image', dataUrl })
const pdf: UteBillPage = { kind: 'pdf', dataUrl: 'pdf' }

describe('los archivos elegidos', () => {
  it('suma fotos hasta el tope', () => {
    const pages = ['a', 'b', 'c', 'd'].reduce(
      (all, name) => addUteBillPage(all, image(name)),
      [] as UteBillPage[]
    )
    expect(pages.map(page => page.dataUrl)).toEqual(['a', 'b', 'c'])
    expect(pages).toHaveLength(UTE_BILL_PAGES_MAX)
  })

  it('un PDF reemplaza las fotos, y una foto, el PDF', () => {
    expect(addUteBillPage([image('a')], pdf)).toEqual([pdf])
    expect(addUteBillPage([pdf], image('a'))).toEqual([image('a')])
  })
})

describe('lo que se dice cuando falla', () => {
  const failures = [
    uteBillFailure({ statusCode: 429 }),
    uteBillFailure({ statusCode: 403, statusMessage: 'bot-check:unsolved' }),
    uteBillFailure({ statusCode: 413 }),
    uteBillFailure({ statusCode: 400, data: { statusMessage: 'bill:type' } }),
    uteBillFailure({ response: { status: 503 } }),
    uteBillFailure(new TypeError('Failed to fetch')),
    uteBillFailure(undefined),
    ...Object.values(UTE_BILL_STATUS_MESSAGE),
  ]

  it('siempre ofrece escribir los datos', () => {
    for (const message of failures) expect(message).toMatch(/Completá los datos a mano/)
  })

  it('distingue el límite, el robot, el peso y el archivo', () => {
    expect(new Set(failures.slice(0, 5)).size).toBe(5)
  })
})

describe('las páginas que usan el componente', () => {
  const vueFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory()
        ? vueFiles(join(dir, entry.name))
        : entry.name.endsWith('.vue')
          ? [join(dir, entry.name)]
          : []
    )

  it('no se graban con Clarity', () => {
    const pages = vueFiles(join(APP, 'pages')).filter(path =>
      /UteBillUpload|ute-bill-upload/.test(readFileSync(path, 'utf8'))
    )
    for (const path of pages) {
      const route = `/${relative(join(APP, 'pages'), path).split(sep).join('/')}`
        .replace(/\.vue$/, '')
        .replace(/\/index$/, '')
      expect(clarityRouteAllowed(route), route).toBe(false)
    }
    expect(clarityRouteAllowed('/herramientas/calculadora-paneles-solares')).toBe(false)
  })
})
