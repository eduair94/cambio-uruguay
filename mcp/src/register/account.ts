// Account toolset (cuenta): what the person has in their cambio-uruguay.com account. Only behind
// /mcp/cuenta, with the access they gave (docs/api/OAUTH.md). The tools that change something appear
// only when the person allowed changes.

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { AccountApi } from "../account/api.js";
import {
  CARD_IDS,
  createRateAlert,
  createSearchAlert,
  deleteAlert,
  followProperty,
  myAccount,
  myAlerts,
  myFollowedProperties,
  PANEL_SORTS,
  PANEL_STATES,
  setFavorite,
  setMyCards,
  unfollowProperty,
  updateAlert,
} from "../account/tools.js";
import { mySavedListings } from "../account/saved.js";
import { safe } from "../output.js";
import type { SiteApi } from "../site.js";
import { ADDS, CHANGES, READ_ONLY, REMOVES } from "./annotations.js";

export const ACCOUNT_READ_TOOLS = ["my_account", "my_followed_properties", "my_saved_listings", "my_alerts"] as const;
export const ACCOUNT_TOOLS = [
  "my_account",
  "my_followed_properties",
  "my_saved_listings",
  "my_alerts",
  "follow_property",
  "unfollow_property",
  "create_rate_alert",
  "create_search_alert",
  "update_alert",
  "delete_alert",
  "set_favorite",
  "set_my_cards",
] as const;

const byEmail = () => z.boolean().optional().describe("Avisar por correo (default true). Necesita el correo verificado.");
const byPush = () => z.boolean().optional().describe("Avisar con una notificación en los dispositivos donde la activó (default false).");
const alertType = () => z.enum(["rate", "search", "advert"]).describe("El tipo que muestra my_alerts: rate, search o advert.");
const alertId = () => z.string().max(40).describe("El id que muestra my_alerts.");
const cards = (what: string) => z.array(z.enum(CARD_IDS)).max(16).optional().describe(what);

