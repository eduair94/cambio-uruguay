// The kind of each Facebook group the session joins, so a post in a rentals group that also passes
// the product rule is read as a rental. Seeded on 2026-12-11 from the joining queue that runs on the
// OMEN 15 (`~/.claude/tools/fb-grupos/grupos.json`): only ids and kinds, never group names. A group
// joined later and not listed here takes its kind from its name (`groupKind`).
import type { FbGroupKind } from "./types";

export const FB_GROUP_REGISTRY: Readonly<Record<string, Exclude<FbGroupKind, "mixto">>> = {
  "101708139601153": "alquiler",
  "1033076448893203": "alquiler",
  "1131084233586094": "alquiler",
  "1139287843700818": "alquiler",
  "1158254596511432": "alquiler",
  "1265003667509616": "alquiler",
  "126767014522482": "alquiler",
  "1390696984410575": "alquiler",
  "1405926062758793": "alquiler",
  "1483121742019058": "alquiler",
  "1486365615899112": "alquiler",
  "1631259293621657": "alquiler",
  "1718002965703227": "alquiler",
  "185300353784180": "alquiler",
  "1968541760097413": "alquiler",
  "204806649591265": "alquiler",
  "2119774471640653": "alquiler",
  "2182522435095549": "alquiler",
  "2212495082337087": "alquiler",
  "223038031416756": "alquiler",
  "236096273157361": "alquiler",
  "242775299249363": "alquiler",
  "2616109401885865": "alquiler",
  "264798450623409": "alquiler",
  "321472601612190": "alquiler",
  "363505744066395": "alquiler",
  "389403164551831": "alquiler",
  "4066265743486440": "alquiler",
  "407206897643703": "alquiler",
  "409568408532384": "alquiler",
  "436999209714079": "alquiler",
  "495612121436583": "alquiler",
  "525538260878514": "alquiler",
  "526505180699893": "alquiler",
  "533084406827862": "alquiler",
  "559955074121846": "alquiler",
  "610805546021629": "alquiler",
  "667682251392523": "alquiler",
  "667891363282633": "alquiler",
  "768967867363000": "alquiler",
  "8163387337108936": "alquiler",
  "839332450355820": "alquiler",
  "877195129076279": "alquiler",
  "1033059610124066": "autos",
  "107325233428209": "autos",
  "135031836917176": "autos",
  "139282983107586": "autos",
  "1454560294800250": "autos",
  "1458449137781846": "autos",
  "1519034509831301": "autos",
  "1532497594303937": "autos",
  "1683503491885040": "autos",
  "1714683265424232": "autos",
  "1814577075496965": "autos",
  "216322395193617": "autos",
  "221792224645880": "autos",
  "302768216403013": "autos",
  "305056041484630": "autos",
  "376427499366984": "autos",
  "432309652562588": "autos",
  "826293557420814": "autos",
  "1048630868928100": "compraventa",
  "1291895388701535": "compraventa",
  "1357618575009141": "compraventa",
  "1444968816080700": "compraventa",
  "1479303735705755": "compraventa",
  "186902520930682": "compraventa",
  "208628516007291": "compraventa",
  "2127233693995969": "compraventa",
  "2203928159686835": "compraventa",
  "2823789177871268": "compraventa",
  "285327447586218": "compraventa",
  "315599755164061": "compraventa",
  "325778573596738": "compraventa",
  "345042793824344": "compraventa",
  "482364945701253": "compraventa",
  "799371028772714": "compraventa",
  "829294381987776": "compraventa",
  "830472455928060": "compraventa",
  "896277314105956": "compraventa",
  "970901278026017": "compraventa",
  "1536993216518243": "comunidad",
  "1830068867466155": "comunidad",
  "521362401886115": "comunidad",
  "884556928982861": "comunidad",
};

const fold = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** The registry's kind, else the name's, else `mixto`. */
export function groupKind(id: string, name: string): FbGroupKind {
  const known = FB_GROUP_REGISTRY[id];
  if (known) return known;
  const words = fold(name);
  if (/alquil|arriend/.test(words)) return "alquiler";
  if (/\b(autos?|motos?|camionetas?|vehiculos?)\b/.test(words)) return "autos";
  if (/\b(?:compras?|ventas?|vend[eo]|venden|vendemos|feria|usados?|compraventa|tranzas?|trueques?|remates?|ofertas?|segunda mano)\b/.test(words)) return "compraventa";
  return "mixto";
}
