import { blockTexts } from '../../../utils/contentBlocks'
import type { GuideSection } from '../../../utils/guides'

/**
 * What a reader finds under the heading of a section: its short answer and its lists, steps, tables,
 * figures and notes, without the bold marks. A rule about what a guide says asks this and not `body`,
 * which is only the first sentences.
 */
export function guideSectionText(section: Pick<GuideSection, 'body' | 'blocks'>): string {
  const rest = (section.blocks ?? []).flatMap(block => {
    if (block.type === 'stats')
      return block.stats.map(stat => `${stat.label} ${stat.value} ${stat.note ?? ''}`)
    if (block.type === 'table')
      return [block.headers.map(h => h.title).join(' '), ...block.rows.map(r => r.join(' '))]
    if (block.type === 'note') return [`${block.title ?? ''} ${block.text}`]
    return blockTexts([block])
  })
  return [section.body, ...rest].join('\n').replaceAll('**', '')
}
