import { addVitePlugin, defineNuxtModule } from '@nuxt/kit'
import { bindLeafletCluster } from './leaflet-cluster-binding/binding'

/** See leaflet-cluster-binding/binding.ts. */
export default defineNuxtModule({
  meta: { name: 'leaflet-cluster-binding' },
  setup() {
    addVitePlugin({
      name: 'cu:leaflet-cluster-binding',
      // Before Vite's CommonJS conversion, which turns the added require into the shared module.
      enforce: 'pre',
      transform: (code: string, id: string) => bindLeafletCluster(code, id),
    })
  },
})
