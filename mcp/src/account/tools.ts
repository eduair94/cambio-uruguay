// What a person has in their cambio-uruguay.com account: pure handlers over AccountApi.

import { compact, fmt, isoDay, money, siteUrl, truncate } from "../format.js";
import { UserInputError, type ToolOutput } from "../output.js";
import { SiteError } from "../site.js";
import type { AccountApi } from "./api.js";

type Raw = Record<string, any>;
const list = (value: unknown): Raw[] => (Array.isArray(value) ? (value as Raw[]) : []);
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
/** Text a third party wrote, on one line. */
const line = (value: unknown, max = 120) => truncate(String(value ?? "").replace(/\s+/g, " "), max);

export const CARD_IDS = [
  "itau_debit", "itau_credit", "bbva_debit", "bbva_credit", "santander_debit", "santander_credit", "scotiabank_debit", "scotiabank_credit",
  "brou_debit", "brou_credit", "oca_debit", "oca_credit", "clubelpais_debit", "mercadopago_debit", "prex_debit", "anda_credit",
] as const;
export const PANEL_STATES = ["first", "above", "price", "below", "late"] as const;
export const PANEL_SORTS = ["gap", "gap_asc", "late", "price", "price_desc"] as const;

const PANEL_LINK = siteUrl("/panel-inmobiliario");
const ACCOUNT_LINK = siteUrl("/cuenta");

// --- Followed properties -------------------------------------------------------------------------

export interface FollowedInput {
  operation?: "rent" | "sale";
  state?: (typeof PANEL_STATES)[number];
  sort?: (typeof PANEL_SORTS)[number];
  page?: number;
}

function homeRow(home: Raw) {
  const estimate = home.estimate as Raw | null;
  return compact({
    id: home.id as string,
    title: line(home.title),
    operation: home.operation === "sale" ? "venta" : "alquiler",
    zone: [home.neighborhood, home.department].filter(Boolean).join(", ") || undefined,
    bedrooms: home.bedrooms ?? undefined,
    areaM2: home.areaM2 ?? undefined,
    price: money(home.price?.amount, home.price?.currency),
    similarUsd: estimate ? `${money(estimate.usd, "USD")} (${money(estimate.lowUsd, "USD")} a ${money(estimate.highUsd, "USD")}, ${estimate.n} avisos)` : undefined,
    vsSimilarPct: estimate?.gapPct,
    daysPublished: home.days ?? undefined,
    daysTypicalInZone: home.zoneDays ?? undefined,
    late: home.late ? true : undefined,
    lastPriceChangePct: home.lastPct ?? undefined,
    lastPriceChangeOn: isoDay(home.changedOn),
    agency: home.agency?.name ? line(home.agency.name, 80) : undefined,
    followedOneByOne: Boolean(home.own),
    page: home.path ? siteUrl(home.path) : undefined,
    advert: home.url || undefined,
  });
}

const homeLine = (h: ReturnType<typeof homeRow>) =>
  [
    `- ${h.title} (${h.operation}${h.zone ? `, ${h.zone}` : ""}): ${h.price}`,
    h.vsSimilarPct === undefined ? "sin parecidos para comparar" : `${h.vsSimilarPct > 0 ? "+" : ""}${fmt(h.vsSimilarPct)} % contra ${h.similarUsd}`,
    h.daysPublished === undefined ? "" : `${h.daysPublished} días publicada${h.daysTypicalInZone === undefined ? "" : ` (en su zona, ${h.daysTypicalInZone})`}`,
    h.lastPriceChangePct === undefined ? "" : `último cambio de precio ${h.lastPriceChangePct > 0 ? "+" : ""}${fmt(h.lastPriceChangePct, 1)} %${h.lastPriceChangeOn ? ` el ${h.lastPriceChangeOn}` : ""}`,
    h.agency ? `inmobiliaria: ${h.agency}` : "",
    `id ${h.id}`,
    h.page ?? h.advert ?? "",
  ]
    .filter(Boolean)
    .join(" · ");

