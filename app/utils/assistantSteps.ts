import type { Ref } from 'vue'
import type { ChatStep } from './chatResults'

let lastId = 0

/**
 * The progress lines of the turn being answered: one per tool call, from its start to its end.
 *
 * A line is found by its id, never by the object that opened it: a deep `ref` hands back proxies, so
 * comparing with the original object matched nothing and every line spun until the turn ended.
 */
export function trackStep(
  steps: Ref<ChatStep[]>,
  name: string,
  label: string
): (state: ChatStep['state']) => void {
  const id = ++lastId
  steps.value = [...steps.value, { id, name, label, state: 'running' }]
  return state => {
    steps.value = steps.value.map(step => (step.id === id ? { ...step, state } : step))
  }
}
