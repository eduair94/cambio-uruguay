// Tarea Nitro: una vez por día, cada cuenta a la que el app le subió una clave de la API al plan
// `business` por el plan Empresa del aporte se vuelve a mirar, y si el nivel venció la clave vuelve
// a `free` (server/utils/apiKeyPlanSync.ts). Corre en los dos workers: cada paso es idempotente.
import { syncAllGrantedApiKeyPlans } from '../../utils/apiKeyPlanSync'

export default defineTask({
  meta: {
    name: 'adfree:empresa',
    description: 'Move API keys back to the free plan when the Empresa tier ends',
  },
  async run() {
    const accounts = await syncAllGrantedApiKeyPlans()
    return { result: { accounts } }
  },
})
