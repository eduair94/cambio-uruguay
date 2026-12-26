/**
 * A page whose main read failed on the server answers 503 and is not cached, so a crawler comes back
 * instead of indexing an empty list. The page still draws, and says it could not read.
 */
export function usePageUnavailable(failed: boolean) {
  if (!import.meta.server || !failed) return
  const event = useRequestEvent()
  if (!event) return
  setResponseStatus(event, 503)
  useResponseHeader('cache-control').value = 'no-store, max-age=0'
}
