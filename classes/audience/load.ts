// Cuenta en la base del app lo que resume `summary.ts`. SÓLO LEE, y por la colección cruda: copiar acá
// los esquemas de doce modelos del app sólo para contar sería doce lugares más que mantener parejos.
import type mongoose from "mongoose";
import { appConnection } from "../appdb";
import type { AudienceSnapshot, ListCounts } from "./summary";

type Db = mongoose.mongo.Db;

const DAY = 86_400_000;

/**
 * Una acción real por colección: lo que la persona hizo, no el documento que el sitio crea solo al
 * entrar (las preferencias de Bankos, la lista de compras del exterior o la lista de cotizaciones
 * nacen vacías para cada cuenta, y contarlas daba "activada" a casi todas).
 */
const REAL_ACTIONS: Array<{ feature: string; collection: string; filter: Record<string, unknown> }> = [
  { feature: "alerta de cotización", collection: "alerts", filter: { active: true } },
  { feature: "alerta de directorio", collection: "rentalalerts", filter: { active: true } },
  { feature: "cálculo guardado", collection: "saveditems", filter: {} },
  { feature: "favorito", collection: "favorites", filter: {} },
  { feature: "tarjetas de Bankos", collection: "bankosusercards", filter: { "cards.0": { $exists: true } } },
  { feature: "favoritos de Bankos", collection: "bankosuserfavorites", filter: { "favorites.0": { $exists: true } } },
  { feature: "carrito de importación", collection: "importcarts", filter: { "items.0": { $exists: true } } },
  { feature: "zona vigilada", collection: "watchlists", filter: { zone: { $ne: null } } },
  { feature: "notificaciones push", collection: "pushregistrations", filter: {} },
  { feature: "monitor de competencia", collection: "competitormonitors", filter: {} },
  { feature: "aporte", collection: "adfreedonations", filter: { status: "approved" } },
];

async function listCounts(db: Db, collection: string, extra: Record<string, unknown> = {}): Promise<ListCounts> {
  const col = db.collection(collection);
  const [confirmed, pending] = await Promise.all([
    col.countDocuments({ ...extra, status: "confirmed" }),
    col.countDocuments({ ...extra, status: "pending" }),
  ]);
  return { confirmed, pending };
}

async function uidsOf(db: Db, collection: string, filter: Record<string, unknown>): Promise<string[]> {
  const ids = await db.collection(collection).distinct("uid", filter);
  return ids.filter((id): id is string => typeof id === "string");
}

export async function loadAudience(now = new Date()): Promise<AudienceSnapshot> {
  const conn = await appConnection().asPromise();
  const db = conn.db;
  if (!db) throw new Error("la conexión a la base del app no tiene base");
  const users = db.collection("users");
  const since = (days: number): Date => new Date(now.getTime() - days * DAY);

  const [total, withEmail, new7, new30, byMonth, telegram, newsletterUsers] = await Promise.all([
    users.countDocuments(),
    users.countDocuments({ email: { $type: "string" } }),
    users.countDocuments({ createdAt: { $gt: since(7) } }),
    users.countDocuments({ createdAt: { $gt: since(30) } }),
    users
      .aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $type: "date" } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ])
      .toArray(),
    users.distinct("_id", { telegramChatId: { $type: "string" } }),
    users.distinct("_id", { "newsletter.email": true }),
  ]);

  const registered = new Set((await users.distinct("_id")).map(String));
  const activated = new Set<string>();
  const byFeature: AudienceSnapshot["activation"]["byFeature"] = [];
  const track = (feature: string, ids: unknown[]): void => {
    const mine = ids.map(String).filter((id) => registered.has(id));
    mine.forEach((id) => activated.add(id));
    byFeature.push({ feature, users: new Set(mine).size });
  };
  for (const action of REAL_ACTIONS) track(action.feature, await uidsOf(db, action.collection, action.filter));
  track("Telegram", telegram);
  track("newsletter desde la cuenta", newsletterUsers);

  const orders = db.collection("adfreeorders");
  const donations = db.collection("adfreedonations");
  const [ordersLast30, guestOrdersLast30, approvedLast30, approvedTotal, donors, activeAdFree, expiringIn30] =
    await Promise.all([
      orders.countDocuments({ createdAt: { $gt: since(30) } }),
      orders.countDocuments({ createdAt: { $gt: since(30) }, uid: null }),
      donations.countDocuments({ status: "approved", approvedAt: { $gt: since(30) } }),
      donations.countDocuments({ status: "approved" }),
      uidsOf(db, "adfreedonations", { status: "approved" }).then((ids) => ids.length),
      users.countDocuments({ adFreeUntil: { $gt: now } }),
      users.countDocuments({ adFreeUntil: { $gt: now, $lte: new Date(now.getTime() + 30 * DAY) } }),
    ]);

  return {
    asOf: now.toISOString(),
    users: { total, withEmail, new7, new30, byMonth: byMonth.map((m) => ({ month: m._id, count: m.count })) },
    activation: { activated: activated.size, byFeature },
    lists: {
      newsletter: await listCounts(db, "newslettersubscribers"),
      topics: await listCounts(db, "topicsubscriptions"),
      marketing: {
        confirmed: await db.collection("marketingconsents").countDocuments({ status: "granted" }),
        pending: await db.collection("marketingconsents").countDocuments({ status: "pending" }),
      },
      guestRateAlerts: {
        confirmed: await db.collection("alerts").countDocuments({ uid: /^email:/, confirmedAt: { $type: "date" } }),
        pending: await db.collection("alerts").countDocuments({ uid: /^email:/, confirmedAt: { $not: { $type: "date" } } }),
      },
    },
    contributions: { ordersLast30, guestOrdersLast30, approvedLast30, approvedTotal, donors, activeAdFree, expiringIn30 },
  };
}
