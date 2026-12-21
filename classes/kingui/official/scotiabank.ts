// Dónde vale cada beneficio de Scotiabank, según su página de beneficios.
//
// Scotiabank no tiene una ficha por comercio con direcciones: tiene UNA página con todos los
// beneficios (la lee `classes/bankbenefits/scotiabank.ts`), y cada uno declara los DEPARTAMENTOS
// donde vale («maldonado, rocha») y a veces la localidad. Eso alcanza para un veredicto: un local
// de Montevideo de un beneficio que sólo vale en Maldonado no ofrece ese beneficio.
//
// El beneficio se cruza con la marca por nombre IGUAL normalizado, como el cruce de topes
// (`classes/bankbenefits/match.ts`): precisión antes que cobertura. Un beneficio nacional, uno que
// nombra un lugar que no se reconoce, o dos vigentes del mismo nombre con uno de ellos así, no
// restringen nada.
import {
  isLiveScotiabankRecord,
  SCOTIABANK_URL,
  type ScotiabankRecord,
} from "../../bankbenefits/scotiabank";
import { departmentList, normalize } from "./departments";
import { officialListing, type OfficialListing } from "./types";

export function isScotiabankBank(bankId: string | null | undefined): boolean {
  return bankId === "scotiabank" || bankId === "scotia";
}

/** La clave de la evidencia de Scotiabank para una marca: su nombre, no la URL (es una sola página). */
export function scotiabankListingKey(brandName: string): string {
  return `${SCOTIABANK_URL}#${normalize(brandName)}`;
}

/** Los beneficios vigentes hoy, por clave de marca. */
export function scotiabankListings(
  records: readonly ScotiabankRecord[],
  today: string,
): Map<string, OfficialListing> {
  const departmentsByName = new Map<string, Set<string> | null>();
  const urlByName = new Map<string, string>();
  for (const record of records) {
    if (!isLiveScotiabankRecord(record, today)) continue;
    const key = scotiabankListingKey(record.titulo);
    const departments = departmentList(record.departamento);
    const known = departmentsByName.get(key);
    if (known === null) continue;
    if (!departments) {
      departmentsByName.set(key, null);
      continue;
    }
    departmentsByName.set(key, new Set([...(known ?? []), ...departments]));
    if (!urlByName.has(key)) urlByName.set(key, SCOTIABANK_URL);
  }
  const out = new Map<string, OfficialListing>();
  for (const [key, departments] of departmentsByName) {
    out.set(
      key,
      officialListing({
        bankId: "scotiabank",
        url: urlByName.get(key) ?? SCOTIABANK_URL,
        sites: [],
        departments: departments ? [...departments] : [],
        // Nacional o con un lugar que no se reconoce: no restringe ningún local.
        chainWide: !departments,
        phone: null,
      }),
    );
  }
  return out;
}
