// El currículum de /hacer-curriculum-uruguay (utils/cvBuilder.ts), guardado en ESTE navegador para poder
// seguirlo otro día. Nada llega a un servidor: ni el texto, ni el archivo, que se arma acá mismo.
//
// El SSR dibuja el formulario vacío y `ready` se prende después de leer lo guardado; nunca se escribe
// antes de leer. Sin almacenamiento anda igual hasta cerrar la página, y `storageFailed` lo dice.
import {
  CV_STORAGE,
  cvFileName,
  cvParagraphs,
  cvSheet,
  emptyCv,
  isCvEmpty,
  sanitizeCv,
  type CvData,
} from '~/utils/cvBuilder'
import { saveBlob } from '~/utils/download'
import { pdfDocument } from '~/utils/pdfDocument'

export function useCvBuilder() {
  const cv = ref<CvData>(emptyCv())
  const ready = ref(false)
  const storageFailed = ref(false)

  function store() {
    try {
      if (isCvEmpty(cv.value)) localStorage.removeItem(CV_STORAGE)
      else localStorage.setItem(CV_STORAGE, JSON.stringify(cv.value))
      storageFailed.value = false
    } catch {
      storageFailed.value = true
    }
  }

  onMounted(() => {
    try {
      cv.value = sanitizeCv(JSON.parse(localStorage.getItem(CV_STORAGE) || 'null'))
    } catch {
      /* modo privado o dato corrupto: arranca vacío */
    }
    ready.value = true
  })
  watch(cv, () => ready.value && store(), { deep: true })

  function download() {
    const name = cvFileName(cv.value)
    const file = pdfDocument(name.replace(/\.pdf$/, ''), cvParagraphs(cvSheet(cv.value)))
    saveBlob(new Blob([file], { type: 'application/pdf' }), name)
  }

  return { cv, ready, storageFailed, download }
}
