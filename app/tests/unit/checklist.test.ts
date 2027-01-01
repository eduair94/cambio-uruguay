import { describe, expect, it } from 'vitest'
import { pendingChecklistText, sanitizeChecklist, type ChecklistGroup } from '../../utils/checklist'

const item = (id: string) => ({ id, title: `Mirar ${id}`, text: 'Cómo' })
const GROUPS: readonly ChecklistGroup[] = [
  { id: 'casa', title: 'En la casa', icon: 'mdi-home', items: [item('agua'), item('luz')] },
  { id: 'firma', title: 'El día que firmás', icon: 'mdi-pen', items: [item('copia')] },
]
const MESSAGE = { heading: 'Me falta:', path: '/una-pagina' }

describe('a list to tick', () => {
  it('keeps only the stored ids that exist today', () => {
    expect(sanitizeChecklist(GROUPS, ['agua', 'agua', 'inventada', 7, null])).toEqual(['agua'])
    expect(sanitizeChecklist(GROUPS, { agua: true })).toEqual([])
  })

  it('copies what is still open, without the groups that are done', () => {
    const text = pendingChecklistText(GROUPS, ['agua', 'luz'], MESSAGE)
    expect(text).toBe(
      'Me falta:\n\nEl día que firmás\n- Mirar copia\n\nhttps://cambio-uruguay.com/una-pagina'
    )
    expect(pendingChecklistText(GROUPS, ['agua', 'luz', 'copia'], MESSAGE)).toBe('')
  })
})
