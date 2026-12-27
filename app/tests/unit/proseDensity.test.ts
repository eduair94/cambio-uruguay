import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

// A text stored as data is read on a phone, where 420 characters in a row are twelve lines without a
// place to rest. <ProseText> draws one paragraph or list item per line, so the fix is a `\n`, not
// less information. This holds the catalogues that are already split; the count of the rest only
// goes down. Guides have their own rules in `guideDensity.test.ts`.
const UTILS = join(__dirname, '..', '..', 'utils')
const LONGEST = 420

/** Long lines still there, by file. */
const LEFT: Record<string, number> = {
  // Not a paragraph of a page: map and icon outlines, instructions for a model, quotes of others.
  'armadoresMapData.ts': 16,
  'geminiChat.ts': 1,
  'generated/addenda.ts': 8,
  'pcAssistant.ts': 1,
  'pressMentions.ts': 4,
  'vuetifyBlueprint.ts': 2,
  // To split; `label` and `quote` are the text of a norm and stay whole.
  'cardSecurity.ts': 1,
  'cashLimit.ts': 1,
  'companyTypes.ts': 2,
  'despido.ts': 1,
  'fonasaRefund.ts': 1,
  'foodHandlerCard.ts': 2,
  'guideHubs.ts': 13,
  'guidesConsumo.ts': 4,
  'guidesCore.ts': 2,
  'guidesDeudas.ts': 6,
  'guidesPareja.ts': 1,
  'guidesPatrimonio.ts': 1,
  'guidesPobreza.ts': 1,
  'guidesPrimavera2026.ts': 16,
  'guidesReddit.ts': 58,
  'guidesTrabajoBps.ts': 15,
  'guidesTramites.ts': 3,
  'guidesVivienda.ts': 1,
  'healthProvider.ts': 1,
  'importCategories.ts': 1,
  'indicators.ts': 2,
  'investments.ts': 13,
  'irpfCasos.ts': 2,
  'lrm.ts': 1,
  'monotributoInvoicing.ts': 1,
  'openData.ts': 1,
  'p2pLending.ts': 1,
  'pensionVejez.ts': 1,
  'recordingConsent.ts': 1,
  'requestedFeatures.ts': 1,
  'trabajoZafral.ts': 1,
  'trafficFines.ts': 11,
  'unauthorizedCharge.ts': 2,
  'undeclaredWork.ts': 1,
  'unemploymentBenefit.ts': 3,
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? sourceFiles(join(dir, entry.name))
      : /(?<!\.d)\.ts$/.test(entry.name)
        ? [join(dir, entry.name)]
        : []
  )
}

/** The text of a string, a template or a sum of them, with «…» where a value goes. */
function textOf(node: ts.Expression): string | null {
  if (ts.isParenthesizedExpression(node)) return textOf(node.expression)
  if (ts.isStringLiteralLike(node)) return node.text
  if (ts.isTemplateExpression(node))
    return node.head.text + node.templateSpans.map(span => `…${span.literal.text}`).join('')
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const [left, right] = [textOf(node.left), textOf(node.right)]
    return left === null && right === null ? null : `${left ?? '…'}${right ?? '…'}`
  }
  return null
}

function longLines(file: string): string[] {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest)
  const found: string[] = []
  const visit = (node: ts.Node) => {
    const text = ts.isExpression(node) ? textOf(node) : null
    if (text === null) return ts.forEachChild(node, visit)
    found.push(...text.split('\n').filter(line => line.length > LONGEST && line.includes(' ')))
  }
  visit(source)
  return found
}

describe('long texts of the catalogues', () => {
  it('has no line longer than a phone paragraph, outside the ones counted here', () => {
    const now: Record<string, number> = {}
    const samples: string[] = []
    for (const file of sourceFiles(UTILS)) {
      const name = relative(UTILS, file).replaceAll('\\', '/')
      const lines = longLines(file)
      if (lines.length) now[name] = lines.length
      if (lines.length > (LEFT[name] ?? 0))
        samples.push(`${name}: ${lines.length} (${LEFT[name] ?? 0}): ${lines[0]!.slice(0, 90)}…`)
    }
    // More than the count: split the text in lines (utils/prose.ts). Fewer: lower the number.
    expect(samples).toEqual([])
    expect(now).toEqual(LEFT)
  }, 60_000)
})
