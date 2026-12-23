import { describe, expect, it } from 'vitest'
import { INCUBATED_IDEAS_FAQS, RESUME_STEPS } from '../../utils/incubatedIdeas'

describe('/ideas-de-negocio-para-retomar-uruguay', () => {
  // Las fuentes publican el estado y no el motivo, y un proyecto puede seguir por su cuenta.
  it('no dice que un proyecto fracasó ni que cerró', () => {
    expect(JSON.stringify([INCUBATED_IDEAS_FAQS, RESUME_STEPS])).not.toMatch(
      /fracas|quebr|cerraron/i
    )
  })

  it('le dice a los dueños cómo corregir o sacar su proyecto', () => {
    expect(INCUBATED_IDEAS_FAQS.some(faq => faq.id === 'es-mi-proyecto')).toBe(true)
  })
})
