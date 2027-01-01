// Where `/que-revisar-al-comprar-un-auto-electrico-uruguay` is and which half of the list it opens.
// Apart from its catalogue because every advert of an electric car links to it, and none of them needs
// the list itself.

export const ELECTRIC_CAR_CHECKLIST_PATH = '/que-revisar-al-comprar-un-auto-electrico-uruguay'

export type EvCheckCondition = 'usado' | '0km'

export const parseEvCheckCondition = (raw: unknown): EvCheckCondition =>
  raw === '0km' ? '0km' : 'usado'

/** The list for that kind of car. A used one is the page's own address. */
export const evChecklistLocation = (condition: EvCheckCondition) => ({
  path: ELECTRIC_CAR_CHECKLIST_PATH,
  query: condition === '0km' ? { auto: condition } : {},
})
