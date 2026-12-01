import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
// Vive en la suite del APP a propósito (como productosVidaParity.test.ts): la raíz no puede cargar
// app/, y el app sí puede importar la raíz. Los correos del monitor de competencia y de la prueba
// mensual del SMTP salen de classes/email/template.ts, una copia literal de app/utils/emailTemplate.ts:
// un arreglo hecho de un solo lado deja a esos correos con otro marco sin que falle nada.
// `classes/email/template.ts` está en `appContracts` de deploy.yml para que un cambio sólo del
// backend corra este test.
import * as root from '../../../classes/email/template'
import * as app from '../../utils/emailTemplate'

const ROOT = join(__dirname, '../../..')

/** The file without its leading comment block (each copy explains itself in its own header). */
function body(path: string): string {
  const lines = readFileSync(join(ROOT, path), 'utf8').replace(/\r\n/g, '\n').split('\n')
  let i = 0
  while (i < lines.length && (lines[i]!.startsWith('//') || lines[i]!.trim() === '')) i++
  return lines.slice(i).join('\n')
}

describe('la plantilla de correos del backend es la del app', () => {
  it('es el mismo código, línea por línea', () => {
    expect(body('classes/email/template.ts')).toBe(body('app/utils/emailTemplate.ts'))
  })

  it('dibuja lo mismo con las mismas entradas', () => {
    const input: app.EmailInput = {
      lang: 'es',
      preheader: 'Monitor <x>',
      title: 'Monitor de competencia: 2 novedades',
      tagline: 'Una línea',
      intro: ['Hola ', { text: 'acá', href: 'https://cambio-uruguay.com/?a=1&b=2', strong: true }],
      blocks: [
        { type: 'heading', text: 'USD' },
        { type: 'list', items: ['uno', 'dos'], ordered: true },
        { type: 'table', head: ['', 'Venta'], rows: [['USD', '40']], align: ['left', 'right'] },
        { type: 'facts', rows: [['Tipo', 'Error']] },
        {
          type: 'cards',
          items: [{ title: 'T', lines: ['a'], link: { href: 'https://x.test', label: 'Ver' } }],
        },
        { type: 'paragraph', tone: 'callout', content: 'nota' },
        { type: 'divider' },
        { type: 'html', html: '<p>ya</p>', text: 'ya' },
      ],
      cta: { href: 'https://cambio-uruguay.com/cuenta?tab=api', label: 'Configurar el monitor' },
      footer: {
        reason: 'Porque sí.',
        manage: { href: 'https://x.test/m', label: 'Gestionar' },
        unsubscribe: { href: 'https://x.test/u', label: 'Baja' },
      },
    }
    expect(root.renderEmail(input as root.EmailInput)).toEqual(app.renderEmail(input))
    expect(root.EMAIL_COLORS).toEqual(app.EMAIL_COLORS)
  })
})
