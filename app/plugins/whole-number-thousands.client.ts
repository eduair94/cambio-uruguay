// «20.000» en un campo de números enteros se lee como veinte mil: ver utils/wholeNumberInput.ts.
// Un solo listener en el documento cubre todos los campos `type="number"`, también los que se
// montan después en diálogos y paneles.
import { listenWholeNumberThousands } from '~/utils/wholeNumberInput'

export default defineNuxtPlugin(() => {
  if (!import.meta.client) return
  listenWholeNumberThousands(document)
})
