// Sólo lectura. Mide sucursales que hoy respaldan avisos de ML sin consultar a Mercado Libre.
// Sin argumentos informa cantidades. Se puede comprobar un único aviso, sin exportar la base.
import { appConnection } from "../../classes/appdb";
import { CAR_CONTACT_MAX_AGE_DAYS } from "../../classes/autos/contacts/build";
import { branchContacts, refreshBranchSites } from "../../classes/autos/contacts/branchContacts";
import { CAR_BRANCH_RULES } from "../../classes/autos/contacts/branchRules";
import { DEALER_WEBS, type DealerWeb } from "../../classes/autos/contacts/dealerWeb";
import { displayCarPhone } from "../../classes/autos/contacts/phones";
import { CAR_CATALOG_FRESH_DAYS, dealerNameOf } from "../../classes/autos/project";
import type { CarListing } from "../../classes/autos/types";

async function main() {
  const [id, ...rest] = process.argv.slice(2);
  if (rest.length || (id !== undefined && !/^MLU\d{6,12}$/.test(id))) throw new Error("uso");
  const start = new Date();
  const sites = Object.keys(DEALER_WEBS) as DealerWeb[];
  const { snapshots } = await refreshBranchSites([], sites, start);
  const unavailable = sites.filter(site => !snapshots.some(s => s.dealer === site && s.branches.length));
  const connection = appConnection();
  try {
    await connection.asPromise();
    const db = connection.db!;
    const cutoff = (days: number) => new Date(start.getTime() - days * 86_400_000).toISOString();
    const catalog = await db.collection("carcatalog").find({
      source: "mercadolibre", sellerType: "dealer", retiredAt: null, lastSeen: { $gte: cutoff(CAR_CATALOG_FRESH_DAYS) },
      dealerName: { $in: sites.map(d => DEALER_WEBS[d].name) },
    }, { projection: { _id: 0, key: 1, dealerName: 1, department: 1, neighborhood: 1, permalink: 1, hasContact: 1 },
      maxTimeMS: 10_000 }).toArray();
    const byKey = new Map(catalog.map(row => [row.key, row]));
    const keys = [...byKey.keys()];
    const optOuts = await db.collection("carcontactoptouts").find({}, { projection: { _id: 1 }, maxTimeMS: 5_000 }).toArray();
    const projection = { _id: 0, key: 1, origin: 1 };
    const contacts = await db.collection("carcontacts").find({ key: { $in: keys } }, { projection, maxTimeMS: 5_000 }).toArray();
    const known = new Set<string>(contacts.filter(c => c.origin !== "dealer_branch").map(c => c.key));
    const published = new Set(contacts.filter(c => c.origin === "dealer_branch").map(c => c.key));
    const sessions = await db.collection("carcontactml").find(
      { key: { $in: keys }, observedAt: { $gte: cutoff(CAR_CONTACT_MAX_AGE_DAYS) } }, { projection, maxTimeMS: 5_000 }).toArray();
    for (const record of sessions) known.add(record.key);
    const cars: CarListing[] = [];
    const cursor = db.collection("carlistings").find({ key: { $in: keys }, retiredAt: null, "listing.source": "mercadolibre",
      "listing.sellerType": "dealer", "detail.active": true }, {
      projection: { _id: 0, key: 1, lastSeen: 1, "listing.sellerId": 1, "listing.permalink": 1, "listing.id": 1,
        "listing.department": 1, "listing.neighborhood": 1, "listing.source": 1, "listing.sellerType": 1,
        "listing.dealerName": 1, "detail.active": 1, "detail.readAt": 1, "detail.sellerName": 1, "detail.description": 1 },
      maxTimeMS: 10_000,
    });
    for await (const row of cursor) {
      const catalogRow = byKey.get(row.key);
      const car = { ...row.listing, key: row.key, detail: row.detail, lastSeen: row.lastSeen };
      if (catalogRow && catalogRow.department === car.department && catalogRow.neighborhood === car.neighborhood &&
        catalogRow.permalink === car.permalink && catalogRow.dealerName === dealerNameOf(car)) cars.push(car);
    }
    const matches = branchContacts(cars, snapshots, known, new Set(optOuts.map(row => String(row._id))), start);
    if (id) {
      const record = matches.find(m => m.key === "ml-" + id);
      const rule = record?.branchId && CAR_BRANCH_RULES[record.branchId];
      console.log(JSON.stringify(record && rule ? { empresa: rule.name, sucursal: rule.office,
        evidencia: rule.evidence === "catalog_link" ? "La web enlaza a la cuenta de ML" : "Coinciden comercio, dirección y zona",
        fuente: rule.url, lineasComerciales: record.phones.map(p => displayCarPhone(p.value)) }
        : { resultado: "Sin coincidencia verificable", sinLectura: unavailable }));
      return;
    }
    console.log(JSON.stringify({
      candidatos: matches.length, publicados: matches.filter(m => published.has(m.key) && byKey.get(m.key)?.hasContact).length,
      sucursales: Object.keys(CAR_BRANCH_RULES).map(sede => ({ sede, cantidad: matches.filter(m => m.branchId === sede).length })),
      sinLectura: unavailable, ms: Date.now() - start.getTime(),
    }));
  } finally { await connection.close(); }
}

main().catch(error => {
  console.error(error.message === "uso" ? "Se admite un solo ID MLU o ningún argumento para ver los totales." :
    "No se completó el diagnóstico. Revisá la conexión a la base de la app.");
  process.exitCode = 1;
});
