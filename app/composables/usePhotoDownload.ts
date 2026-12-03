import { downloadImage } from '~/utils/download'

/**
 * El botón «Descargar» de una foto (vista rápida y pantalla completa): una descarga a la vez, con
 * su estado para el indicador del botón. El nombre del archivo lleva el número de la foto.
 */
export function usePhotoDownload() {
  const saving = ref(false)
  async function download(url: string | undefined, basename: string, position: number) {
    if (!url || saving.value) return
    saving.value = true
    try {
      await downloadImage(url, `${basename}-${position}`)
    } finally {
      saving.value = false
    }
  }
  return { saving: readonly(saving), download }
}
