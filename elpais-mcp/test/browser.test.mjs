import test from 'node:test'
import assert from 'node:assert/strict'
import { openTab } from '../lib/browser.mjs'

const realFetch = globalThis.fetch
const RealWebSocket = globalThis.WebSocket

class FakeWebSocket {
  static last
  static failAttach = false
  constructor(url) {
    this.url = url
    this.sent = []
    this.closed = false
    FakeWebSocket.last = this
    queueMicrotask(() => this.onopen?.())
  }
  send(raw) {
    const message = JSON.parse(raw)
    this.sent.push(message)
    queueMicrotask(() => {
      if (message.method === 'Target.attachToTarget' && FakeWebSocket.failAttach)
        return this.onmessage?.({ data: JSON.stringify({ id: message.id, error: { message: 'attach falló' } }) })
      if (message.method === 'Page.navigate') return // queda pendiente hasta cerrar el socket
      const result = message.method === 'Target.createTarget' ? { targetId: 'tab-1' }
        : message.method === 'Target.attachToTarget' ? { sessionId: 'session-1' } : {}
      this.onmessage?.({ data: JSON.stringify({ id: message.id, result }) })
    })
  }
  close() { this.closed = true }
}

function fakeCdp() {
  globalThis.fetch = async () => ({ json: async () => ({ webSocketDebuggerUrl: 'ws://fake' }) })
  globalThis.WebSocket = FakeWebSocket
}

function restore() {
  globalThis.fetch = realFetch
  globalThis.WebSocket = RealWebSocket
  FakeWebSocket.failAttach = false
}

test('falla al adjuntar: la pestaña creada y el socket quedan cerrados', async () => {
  fakeCdp()
  FakeWebSocket.failAttach = true
  try {
    await assert.rejects(openTab(), /attach falló/)
    const ws = FakeWebSocket.last
    assert.equal(ws.closed, true)
    assert.equal(ws.sent.some(message => message.method === 'Target.closeTarget'), true)
  } finally { restore() }
})

test('socket cerrado a mitad de navegación rechaza sin esperar el timeout', async () => {
  fakeCdp()
  try {
    const tab = await openTab()
    const navigating = tab.navigate('https://www.elpais.com.uy/negocios/noticias/dolar-hoy')
    FakeWebSocket.last.onclose()
    const outcome = await Promise.race([
      navigating.then(() => 'navegó', error => error.message),
      new Promise(resolve => setTimeout(() => resolve('siguió esperando'), 100)),
    ])
    assert.match(outcome, /CDP cerrado/)
    await tab.close()
  } finally { restore() }
})
