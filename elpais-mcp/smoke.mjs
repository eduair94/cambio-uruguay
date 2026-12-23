#!/usr/bin/env node
// Calls one tool as a client does: node smoke.mjs elpais_search '{"query":"dolar"}'
import { spawn } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [name, json = '{}'] = process.argv.slice(2)
const server = spawn(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'index.mjs')], { stdio: ['pipe', 'pipe', 'inherit'] })
const send = message => server.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n')
let buffer = ''
server.stdout.setEncoding('utf8').on('data', chunk => {
  buffer += chunk
  const lines = buffer.split('\n')
  buffer = lines.pop()
  for (const text of lines) {
    const { id, result, error } = JSON.parse(text)
    if (id === 1) console.log(result.serverInfo)
    if (id === 2) console.log(result.tools.map(tool => tool.name).join(', '))
    if (id === 3) { console.log(error ?? result.content[0].text); server.stdin.end() }
  }
})
send({ id: 1, method: 'initialize', params: {} })
send({ id: 2, method: 'tools/list' })
if (name) send({ id: 3, method: 'tools/call', params: { name, arguments: JSON.parse(json) } })
else server.stdin.end()