export function registerAccount(server: McpServer, account: AccountApi, site: SiteApi): void {
  server.registerTool(
    "my_account",
    {
      title: "Mi cuenta en cambio-uruguay.com",
      description:
        "Lo que la persona guardó en su cuenta: nombre y correo, casas de cambio y monedas favoritas, su zona y monedas de «Mi lista», las tarjetas que tiene para descuentos, resultados guardados, carrito de importación y monitor de competencia. Usala antes de preguntar algo que la cuenta ya dice, por ejemplo qué tarjetas tiene.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    safe(() => myAccount(account))
  );

  server.registerTool(
    "my_followed_properties",
    {
      title: "Propiedades e inmobiliarias que sigo",
      description:
        "Las viviendas en alquiler y en venta que la persona sigue en su panel, una por una o por inmobiliaria: precio de hoy, cuánto se aleja de lo que piden las parecidas, días publicada contra lo normal en su zona, último cambio de precio y las que ya no están. 25 por página.",
      inputSchema: {
        operation: z.enum(["rent", "sale"]).optional().describe("rent = alquiler, sale = venta (default: las dos)."),
        state: z.enum(PANEL_STATES).optional().describe("first = para revisar primero (cara y lenta), above = por encima de las parecidas, price = en precio, below = por debajo, late = lleva mucho más que su zona."),
        sort: z.enum(PANEL_SORTS).optional().describe("gap = más caras que lo estimado (default), gap_asc = más baratas, late = más tiempo publicadas, price y price_desc = por precio."),
        page: z.number().int().min(1).max(400).optional().describe("Página (default 1)."),
      },
      annotations: READ_ONLY,
    },
    safe((input) => myFollowedProperties(account, input))
  );

  server.registerTool(
    "my_saved_listings",
    {
      title: "Avisos que guardé",
      description:
        "Los avisos que la persona guardó con el corazón en cualquiera de sus dispositivos: alquileres, viviendas en venta, autos, motos, computadoras, terrenos y los demás directorios, y su lista para equipar la casa. Trae el precio del día en que los guardó y, en alquileres y ventas, el de hoy o si ya no aparecen. No es lo mismo que las propiedades que sigue en su panel (my_followed_properties).",
      inputSchema: { list: z.string().max(40).optional().describe('Una sola lista, completa: "alquileres", "ventas", "autos"… Sin esto, las primeras 10 de cada una.') },
      annotations: READ_ONLY,
    },
    safe((input) => mySavedListings(account, site, input))
  );

  server.registerTool(
    "my_alerts",
    {
      title: "Mis avisos",
      description: "Todos los avisos de la cuenta con su id: de cotización (rate), de búsquedas guardadas (search: alquileres, ventas, autos, hogar…) y de un aviso puntual que sigue (advert). Dice si están encendidos, por dónde avisan y cuándo avisaron por última vez.",
      inputSchema: {},
      annotations: READ_ONLY,
    },
    safe(() => myAlerts(account))
  );

  if (!account.scopes.includes("account:write")) return;

  server.registerTool(
    "follow_property",
    {
      title: "Seguir una propiedad",
      description: "Agrega un aviso de alquiler o de venta a las propiedades que la persona sigue. Sirve el enlace de su ficha en cambio-uruguay.com o el del portal (InfoCasas, Mercado Libre, El País, Casasweb, Facebook).",
      inputSchema: { link: z.string().min(8).max(600).describe('Enlace del aviso, o su id del panel ("rent:infocasas:123").') },
      annotations: ADDS,
    },
    safe((input) => followProperty(account, input))
  );

  server.registerTool(
    "unfollow_property",
    {
      title: "Dejar de seguir",
      description: "Saca una propiedad o una inmobiliaria de las que la persona sigue.",
      inputSchema: { id: z.string().min(3).max(140).describe('El id de la propiedad ("rent:infocasas:123") o el nodo de la inmobiliaria ("infocasas:91") que muestra my_followed_properties.') },
      annotations: REMOVES,
    },
    safe((input) => unfollowProperty(account, input))
  );

  server.registerTool(
    "create_rate_alert",
    {
      title: "Crear un aviso de cotización",
      description: "Avisa cuando una moneda llega al precio que la persona quiere, en la mejor casa de cambio del día.",
      inputSchema: {
        currency: z.enum(["USD", "EUR", "BRL", "ARS"]).describe("Moneda."),
        want: z.enum(["buy", "sell"]).describe("buy = la persona quiere comprar la moneda (avisa si baja hasta target); sell = quiere vender la que tiene (avisa si sube hasta target)."),
        target: z.number().positive().max(1000).describe("Precio en pesos uruguayos por unidad, p. ej. 39.5."),
        email: byEmail(),
        push: byPush(),
        telegram: z.boolean().optional().describe("Avisar por Telegram, si lo vinculó (default false)."),
      },
      annotations: ADDS,
    },
    safe((input) => createRateAlert(account, input))
  );

  server.registerTool(
    "create_search_alert",
    {
      title: "Crear un aviso de búsqueda",
      description:
        "Avisa cuando aparece algo nuevo que cumple una búsqueda del sitio: alquileres, viviendas en venta, autos, motos, repuestos, computadoras, hogar, monopatines y bicicletas eléctricas, cortadoras, paneles solares, tecnología o contenedores. Primero buscá con la tool que corresponda y pasá acá, sin cambiarlo, el enlace que devolvió. Hasta 20 por cuenta.",
      inputSchema: {
        searchUrl: z.string().min(20).max(4000).describe("El enlace «Ver esta búsqueda en el sitio», con sus filtros."),
        name: z.string().max(80).optional().describe('Nombre corto, p. ej. "2 dormitorios en Pocitos".'),
        frequency: z.enum(["hourly", "daily"]).optional().describe("hourly = cada hora, daily = una vez por día (default)."),
        priceDrops: z.boolean().optional().describe("Avisar también cuando baja de precio uno que cumple la búsqueda."),
        email: byEmail(),
        push: byPush(),
      },
      annotations: ADDS,
    },
    safe((input) => createSearchAlert(account, input))
  );

  server.registerTool(
    "update_alert",
    {
      title: "Cambiar un aviso",
      description: "Pausa o enciende un aviso, o cambia su precio objetivo (rate) o su nombre, frecuencia y bajas de precio (search). Los filtros no se cambian: se crea otro.",
      inputSchema: {
        type: alertType(),
        id: alertId(),
        active: z.boolean().optional().describe("true = encendido, false = en pausa."),
        target: z.number().positive().max(1000).optional().describe("Sólo rate: el precio nuevo en pesos."),
        name: z.string().max(80).optional().describe("Sólo search: el nombre nuevo."),
        frequency: z.enum(["hourly", "daily"]).optional().describe("Sólo search: cada hora o una vez por día."),
        priceDrops: z.boolean().optional().describe("Sólo search: avisar también si baja de precio."),
      },
      annotations: CHANGES,
    },
    safe((input) => updateAlert(account, input))
  );

  server.registerTool(
    "delete_alert",
    {
      title: "Borrar un aviso",
      description: "Borra un aviso de la cuenta. No se puede deshacer: si la persona quiere dejar de recibirlo por un tiempo, pausalo con update_alert.",
      inputSchema: { type: alertType(), id: alertId() },
      annotations: REMOVES,
    },
    safe((input) => deleteAlert(account, input))
  );

  server.registerTool(
    "set_favorite",
    {
      title: "Agregar o sacar un favorito",
      description: "Pone o saca una casa de cambio, una moneda o un par de los favoritos de la persona.",
      inputSchema: {
        type: z.enum(["casa", "currency", "pair"]).describe("casa = casa de cambio, currency = moneda, pair = par de monedas."),
        key: z.string().min(2).max(60).describe('Clave de la casa como en list_houses ("cambio_18"), código de moneda ("USD") o el par que muestra my_account.'),
        favorite: z.boolean().describe("true = agregar, false = sacar."),
      },
      annotations: CHANGES,
    },
    safe((input) => setFavorite(account, input))
  );

  server.registerTool(
    "set_my_cards",
    {
      title: "Mis tarjetas para descuentos",
      description: "Agrega o saca tarjetas de las que la persona dice tener. Con ellas el sitio y sus avisos muestran sólo los descuentos que le sirven. Nunca pidas números de tarjeta: alcanza con el banco y si es débito o crédito.",
      inputSchema: { add: cards("Tarjetas a agregar."), remove: cards("Tarjetas a sacar.") },
      annotations: CHANGES,
    },
    safe((input) => setMyCards(account, input))
  );
}
