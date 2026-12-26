/**
 * A page whose main read failed on the server answers 503 and is not cached, so a crawler comes back
 * instead of indexing an empty list. The page still draws, and says it could not read. With
 * `keepStatus` it answers 200, still uncached: for a page that is worth reading without its list.
 */
export function usePageUnavailable(failed: boolean, { keepStatus = false } = {}) {
  if (!import.meta.server || !failed) return
  const event = useRequestEvent()
  if (!event) return
  if (!keepStatus) setResponseStatus(event, 503)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
}
