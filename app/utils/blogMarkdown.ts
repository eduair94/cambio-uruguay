// El cuerpo de un artículo del blog, de Markdown a HTML saneado. Lo usan la página del artículo
// (`pages/blog/[slug].vue`) y el feed `/feeds/blog.xml`, para que lo que ve un lector de RSS sea
// exactamente lo que ve el sitio, con la misma lista de etiquetas permitidas.
import { Marked } from 'marked'
import DOMPurify from 'isomorphic-dompurify'

/** Instancia propia: no toca las opciones globales de `marked` que pueda usar otra página. */
const marked = new Marked({ breaks: true, gfm: true })

export const BLOG_ALLOWED_TAGS: readonly string[] = Object.freeze([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'p',
  'br',
  'hr',
  'strong',
  'em',
  'b',
  'i',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'code',
  'pre',
])

export const BLOG_ALLOWED_ATTR: readonly string[] = Object.freeze(['href', 'target', 'rel'])

/** Markdown del artículo → HTML con sólo las etiquetas y atributos de arriba. */
export function renderBlogMarkdown(markdown: string): string {
  const html = marked.parse(markdown ?? '', { async: false }) as string
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: [...BLOG_ALLOWED_TAGS],
    ALLOWED_ATTR: [...BLOG_ALLOWED_ATTR],
  })
}
