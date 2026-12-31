// The body of a follow, checked field by field. PURE: nothing of it reaches Mongo as it came.
import {
  isPanelNode,
  isPanelRowId,
  type PanelAdvertLink,
  panelAdvertOf,
  type PanelScope,
  panelScopeOf,
} from '../../utils/propertyPanel'
import {
  isPropertyEstimateAsked,
  propertyEstimateParams,
  propertyEstimateQueryOf,
} from '../../utils/propertyEstimate'

export type FollowRequest =
  | { kind: 'property'; advert: PanelAdvertLink | { id: string } }
  | { kind: 'agency'; node: string; scope: PanelScope }
  | { kind: 'draft'; key: string; params: Record<string, string> }

export function followRequestOf(body: unknown): FollowRequest | null {
  const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  if (input.kind === 'property') {
    if (isPanelRowId(input.id)) return { kind: 'property', advert: { id: input.id } }
    const advert = panelAdvertOf(input.link)
    return advert && { kind: 'property', advert }
  }
  if (input.kind === 'agency' && isPanelNode(input.node))
    return { kind: 'agency', node: input.node, scope: panelScopeOf(input) }
  if (input.kind === 'draft' && input.params && typeof input.params === 'object') {
    const query = propertyEstimateQueryOf(input.params as Record<string, unknown>)
    if (!isPropertyEstimateAsked(query)) return null
    const params = propertyEstimateParams(query)
    return { kind: 'draft', key: JSON.stringify(params), params }
  }
  return null
}
