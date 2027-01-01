// GA4 reads history changes as they happen. Take the question before a client navigation
// writes the address, even if the visitor never starts the chat. Keep the directory and hash.
export default defineNuxtRouteMiddleware(to => {
  if (import.meta.server) return
  const incoming = useState<unknown>('assistant:incoming')
  if (!('q' in to.query)) {
    // Only our own redirect may carry a question across a navigation. A previous
    // redirect could have been cancelled before the page consumed the question.
    const from = to.redirectedFrom
    if (from?.path !== to.path || !('q' in from.query)) incoming.value = undefined
    return
  }
  const { q, ...query } = to.query
  incoming.value = q
  return { path: to.path, query, hash: to.hash }
})
