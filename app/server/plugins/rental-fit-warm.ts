import { warmRentalFitCatalogue } from '../utils/rentalFit'
import { workerInstanceIndex } from '../utils/workerInstance'

// Arma el catálogo del ranking por hogar después del arranque, para que la primera búsqueda tras un
// deploy no espere los 50–60 s de la carga. Cada worker del cluster 90 s después del anterior, para
// que dos no lean los 156 MB de Mongo y los proyecten al mismo tiempo (con `% 2` los workers 0 y 2
// coincidían); después lo sostiene la tarea rentals:fit-warm.
// Nunca en dev, prerender ni tests: la .env local apunta a la base de producción.
export default defineNitroPlugin(() => {
  if (import.meta.dev || import.meta.prerender || process.env.NODE_ENV === 'test') return
  const instance = workerInstanceIndex()
  const timer = setTimeout(
    () => {
      warmRentalFitCatalogue()
        .then(result => console.info('[rental-fit] boot', result))
        .catch(error => console.warn('[rental-fit] boot failed', (error as Error)?.name || 'Error'))
    },
    45_000 + instance * 90_000
  )
  timer.unref?.()
})
