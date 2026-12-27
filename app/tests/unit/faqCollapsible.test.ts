import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { faqEntries } from '../../utils/faqEntries'

// LAS PREGUNTAS SON SIEMPRE EL ACORDEÓN DE `FaqPanels` (regla del dueño, 2026-12-27).
//
// Ese día 119 páginas pasaban `expanded` a FaqSection y dibujaban sus preguntas como texto corrido,
// y otras 30 armaban la lista a mano, cada una con sus paneles, sus <dl> o sus <div>. Ahora se le
// pasa el JSON a un solo componente. Si este test falla: `<FaqPanels :items="…" />` (o `<FaqSection>`,
// que suma título, anuncio y JSON-LD). Ver docs/app/REDACCION.md.
const APP = join(__dirname, '..', '..')

/** Preguntas que no pueden usar el componente, con el motivo. No se agrega una por comodidad. */
const KEEP: Record<string, string> = {
  'pages/preguntas-economia-personal.vue':
    'buscador de preguntas: panel con fuentes y ancla propias',
  'pages/preguntas-frecuentes-aduana-uruguay.vue':
    'buscador de preguntas: panel con fuentes y ancla propias',
  'components/jobSearch/JobSearchPlan.vue': 'un formulario: las preguntas las contesta el lector',
  'pages/alquileres/[key].vue': 'casillas para marcar qué preguntarle al anunciante',
  'pages/opinion-detallada.vue': 'una encuesta: las preguntas las contesta el lector',
}

/** `v-for` sobre una lista que se llama como una lista de preguntas. */
const QUESTION_LOOP =
  /v-for="[^"]*\b(?:in|of)\s+(?:[\w$]+\??\.)*(?:\w*_)?(?:faqs?|faqItems|faqEntries|preguntas|questions|\w*Faqs?|\w*Questions)\b[^"]*"/i
/** La pregunta de un ítem escrita como texto: el `<dt>` de una lista de definiciones. */
const QUESTION_DT = /<dt[^>]*>\s*\{\{\s*\w+\.(?:q|question|pregunta)\s*\}\}/

function vueFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return vueFiles(full)
    return entry.name.endsWith('.vue') ? [full] : []
  })
}

const templateOf = (source: string) =>
  source
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[\s\S]*?<\/script>/g, '')
    .replace(/<style\b[\s\S]*?<\/style>/g, '')

const TEMPLATES = ['components', 'pages', 'layouts']
  .flatMap(dir => vueFiles(join(APP, dir)))
  .map(file => ({
    file: relative(APP, file).split('\\').join('/'),
    template: templateOf(readFileSync(file, 'utf8')),
  }))
  .filter(({ file }) => !file.startsWith('components/Faq/'))

const drawsByHand = (template: string) => QUESTION_LOOP.test(template) || QUESTION_DT.test(template)

describe('las preguntas frecuentes van en el acordeón', () => {
  it('ninguna página ni componente dibuja su propia lista', () => {
    const found = TEMPLATES.filter(({ template }) => drawsByHand(template)).map(({ file }) => file)
    // Exacto en los dos sentidos: una excepción que dejó de hacer falta también se saca de KEEP.
    expect(found.sort()).toEqual(Object.keys(KEEP).sort())
  })

  it('nadie vuelve a pedir el modo de texto corrido', () => {
    const asking = TEMPLATES.filter(({ template }) =>
      /<Faq(?:Section|Block)\b[^>]*\bexpanded\b/.test(template)
    )
    expect(asking.map(({ file }) => file)).toEqual([])
    for (const name of ['FaqSection', 'FaqBlock']) {
      const source = readFileSync(join(APP, 'components/Faq', `${name}.vue`), 'utf8')
      expect(templateOf(source), name).toContain('<FaqPanels')
      expect(source, name).not.toMatch(/expanded\??:|<dl/)
    }
  })

  it('reconoce lo que prohíbe y deja pasar lo que no es una lista de preguntas', () => {
    expect(drawsByHand('<div v-for="(f, i) in faqs" :key="i">')).toBe(true)
    expect(drawsByHand('<VExpansionPanel v-for="faq in guide.faqs" :key="faq.q">')).toBe(true)
    expect(drawsByHand('<li v-for="f in NOPAYSLIP_FAQ" :key="f.q">')).toBe(true)
    expect(drawsByHand('<template v-for="x in rows"><dt>{{ x.q }}</dt></template>')).toBe(true)
    expect(drawsByHand('<div v-for="group in faqGroups" :key="group.id">')).toBe(false)
    expect(drawsByHand('<FaqPanels :items="faqs" />')).toBe(false)
  })
})