export async function myFollowedProperties(account: AccountApi, input: FollowedInput = {}): Promise<ToolOutput> {
  const panel = await account.request<Raw>("GET", "/api/me/panel", { query: { ...input } });
  const homes = list(panel.homes).map(homeRow);
  const agencies = list(panel.agencies).map((a) =>
    compact({
      node: a.node as string,
      name: line(a.name, 80),
      part: [a.operation === "rent" ? "alquiler" : a.operation === "sale" ? "venta" : "", a.neighborhood, a.department].filter(Boolean).join(", ") || undefined,
      homes: a.homes as number,
      gone: a.gone ? true : undefined,
    })
  );
  const gone = list(panel.properties).filter((p) => p.gone).map((p) => ({ id: p.id as string, title: line(p.title) }));
  const total = Number(panel.total) || 0;
  const follows = homes.length || agencies.length || list(panel.properties).length || list(panel.drafts).length;
  const s = (panel.summary ?? {}) as Raw;
  const text = !follows
    ? `Todavía no seguís ninguna propiedad ni inmobiliaria. Se agregan con follow_property o en ${PANEL_LINK}`
    : [
        `Seguís ${fmt(s.homes ?? 0)} viviendas (datos del ${isoDay(panel.generatedAt) ?? "último día leído"}): ${s.above ?? 0} por encima de lo que piden las parecidas, ${s.price ?? 0} en precio, ${s.below ?? 0} por debajo, ${s.late ?? 0} llevan mucho más que su zona.`,
        ...(agencies.length ? [`Inmobiliarias: ${agencies.map((a) => `${a.name}${a.part ? ` (${a.part})` : ""}: ${a.homes} (nodo ${a.node})`).join("; ")}.`] : []),
        ...(homes.length ? [`Con estos filtros hay ${fmt(total)}; página ${panel.page ?? 1}:`, ...homes.map(homeLine)] : ["Ninguna cumple esos filtros."]),
        ...(gone.length ? [`Ya no están publicadas: ${gone.map((g) => `${g.title} (id ${g.id})`).join("; ")}.`] : []),
        ...(panel.hidden ? [`El plan ${panel.plan} deja afuera ${panel.hidden} viviendas de tus inmobiliarias.`] : []),
        ...(panel.paused ? [`${panel.paused} seguimientos están en pausa por el límite de tu plan.`] : []),
        "Lo que piden las parecidas es una comparación de avisos, no una tasación.",
        `Panel: ${PANEL_LINK}`,
      ].join("\n");
  return {
    text,
    data: { asOf: isoDay(panel.generatedAt), plan: panel.plan, summary: s, total, page: panel.page ?? 1, homes, agencies, noLongerPublished: gone, hidden: panel.hidden ?? 0, paused: panel.paused ?? 0, link: PANEL_LINK },
  };
}

export async function followProperty(account: AccountApi, input: { link: string }): Promise<ToolOutput> {
  const link = input.link.trim();
  const body = /^(?:rent|sale):/.test(link) ? { kind: "property", id: link } : { kind: "property", link };
  const { id } = await account.request<{ id: string }>("POST", "/api/me/panel/seguir", { body });
  return { text: `Listo: seguís esa propiedad (id ${id}). Está en tu panel: ${PANEL_LINK}`, data: { ok: true, id, link: PANEL_LINK } };
}

