import { isLoginPage, parseArticle, parseRss, parseSearchItems, validateArticleUrl } from './content.mjs'

const CDP = process.env.ELPAIS_CDP_URL || 'http://127.0.0.1:19222'
const LATEST = 'https://www.elpais.com.uy/rss/latest'
const TIMEOUT = 30_000

export async function openTab() {
  const version = await fetch(`${CDP}/json/version`, { signal: AbortSignal.timeout(5000) }).then(response => response.json())
  const ws = new WebSocket(version.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('CDP no responde')), 5000)
    ws.onopen = () => { clearTimeout(timer); resolve() }
    ws.onerror = () => { clearTimeout(timer); reject(new Error(`CDP no responde en ${CDP}`)) }
  })
  let id = 0
  const pending = new Map()
  const listeners = new Set()
  const rejectPending = () => {
    for (const request of pending.values()) {
      clearTimeout(request.timer)
      request.reject(new Error('CDP cerrado'))
    }
    pending.clear()
    for (const waiter of listeners) {
      clearTimeout(waiter.timer)
      waiter.reject(new Error('CDP cerrado'))
    }
    listeners.clear()
  }
  ws.onclose = rejectPending
  ws.onerror = rejectPending
  ws.onmessage = event => {
    const message = JSON.parse(event.data)
    if (message.id && pending.has(message.id)) {
      const request = pending.get(message.id)
      pending.delete(message.id)
      clearTimeout(request.timer)
      message.error ? request.reject(new Error(message.error.message)) : request.resolve(message.result)
    } else if (message.method) {
      for (const waiter of [...listeners]) waiter.listener(message)
    }
  }
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const requestId = ++id
    const timer = setTimeout(() => {
      pending.delete(requestId)
      reject(new Error(`CDP agotó el tiempo en ${method}`))
    }, TIMEOUT)
    pending.set(requestId, { resolve, reject, timer })
    ws.send(JSON.stringify({ id: requestId, method, params, sessionId }))
  })
  let targetId
  try {
    const created = await send('Target.createTarget', { url: 'about:blank', background: true })
    targetId = created.targetId
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const session = (method, params) => send(method, params, sessionId)
    const once = (method, ms) => new Promise((resolve, reject) => {
      const waiter = { timer: null, reject, listener: null }
      const done = () => {
        clearTimeout(waiter.timer)
        listeners.delete(waiter)
      }
      waiter.timer = setTimeout(() => { done(); reject(new Error(`tiempo agotado esperando ${method}`)) }, ms)
      waiter.listener = message => {
        if (message.sessionId === sessionId && message.method === method) { done(); resolve(message.params) }
      }
      listeners.add(waiter)
    })
    await session('Page.enable')
    await session('Runtime.enable')
    await session('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {})
    const evaluate = async expression => {
      const result = await session('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, timeout: TIMEOUT })
      if (result.exceptionDetails) throw new Error('la página devolvió un error de lectura')
      return result.result.value
    }
    const navigate = async url => {
      const loaded = once('Page.loadEventFired', TIMEOUT)
      const [result] = await Promise.all([session('Page.navigate', { url }), loaded])
      if (result.errorText) throw new Error(`El País no cargó: ${result.errorText}`)
    }
    const close = async () => {
      try { await send('Target.closeTarget', { targetId }) } catch { /* Chrome may already have closed it */ }
      try { ws.close() } catch { /* already closed */ }
    }
    return { evaluate, navigate, close }
  } catch (error) {
    if (targetId) {
      try { await send('Target.closeTarget', { targetId }) } catch { /* best-effort cleanup after partial setup */ }
    }
    try { ws.close() } catch { /* already closed */ }
    throw error
  }
}

async function withTab(url, task) {
  const tab = await openTab()
  try {
    await tab.navigate(url)
    return await task(tab)
  } finally {
    await tab.close()
  }
}

export async function searchElPais(query) {
  const search = String(query ?? '').trim()
  if (!search) throw new Error('falta query')
  const url = `https://www.elpais.com.uy/search?q=${encodeURIComponent(search)}`
  return withTab(url, async tab => {
    const items = await tab.evaluate(`(() => [...document.querySelectorAll('a[href]')].map(a => ({ title: (a.innerText || a.textContent || '').trim(), url: a.href })))()`)
    return parseSearchItems(items)
  })
}

export async function readElPaisArticle(rawUrl) {
  const url = validateArticleUrl(rawUrl)
  return withTab(url, async tab => {
    const page = await tab.evaluate('({ html: document.documentElement.outerHTML, href: location.href })')
    if (isLoginPage(page.html, page.href)) throw new Error('El País pide iniciar sesión; avisar al dueño y no reintentar')
    return parseArticle(page.html, page.href)
  })
}

export async function fetchLatest() {
  const response = await fetch(LATEST, {
    headers: { accept: 'application/rss+xml, text/xml;q=0.9, */*;q=0.1' },
    signal: AbortSignal.timeout(20_000),
  })
  if (!response.ok) throw new Error(`RSS de El País contestó ${response.status}`)
  return parseRss(await response.text())
}