/** Un renglón de una respuesta entra en unas cinco líneas de un teléfono. */
const LINE_MAX = 300
/** Las que ya eran más largas el 2026-12-27. Sólo baja: una respuesta nueva se corta en renglones. */
const LONG_ANSWERS = 0

const STRING = String.raw`(?:'(?:[^'\\]|\\.)*'|\`(?:[^\`\\]|\\.)*\`)`
const ANSWER = new RegExp(String.raw`\b(?:a|answer):\s*(${STRING}(?:\s*\+\s*${STRING})*)`, 'g')

/** Cuántas respuestas de un catálogo tienen un renglón más largo que LINE_MAX. */
function longAnswers(source: string): number {
  return [...source.matchAll(ANSWER)].filter(([, literal]) => {
    const text = [...literal!.matchAll(new RegExp(STRING, 'g'))].map(([s]) => s.slice(1, -1))
    return text
      .join('')
      .split(String.raw`\n`)
      .some(line => line.length > LINE_MAX)
  }).length
}

describe('una respuesta se lee de un vistazo', () => {
  it('ninguna respuesta nueva es un párrafo largo', () => {
    const total = readdirSync(join(APP, 'utils'), { recursive: true, encoding: 'utf8' })
      .filter(file => file.endsWith('.ts'))
      .reduce((sum, file) => sum + longAnswers(readFileSync(join(APP, 'utils', file), 'utf8')), 0)
    expect(
      total,
      `una respuesta con un renglón de más de ${LINE_MAX} caracteres: cortala con \\n y «- » (docs/app/REDACCION.md)`
    ).toBeLessThanOrEqual(LONG_ANSWERS)
  })

  it('mide el renglón y no la respuesta entera', () => {
    const line = 'x'.repeat(200)
    expect(longAnswers(`{ q: '¿?', a: '${line}${line}' }`)).toBe(1)
    expect(longAnswers(`{ q: '¿?', a: '${line}' + '${line}' }`)).toBe(1)
    expect(longAnswers(`{ q: '¿?', a: '${line}\\n- ${line}' }`)).toBe(0)
  })
})

describe('faqEntries', () => {
  it('lee las dos formas del JSON y no pierde lo que acompaña a la respuesta', () => {
    const link = { to: '/x', label: 'X' }
    const [older, newer] = faqEntries([
      { q: '¿A?', a: 'Sí.', link },
      { id: 'b', question: '¿B?', answer: 'No.', short: 'No' },
    ])
    expect(older).toMatchObject({ question: '¿A?', answer: 'Sí.', link })
    expect(newer).toMatchObject({ id: 'b', question: '¿B?', answer: 'No.', short: 'No' })
  })

  it('nombra la fuente con lo que haya', () => {
    const url = 'https://www.gub.uy/x'
    const sources = faqEntries([
      { q: '1', a: 'a', sourceUrl: url },
      { q: '2', a: 'a', source: { label: 'Ley 19.889', url } },
      { q: '3', a: 'a', source: { label: 'Ley 19.889', publisher: 'IMPO', url } },
      { q: '4', a: 'a' },
    ]).map(entry => entry.source?.label)
    expect(sources).toEqual(['Fuente oficial', 'Ley 19.889', 'Ley 19.889 — IMPO', undefined])
  })
})
