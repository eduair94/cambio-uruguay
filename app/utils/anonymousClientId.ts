/** Cuando el almacenamiento está bloqueado: un id por página vista, para que dos envíos coincidan. */
const pageIds = new Map<string, string>()

const randomId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('')

/** Un id al azar por navegador y por uso (`key`), para juntar respuestas. Nunca es personal. */
export function anonymousClientId(key: string): string | null {
  try {
    let id = localStorage.getItem(key)
    if (!id || !/^[a-z\d]{12,40}$/i.test(id)) {
      id = randomId()
      localStorage.setItem(key, id)
    }
    return id
  } catch {
    try {
      const id = pageIds.get(key) ?? randomId()
      pageIds.set(key, id)
      return id
    } catch {
      return null
    }
  }
}
