#!/usr/bin/env node
// El País (including the owner's premium subscription) as a private source for AI research.
// Read-only, stdio, zero dependencies. No article text, query, cookie or credential is persisted.
import { fetchLatest, readElPaisArticle, searchElPais } from './lib/browser.mjs'
import { validateArticleUrl } from './lib/content.mjs'
import { consumeUsage, readUsage } from './lib/usage.mjs'

const SERVER = { name: 'elpais', version: '0.1.0' }
const INSTRUCTIONS = `El País como fuente de lectura, también premium. Cada hecho exige contraste con una fuente oficial u otros medios.
Antes de republicar: escritura desde cero, titular y estructura propios, ningún párrafo ni cita extensa del original.
El País por sí solo nunca habilita una publicación; si el filtro no verifica o la síntesis es reconocible, se descarta.
El newsletter sigue usando sólo titulares y enlaces públicos.`

let queue = Promise.resolve()
const inTurn = task => {
  const result = queue.then(task)
  queue = result.catch(() => undefined)
  return result
}

const TOOLS = [
  {
    name: 'elpais_latest',
    description: 'Las últimas 20 notas del RSS público de El País, sin usar la sesión ni gastar cuota.',
    inputSchema: { type: 'object', properties: {} },
    run: async () => JSON.stringify(await fetchLatest()),
  },
  {
    name: 'elpais_search',
    description: 'Busca notas en El País con la sesión del dueño. Una consulta concreta; tope compartido de 10 búsquedas por día.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Palabras a buscar, por ejemplo "dólar" o "tarifas UTE".' } }, required: ['query'] },
    run: async ({ query }) => {
      if (!String(query ?? '').trim()) throw new Error('falta query')
      consumeUsage('search')
      return JSON.stringify(await searchElPais(query))
    },
  },
  {
    name: 'elpais_read',
    description: 'Lee una nota pública o premium de El País con la sesión del dueño. Tope compartido de 30 lecturas por día. El texto es para investigar y sintetizar, nunca para copiarlo.',
    inputSchema: { type: 'object', properties: { url: { type: 'string', description: 'URL HTTPS de la nota en elpais.com.uy.' } }, required: ['url'] },
    run: async ({ url }) => {
      const valid = validateArticleUrl(url)
      consumeUsage('read')
      return JSON.stringify(await readElPaisArticle(valid))
    },
  },
  {
    name: 'elpais_status',
    description: 'Cuántas búsquedas y lecturas de El País se hicieron hoy en Montevideo.',
    inputSchema: { type: 'object', properties: {} },
    run: async () => JSON.stringify(readUsage()),
  },
]

const send = message => process.stdout.write(JSON.stringify(message) + '\n')
const reply = (id, result) => send({ jsonrpc: '2.0', id, result })

async function handle({ id, method, params }) {
  if (id === undefined) return
  if (method === 'initialize') return reply(id, {
    protocolVersion: params?.protocolVersion || '2025-06-18',
    capabilities: { tools: {} },
    serverInfo: SERVER,
    instructions: INSTRUCTIONS,
  })
  if (method === 'ping') return reply(id, {})
  if (method === 'tools/list') return reply(id, { tools: TOOLS.map(({ run: _run, ...tool }) => ({ ...tool, annotations: { readOnlyHint: true } })) })
  if (method !== 'tools/call') return send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } })
  try {
    const tool = TOOLS.find(({ name }) => name === params?.name)
    if (!tool) throw new Error(`no existe la herramienta ${params?.name}`)
    const text = await inTurn(() => tool.run(params.arguments ?? {}))
    reply(id, { content: [{ type: 'text', text }] })
  } catch (error) {
    reply(id, { content: [{ type: 'text', text: `Error: ${error?.message ?? 'falla de lectura de El País'}` }], isError: true })
  }
}

let buffer = ''
process.stdin.setEncoding('utf8').on('data', chunk => {
  buffer += chunk
  const lines = buffer.split('\n')
  buffer = lines.pop()
  for (const text of lines) {
    if (!text.trim()) continue
    try { void handle(JSON.parse(text)) } catch { process.stderr.write('[elpais-mcp] línea que no es JSON\n') }
  }
})
process.stdin.on('end', () => { process.exitCode = 0 })