export async function unfollowProperty(account: AccountApi, input: { id: string }): Promise<ToolOutput> {
  const id = input.id.trim();
  const panel = await account.request<Raw>("GET", "/api/me/panel");
  if (/^(?:rent|sale):/.test(id)) {
    // A home can be in the panel only because its agency is followed: taking it out alone changes nothing.
    if (!list(panel.properties).some((p) => p.id === id))
      throw new UserInputError(`No seguís "${id}" por separado: no cambió nada. Si está en el panel, es por su inmobiliaria: dejá de seguir la inmobiliaria con su nodo.`);
    await account.request("POST", "/api/me/panel/dejar", { body: { kind: "property", id } });
    return { text: `Listo: dejaste de seguir ${id}.`, data: { ok: true, id } };
  }
  // An agency is followed whole or by parts, each with its own row: all of them go.
  const parts = list(panel.agencies).filter((a) => a.node === id);
  if (!parts.length) throw new UserInputError(`No seguís "${id}". Mirá los id y los nodos en my_followed_properties.`);
  for (const { node, operation, department, neighborhood } of parts)
    await account.request("POST", "/api/me/panel/dejar", { body: { kind: "agency", node, operation, department, neighborhood } });
  return { text: `Listo: dejaste de seguir a ${line(parts[0]!.name, 80)}.`, data: { ok: true, id, parts: parts.length } };
}

// --- Alerts --------------------------------------------------------------------------------------

const CHANNEL_NAMES: Record<string, string> = { push: "notificación", email: "correo", telegram: "Telegram" };
const channelsOf = (channels: Raw | undefined) => Object.keys(CHANNEL_NAMES).filter((key) => channels?.[key] === true);
const channelText = (channels: string[]) => channels.map((c) => CHANNEL_NAMES[c]).join(" y ") || "ningún canal";
const RATE_SIDE: Record<string, string> = { bestBuy: "la mejor compra (lo que te pagan si vendés)", bestSell: "la mejor venta (lo que pagás si comprás)" };

const rateAlert = (a: Raw) => ({
  id: String(a._id),
  type: "rate" as const,
  currency: a.currency as string,
  side: a.kind as string,
  op: a.op as string,
  target: a.target as number,
  active: a.active === true,
  channels: channelsOf(a.channels),
  lastSentOn: isoDay(a.lastFiredAt),
});
const searchAlert = (a: Raw) => ({
  id: String(a.id),
  type: a.kind === "listing-watch" ? ("advert" as const) : ("search" as const),
  name: line(a.kind === "listing-watch" ? a.filters?.title || a.name : a.name),
  active: a.active === true,
  frequency: a.frequency as string,
  priceDrops: a.priceDrops === true,
  channels: channelsOf(a.channels),
  needsReview: a.filtersOutdated ? true : undefined,
  lastSentOn: isoDay(a.lastNotifiedAt),
  link: a.kind === "listing-watch" ? undefined : siteUrl(String(a.searchUrl ?? "")),
});
const stateText = (active: boolean) => (active ? "encendido" : "en pausa");

export async function myAlerts(account: AccountApi): Promise<ToolOutput> {
  const [rates, saved] = await Promise.all([account.request<Raw[]>("GET", "/api/me/alerts"), account.request<Raw>("GET", "/api/me/rental-alerts")]);
  const rateAlerts = list(rates).map(rateAlert);
  const all = list(saved.items).map(searchAlert);
  const searches = all.filter((a) => a.type === "search");
  const adverts = all.filter((a) => a.type === "advert");
  const rows = [
    ...rateAlerts.map((a) => `- [rate] ${a.currency}: cuando ${RATE_SIDE[a.side] ?? a.side} sea ${a.op} ${fmt(a.target, 2)} · ${stateText(a.active)} · ${channelText(a.channels)} · id ${a.id}`),
    ...searches.map((a) => `- [search] ${a.name} · ${stateText(a.active)} · ${a.frequency === "hourly" ? "cada hora" : "una vez por día"} · ${channelText(a.channels)}${a.priceDrops ? " · también si baja de precio" : ""}${a.needsReview ? " · un filtro cambió en el sitio y no avisa: hay que crearlo de nuevo" : ""} · id ${a.id} · ${a.link}`),
    ...adverts.map((a) => `- [advert] ${a.name}: avisa si se vende o se reserva · ${stateText(a.active)} · ${channelText(a.channels)} · id ${a.id}`),
  ];
  return {
    text: rows.length ? [`${rows.length} avisos en tu cuenta:`, ...rows, `Se editan también en ${ACCOUNT_LINK}?tab=alerts`].join("\n") : `No tenés avisos. Se crean con create_rate_alert, con create_search_alert o en ${ACCOUNT_LINK}?tab=alerts`,
    data: { rateAlerts, searchAlerts: searches, followedAdverts: adverts, link: `${ACCOUNT_LINK}?tab=alerts` },
  };
}

