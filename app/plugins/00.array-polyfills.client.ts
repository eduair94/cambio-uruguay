import { installArrayPolyfills } from '~/utils/arrayPolyfills'

/** Before the app mounts, so components rendered on old Safari find the methods (issue 3X). */
export default defineNuxtPlugin({
  name: 'array-polyfills',
  enforce: 'pre',
  setup() {
    installArrayPolyfills()
  },
})
