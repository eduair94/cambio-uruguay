import { ref } from 'vue'
import { describe, expect, it } from 'vitest'
import type { ChatStep } from '../../utils/chatResults'
import { trackStep } from '../../utils/assistantSteps'

// 22/12/2026: «Trancado», con dos «Buscando autos» girando a la vez. Las herramientas corren de a una,
// así que la primera ya había terminado: su renglón nunca salía de «running», porque se buscaba el
// objeto original dentro de un `ref` profundo, que devuelve proxies.
describe('los pasos del asistente', () => {
  it('un paso terminado deja de girar, dentro del ref que usa el componente', () => {
    const steps = ref<ChatStep[]>([])
    const first = trackStep(steps, 'search_used_cars', 'Buscando autos')
    first('done')
    const second = trackStep(steps, 'search_used_cars', 'Buscando autos')
    expect(steps.value.map(s => s.state)).toEqual(['done', 'running'])
    second('error')
    expect(steps.value.map(s => s.state)).toEqual(['done', 'error'])
  })

  it('dos llamadas iguales se cierran cada una por su lado, en cualquier orden', () => {
    const steps = ref<ChatStep[]>([])
    const first = trackStep(steps, 'get_car', 'Abriendo la ficha del auto')
    const second = trackStep(steps, 'get_car', 'Abriendo la ficha del auto')
    second('done')
    expect(steps.value.map(s => s.state)).toEqual(['running', 'done'])
    first('done')
    expect(steps.value.map(s => s.state)).toEqual(['done', 'done'])
  })
})
