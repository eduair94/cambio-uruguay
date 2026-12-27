// Every page whose body is data (`utils/jsonPage.ts`), for the server and the script that publishes
// them without a build. The page file imports its own one directly, so a reader downloads one page
// and not all of them. docs/app/CONTENIDO_SIN_BUILD.md.
import { jsonPageFile, type JsonPage } from '../../utils/jsonPage'
import sinTecho from './ayuda-si-te-quedas-sin-techo-uruguay.json'
import { SCHOOL_BONUS_PAGE } from './bonoEscolar'
import { UNIFIED_ALLOWANCE_PAGE } from './uruguayAbraza'

export const jsonPages: readonly JsonPage[] = [
  jsonPageFile(sinTecho),
  SCHOOL_BONUS_PAGE,
  UNIFIED_ALLOWANCE_PAGE,
]
