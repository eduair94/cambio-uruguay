// Tarea Nitro, dos veces por día: cada aporte mensual que cobra o puede cobrar se vuelve a
// preguntar al medio de pago (server/utils/adFreeSubscriptions.ts). Es la red para un cobro cuyo
// aviso no llegó: Mercado Pago avisa los cobros de una suscripción sólo si el webhook de la app
// tiene esos eventos, y un aviso puede perderse. Corre en los dos workers: aplicar un cobro dos
// veces no cambia nada (applyProviderPayment).
import { reconcileAllSubscriptions } from '../../utils/adFreeSubscriptions'

export default defineTask({
  meta: {
    name: 'adfree:subscriptions',
    description: 'Ask the providers about every monthly ad-free subscription again',
  },
  async run() {
    return { result: await reconcileAllSubscriptions() }
  },
})
