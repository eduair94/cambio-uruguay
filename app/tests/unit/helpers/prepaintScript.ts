import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

/**
 * The value of a pre-paint `<head>` script declared in nuxt.config.ts (PREPAINT_THEME_SCRIPT,
 * PREPAINT_CONSENT_SCRIPT, PREPAINT_AB_SCRIPT), exactly the string that travels in the HTML, so a
 * test can run it against a fake document.
 *
 * Only concatenated literals are accepted: tests that evaluate the config with a closed set of
 * imports (gtagEnvironment, workerEntryConfig) would not know anything imported.
 */
export function prepaintScript(name: string): string {
  const config = readFileSync(join(__dirname, '..', '..', '..', 'nuxt.config.ts'), 'utf8')
  const file = ts.createSourceFile('nuxt.config.ts', config, ts.ScriptTarget.ES2022, true)
  let init: ts.Expression | undefined
  file.forEachChild(node => {
    if (!ts.isVariableStatement(node)) return
    for (const decl of node.declarationList.declarations)
      if (ts.isIdentifier(decl.name) && decl.name.text === name) init = decl.initializer
  })
  if (!init) throw new Error(`${name} no está en nuxt.config.ts`)
  const onlyLiterals = (e: ts.Expression): boolean =>
    ts.isStringLiteral(e) ||
    ts.isNoSubstitutionTemplateLiteral(e) ||
    (ts.isBinaryExpression(e) &&
      e.operatorToken.kind === ts.SyntaxKind.PlusToken &&
      onlyLiterals(e.left) &&
      onlyLiterals(e.right)) ||
    (ts.isParenthesizedExpression(e) && onlyLiterals(e.expression))
  if (!onlyLiterals(init)) throw new Error(`${name} tiene que ser sólo literales`)
  return new Function(`return ${init.getText(file)}`)() as string
}
