import type { CasaProfile } from '~/utils/casaProfile'

/**
 * Sucursales, sitio, lo relevado y lo que la entidad publica. Llegan por la API para que esos
 * archivos no entren al paquete de la página.
 *
 * Una sola clave por entidad: el bloque «Cómo cambiar» y la página que decide si tiene pestaña de
 * sucursales leen la misma respuesta. Si falla queda en null y cada uno dibuja lo que pueda.
 */
export const useCasaProfile = (origin: string, immediate = true) =>
  useFetch<CasaProfile | null>(() => `/api/casa-profile/${origin}`, {
    key: `casa-profile-${origin}`,
    immediate,
    default: () => null,
  })