export interface RateAlertInput {
  currency: "USD" | "EUR" | "BRL" | "ARS";
  /** What the person wants to do with the currency. */
  want: "buy" | "sell";
  target: number;
  email?: boolean;
  push?: boolean;
  telegram?: boolean;
}

export async function createRateAlert(account: AccountApi, input: RateAlertInput): Promise<ToolOutput> {
  const buying = input.want === "buy";
  const body = {
    currency: input.currency,
    kind: buying ? "bestSell" : "bestBuy",
    op: buying ? "<=" : ">=",
    target: input.target,
    channels: { email: input.email !== false, push: input.push === true, telegram: input.telegram === true },
  };
  // The site keeps every one it is sent: asking twice for the same must not notify twice.
  const same = list(await account.request<Raw[]>("GET", "/api/me/alerts")).find(
    (a) => a.currency === body.currency && a.kind === body.kind && a.op === body.op && a.target === body.target && (a.origin ?? "any") === "any"
  );
  if (same) {
    const alert = rateAlert(same);
    return {
      text: `Ya tenías ese aviso (id ${alert.id}): está ${stateText(alert.active)} y avisa por ${channelText(alert.channels)}.`,
      data: { ok: true, alreadyExists: true, alert },
    };
  }
  const alert = rateAlert(await account.request<Raw>("POST", "/api/me/alerts", { body }));
  return {
    text: `Listo: te avisamos por ${channelText(alert.channels)} cuando puedas ${buying ? "comprar" : "vender"} ${alert.currency} a ${fmt(alert.target, 2)} o ${buying ? "menos" : "más"} (id ${alert.id}).`,
    data: { ok: true, alreadyExists: false, alert },
  };
}

export interface SearchAlertInput {
  searchUrl: string;
  name?: string;
  frequency?: "hourly" | "daily";
  priceDrops?: boolean;
  email?: boolean;
  push?: boolean;
}

export async function createSearchAlert(account: AccountApi, input: SearchAlertInput): Promise<ToolOutput> {
  const body = {
    searchUrl: input.searchUrl.trim(),
    name: input.name,
    frequency: input.frequency ?? "daily",
    priceDrops: input.priceDrops,
    channels: { email: input.email !== false, push: input.push === true },
    locale: "es",
  };
  let reply: { item: Raw; alreadyExists?: boolean };
  try {
    reply = await account.request("POST", "/api/me/rental-alerts", { body });
  } catch (error) {
    if (error instanceof SiteError && error.status === 400)
      throw new UserInputError(`${error.message} searchUrl tiene que ser el enlace de una búsqueda del sitio con sus filtros (alquileres, ventas, autos, motos, repuestos, computadoras, hogar, movilidad, tecnología, contenedores), tal como lo devuelve la tool que buscó.`);
    throw error;
  }
  const alert = searchAlert(reply.item);
  return {
    text: `${reply.alreadyExists ? "Ya tenías ese aviso" : "Listo: te avisamos de lo nuevo que aparezca"} · ${alert.name} · ${stateText(alert.active)} · ${channelText(alert.channels)} · id ${alert.id} · ${alert.link}`,
    data: { ok: true, alreadyExists: reply.alreadyExists === true, alert },
  };
}

export interface UpdateAlertInput {
  type: "rate" | "search" | "advert";
  id: string;
  active?: boolean;
  target?: number;
  name?: string;
  frequency?: "hourly" | "daily";
  priceDrops?: boolean;
}

