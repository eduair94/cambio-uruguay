/**
 * Guardar un archivo desde el navegador, sin pasar por nuestro servidor.
 *
 * Antes cada componente repetía las mismas seis líneas (un enlace con `download`, un clic y la URL
 * liberada después); ahora las comparten el póster de un aviso, el CSV del mercado de alquileres y
 * las fotos de la vista rápida.
 */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  // El navegador ya tomó el archivo; la URL se libera después para no cortar la descarga.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
}

/** La extensión del tipo que mandó el servidor, o la de la URL, o jpg. */
export function imageExtension(type: string, url: string): string {
  const fromType = IMAGE_EXTENSIONS[type.split(';')[0]!.trim().toLowerCase()]
  if (fromType) return fromType
  const fromUrl = /\.(jpe?g|png|webp|avif|gif)(?:$|[?#])/i.exec(url)?.[1]?.toLowerCase()
  return fromUrl === 'jpeg' ? 'jpg' : (fromUrl ?? 'jpg')
}

/**
 * Descarga una foto de un aviso con un nombre útil ("toyota-corolla-cross-2021-3.webp").
 *
 * Las fotos viven en el servidor de cada fuente: Mercado Libre permite leerlas desde otra página
 * (CORS) y se guardan directo; las que no lo permiten (Facebook) se abren en una pestaña nueva, desde
 * donde el navegador las guarda igual. Nunca se pasan por nuestro servidor.
 */
export async function downloadImage(url: string, basename: string): Promise<'saved' | 'opened'> {
  try {
    const response = await fetch(url, { mode: 'cors', referrerPolicy: 'no-referrer' })
    if (!response.ok) throw new Error(String(response.status))
    const blob = await response.blob()
    saveBlob(blob, `${basename}.${imageExtension(blob.type, url)}`)
    return 'saved'
  } catch {
    window.open(url, '_blank', 'noopener')
    return 'opened'
  }
}
