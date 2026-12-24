/**
 * Page translators (Chrome, Edge, Firefox) and extensions rewrite text and move or wrap the DOM
 * nodes Vue owns. Vue's next patch then calls `insertBefore` with an anchor that is no longer a
 * child of the parent, or `removeChild` on a node that moved, and the browser throws NotFoundError:
 * the section stops rendering and every later patch fails on the broken tree
 * (CAMBIO-URUGUAY-BACKEND-3A, -3B, -39, -N; checkleaked runs the same guard).
 *
 * Degrade instead of throwing: insert at the end of the intended parent, and remove a moved node
 * from wherever it now is. The content stays on the page, at worst in a slightly different order.
 */
export type DomRecoveryOp = 'insertBefore' | 'removeChild'

/** The node the patch was told to use (insertBefore's anchor, removeChild's child). */
export interface DomRecoveryDetail {
  parent: Node
  target: Node
}

const INSTALLED = Symbol.for('cu.domMutationTolerance')

/** `div.cu-card`, `#text`, `#comment`: tag and CSS classes only — code, never text or attributes. */
function nodeLabel(node: Node): string {
  if (node.nodeType !== 1) return node.nodeName.toLowerCase().slice(0, 20)
  const el = node as Element
  const classes = [...el.classList].filter(name => /^[a-z_-][\w-]{0,40}$/i.test(name)).slice(0, 3)
  return [el.localName.slice(0, 30), ...classes].join('.')
}

/**
 * Where a recovery happened: the parent Vue patched, and where the node it expected there really
 * was. `#text in font` is a translator, `div.x in span.ext-wrap` an extension, `detached` something
 * that removed it.
 */
export function describeDomRecovery({ parent, target }: DomRecoveryDetail): {
  dom_parent: string
  dom_target: string
} {
  const where = target.parentNode ? `in ${nodeLabel(target.parentNode)}` : 'detached'
  return { dom_parent: nodeLabel(parent), dom_target: `${nodeLabel(target)} ${where}` }
}

/** Marks page translators leave in the document. */
export function domTranslated(doc: Document): boolean {
  const html = doc.documentElement
  return (
    html.classList.contains('translated-ltr') ||
    html.classList.contains('translated-rtl') ||
    !!doc.querySelector(
      '[_msthash], [_msttexthash], [data-immersive-translate-walked], font[style*="vertical-align"]'
    )
  )
}

/** Idempotent; false when this prototype was already patched. */
export function installDomMutationTolerance(
  proto: Node,
  onRecover?: (op: DomRecoveryOp, detail: DomRecoveryDetail) => void
): boolean {
  const target = proto as Node & { [INSTALLED]?: true }
  if (target[INSTALLED]) return false
  const insertBefore = target.insertBefore
  const removeChild = target.removeChild

  target.insertBefore = function patched<T extends Node>(
    this: Node,
    node: T,
    child: Node | null
  ): T {
    if (child && child.parentNode !== this) {
      onRecover?.('insertBefore', { parent: this, target: child })
      return insertBefore.call(this, node, null) as T
    }
    return insertBefore.call(this, node, child) as T
  }

  target.removeChild = function patched<T extends Node>(this: Node, child: T): T {
    // Not a node at all: let the browser say so.
    if (child && child.parentNode !== this) {
      onRecover?.('removeChild', { parent: this, target: child })
      if (child.parentNode) removeChild.call(child.parentNode, child)
      return child
    }
    return removeChild.call(this, child) as T
  }

  Object.defineProperty(target, INSTALLED, { value: true })
  return true
}