/** An id of ours in a path: letters and digits, so it can never name another route. */
function alertPath(type: UpdateAlertInput["type"], id: string): string {
  if (!/^[a-z\d]{8,40}$/i.test(id)) throw new UserInputError("Ese id no es de un aviso: está en my_alerts.");
  return `${type === "rate" ? "/api/me/alerts" : "/api/me/rental-alerts"}/${id}`;
}

export async function updateAlert(account: AccountApi, { type, id, ...changes }: UpdateAlertInput): Promise<ToolOutput> {
  const allowed = type === "rate" ? ["active", "target"] : type === "search" ? ["active", "name", "frequency", "priceDrops"] : ["active"];
  const body = compact(changes as Record<string, unknown>);
  const wrong = Object.keys(body).filter((key) => !allowed.includes(key));
  if (wrong.length || !Object.keys(body).length) throw new UserInputError(`En un aviso de tipo ${type} se cambia: ${allowed.join(", ")}.`);
  const saved = await account.request<Raw | null>("PATCH", alertPath(type, id), { body }).catch((error) => {
    // A rate alert that is not there answers with an empty body.
    if (error instanceof SiteError && error.status === 502) return null;
    throw error;
  });
  const raw = type === "rate" ? saved : ((saved?.item ?? saved) as Raw | null);
  if (!raw) throw new UserInputError("No encontramos ese aviso en tu cuenta. Los id están en my_alerts.");
  const alert = type === "rate" ? rateAlert(raw) : searchAlert(raw);
  return { text: `Listo: el aviso ${id} quedó ${stateText(alert.active)}${"target" in alert ? `, en ${fmt(alert.target, 2)}` : ""}.`, data: { ok: true, alert } };
}

export async function deleteAlert(account: AccountApi, { type, id }: Pick<UpdateAlertInput, "type" | "id">): Promise<ToolOutput> {
  const { deleted } = await account.request<{ deleted?: number }>("DELETE", alertPath(type, id));
  if (deleted === 0) throw new UserInputError(`No hay un aviso de tipo ${type} con ese id: no se borró nada. Mirá el tipo y el id en my_alerts.`);
  return { text: `Listo: borramos el aviso ${id}.`, data: { ok: true, id } };
}

// --- The rest of the account ---------------------------------------------------------------------

