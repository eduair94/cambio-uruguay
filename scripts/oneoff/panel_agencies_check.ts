// Sólo lee. Mide la identidad de inmobiliarias (classes/propertypanel/agencies.ts) con los avisos reales:
// a los de Mercado Libre que nombran su tienda se les esconde el nombre y se compara lo deducido con él.
//   npm run panel_agencies_check
import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: "app/.env", quiet: true });
import { appConnection } from "../../classes/appdb";
import { agencyCore, buildAgencies, type PanelAdvert } from "../../classes/propertypanel/agencies";
import { ML_SELLER_PLACEHOLDER } from "../../classes/rentals/mlDetail";

async function main(): Promise<void> {
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  await appConnection().asPromise();
  const since = new Date(Date.now() - 10 * 86_400_000).toISOString().slice(0, 10);
  const rows = await appConnection().collection("rentallistings").find(
    { lastSeen: { $gte: since }, propertyType: { $in: ["apartamento", "casa"] } },
    { projection: { _id: 0, department: 1, neighborhood: 1, propertyType: 1, bedrooms: 1, "offers.listingId": 1, "offers.source": 1, "offers.sellerName": 1, "offers.sellerType": 1, "offers.ownerDirect": 1, "offers.agency.key": 1, "offers.title": 1, "offers.price": 1, "offers.currency": 1, "offers.lastSeen": 1 }, maxTimeMS: 60_000 }
  ).toArray();
  const adverts = rows.flatMap((row): PanelAdvert[] => (row.offers ?? []).filter((offer: any) => offer.lastSeen >= since).map((offer: any) => ({
    id: offer.listingId, source: offer.source, operation: "rent", sellerName: offer.sellerName ?? "", agencyKey: offer.agency?.key ?? null,
    owner: offer.sellerType === "particular" || offer.ownerDirect?.declared === true, title: offer.title ?? "", department: row.department ?? "",
    neighborhood: row.neighborhood ?? "", propertyType: row.propertyType, bedrooms: row.bedrooms ?? null, price: offer.price, currency: offer.currency,
  })));
  const started = Date.now(), index = buildAgencies(adverts);
  console.log(`avisos ${adverts.length}, inmobiliarias ${index.agencies.length}, en 2+ portales ${index.agencies.filter(a => a.names.length > 1).length}, ${Date.now() - started} ms`);
  for (const agency of index.agencies.slice(0, 15)) console.log(`  ${agency.name}: ${agency.adverts} (${agency.matched} deducidos) ${agency.names.map(n => `${n.source}=${n.name}`).join(", ")}`);
  const unnamed = adverts.filter(a => a.sellerName === ML_SELLER_PLACEHOLDER && !a.owner);
  const stores = new Set(index.agencies.filter(a => a.names.some(n => n.source === "mercadolibre")).map(a => a.id));
  const answers = unnamed.map(a => index.of(a.id)).filter(Boolean);
  console.log(`ML sin nombre ${unnamed.length}, atribuidos ${answers.length}, de una inmobiliaria con tienda propia ${answers.filter(a => stores.has(a!.agencyId)).length}`);

  const named = adverts.filter(a => a.source === "mercadolibre" && !a.owner && a.sellerName !== ML_SELLER_PLACEHOLDER);
  const truth = new Map(named.map(a => [a.id, a.sellerName]));
  const hidden = buildAgencies(adverts.map(a => (truth.has(a.id) ? { ...a, sellerName: ML_SELLER_PLACEHOLDER } : a)));
  const nameOf = new Map(hidden.agencies.map(a => [a.id, a.name]));
  let right = 0, answered = 0;
  const wrong = new Map<string, number>();
  for (const [id, store] of truth) {
    const found = hidden.of(id);
    if (!found) continue;
    answered++;
    const name = nameOf.get(found.agencyId)!, a = agencyCore(name), b = agencyCore(store);
    if (a === b || (a.length > 3 && b.length > 3 && (a.includes(b) || b.includes(a)))) right++;
    else wrong.set(`${store} -> ${name}`, (wrong.get(`${store} -> ${name}`) ?? 0) + 1);
  }
  console.log(`con respuesta conocida ${truth.size}: contesta ${answered}, acierta ${right} (${((100 * right) / answered).toFixed(1)} %)`);
  console.log("errores:", [...wrong].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} ${n}`).join("; "));
  console.log("para revisar:", index.review.slice(0, 25).map(r => `${r.a} ~ ${r.b} ${r.shared}`).join("; "));
}

main().then(() => process.exit(0)).catch(error => {
  console.error(error instanceof Error ? error.name : "Error");
  process.exit(1);
});
