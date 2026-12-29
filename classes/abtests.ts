// Los experimentos A/B del sitio, leídos de app/utils/abTests.ts. Se LEEN como texto, no se copian: el
// paquete del app es ESM y ts-node de la raíz no lo puede importar, y una copia se separaría en
// silencio de la original.
import fs from "fs";
import path from "path";

export interface AbTest {
  id: string;
  param: string;
  startsOn: string;
  endsOn: string;
  what: string;
}

export function readAbTests(file = path.join(__dirname, "..", "app", "utils", "abTests.ts")): AbTest[] {
  const source = fs.readFileSync(file, "utf8");
  const block = /\{\s*id: '([a-z-]+)',\s*param: '([a-z_]+)',\s*startsOn: '(\d{4}-\d{2}-\d{2})',\s*endsOn: '(\d{4}-\d{2}-\d{2})',\s*what: '([^']+)',?\s*\}/g;
  return [...source.matchAll(block)].map((m) => ({ id: m[1]!, param: m[2]!, startsOn: m[3]!, endsOn: m[4]!, what: m[5]! }));
}