export async function myAccount(account: AccountApi): Promise<ToolOutput> {
  const missing: string[] = [];
  const read = async (name: string, path: string): Promise<Raw> => {
    try {
      return await account.request<Raw>("GET", path);
    } catch (error) {
      // The access itself is gone: that is the answer, not one part missing.
      if (error instanceof SiteError && error.status === 401) throw error;
      missing.push(name);
      return {};
    }
  };
  const [profile, favorites, saved, watchlist, cards, stores, notices, cart, monitor] = await Promise.all([
    read("perfil", "/api/me/profile"),
    read("favoritos", "/api/me/favorites"),
    read("resultados guardados", "/api/me/saved"),
    read("mi lista", "/api/me/watchlist"),
    read("tarjetas", "/api/me/bankos-cards"),
    read("comercios favoritos", "/api/me/bankos-favorites"),
    read("avisos de descuentos", "/api/me/bankos-alerts"),
    read("carrito", "/api/me/cart"),
    read("monitor", "/api/me/monitor"),
  ]);
  const data = {
    name: profile.name ? line(profile.name, 80) : undefined,
    email: profile.email ?? undefined,
    favorites: list(favorites).map((f) => ({ type: f.type as string, key: f.key as string, label: f.label ? line(f.label, 60) : undefined })),
    savedResults: list(saved)
      .slice(0, 30)
      .map((s) => ({ title: line(s.title), savedOn: isoDay(s.createdAt) })),
    exchangeList: compact({
      zone: watchlist.zone?.label || watchlist.zone?.department || undefined,
      houses: strings(watchlist.origins),
      currencies: strings(watchlist.currencies),
    }),
    discountCards: strings(cards.cards),
    favoriteStores: strings(stores.favorites).length,
    discountNotices: { email: notices.email === true, push: notices.push === true, departments: strings(notices.alertDepartments) },
    importCart: list(cart.items).map((i) => ({ name: line(i.name), priceUsd: i.priceUsd as number, quantity: i.qty as number })),
    competitorMonitor: monitor.monitor ? { ownHouse: monitor.monitor.ownOrigin as string, competitors: strings(monitor.monitor.competitors), active: monitor.monitor.active === true } : undefined,
    couldNotRead: missing,
    link: ACCOUNT_LINK,
  };
  const none = (items: unknown[], text: string) => (items.length ? text : "ninguno");
  const text = [
    `Cuenta: ${[data.name, data.email].filter(Boolean).join(" · ") || "sin nombre"}`,
    `Favoritos: ${none(data.favorites, data.favorites.map((f) => `${f.label ?? f.key} (${f.type}:${f.key})`).join(", "))}`,
    `Mi lista de cambio: ${data.exchangeList.zone ?? "sin zona"}; casas: ${data.exchangeList.houses.join(", ") || "todas"}; monedas: ${data.exchangeList.currencies.join(", ") || "sin elegir"}`,
    `Tarjetas para descuentos: ${data.discountCards.join(", ") || "sin elegir"}; comercios favoritos: ${data.favoriteStores}; avisos de descuentos: ${[data.discountNotices.email && "correo", data.discountNotices.push && "notificación"].filter(Boolean).join(" y ") || "apagados"}`,
    `Resultados guardados: ${none(data.savedResults, data.savedResults.map((s) => `${s.title}${s.savedOn ? ` (${s.savedOn})` : ""}`).join("; "))}`,
    `Carrito de importación: ${none(data.importCart, data.importCart.map((i) => `${i.quantity} × ${i.name} a US$ ${fmt(i.priceUsd, 2)}`).join("; "))}`,
    ...(data.competitorMonitor ? [`Monitor de competencia: ${data.competitorMonitor.ownHouse} contra ${data.competitorMonitor.competitors.join(", ")} (${stateText(data.competitorMonitor.active)})`] : []),
    ...(missing.length ? [`No se pudo leer: ${missing.join(", ")}. No quiere decir que esté vacío.`] : []),
    "Propiedades que sigue: my_followed_properties. Avisos guardados con el corazón: my_saved_listings. Avisos de precio y de búsquedas: my_alerts.",
    ACCOUNT_LINK,
  ].join("\n");
  return { text, data };
}

export async function setFavorite(account: AccountApi, input: { type: "casa" | "currency" | "pair"; key: string; favorite: boolean }): Promise<ToolOutput> {
  const key = input.key.trim();
  // Without "/": the site does not take one in the address of a request made with a token.
  if (!/^[\w.:-]{1,60}$/.test(key) || key.includes("..")) throw new UserInputError('key es la clave de la casa (origin, "cambio_18") o el código de la moneda ("USD").');
  if (input.favorite) await account.request("POST", "/api/me/favorites", { body: { type: input.type, key } });
  else await account.request("DELETE", `/api/me/favorites/${encodeURIComponent(key)}`, { query: { type: input.type } });
  return { text: `Listo: ${key} ${input.favorite ? "está en" : "salió de"} tus favoritos.`, data: { ok: true, ...input, key } };
}

export async function setMyCards(account: AccountApi, input: { add?: string[]; remove?: string[] }): Promise<ToolOutput> {
  if (!input.add?.length && !input.remove?.length) throw new UserInputError("Decí qué tarjetas agregar (add) o sacar (remove).");
  const { cards } = await account.request<Raw>("GET", "/api/me/bankos-cards");
  const next = new Set([...strings(cards), ...(input.add ?? [])]);
  for (const id of input.remove ?? []) next.delete(id);
  const saved = await account.request<Raw>("PUT", "/api/me/bankos-cards", { body: { cards: [...next] } });
  const now = strings(saved.cards);
  return { text: `Listo: tus tarjetas para descuentos son ${now.join(", ") || "ninguna"}.`, data: { ok: true, discountCards: now } };
}
