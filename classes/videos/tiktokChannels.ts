// The TikTok accounts /videos-de-economia-uruguay reads, curated by hand.
//
// EVERY handle here was read through its creator embed (`https://www.tiktok.com/embed/@<handle>`)
// before it was written down: name, followers, bio and the captions of its latest videos. A
// mistyped handle does not fail loudly — the embed answers an error page and the account shows as
// "no respondió" forever — so the read is the check, not ceremony.
//
// What earns a place: the same rule as the YouTube catalogue (channels.ts) — Spanish, and about
// something that touches a Uruguayan's pocket or paperwork: prices, wages, taxes, BPS, patentes,
// tolls, benefits, housing, consumer rights. Uruguayan only: a page "en Uruguay" has no use for a
// foreign 40-second clip. `needsFilter: true` unless the WHOLE account is on that subject; a
// generalist account's video must clear a topic or match a page of this site (tiktok.ts).
//
// What is deliberately NOT here, having been read and rejected (2026-12-09), with the reason, is in
// docs/app/VIDEOS_TIKTOK.md — among them every public body: BPS, DGI, BCU, the IM, UTE, OSE and
// ANCAP have no active TikTok account.
import type { TiktokChannel } from "./types";

export const TIKTOK_CHANNELS: readonly TiktokChannel[] = Object.freeze([
  {
    id: "tt-somos-uruguay",
    handle: "somosuruguay_",
    name: "Somos Uruguay",
    country: "UY",
    kind: "medio",
    needsFilter: true,
    weight: 2,
    blurb:
      "Noticias cortas de lo que cambia en el país: peajes, patentes, asignación familiar, becas y programas del gobierno.",
  },
  {
    id: "tt-tarjetas-en-uruguay",
    handle: "tarjetasenuruguay",
    name: "Tarjetas en Uruguay",
    country: "UY",
    kind: "creador",
    needsFilter: false,
    weight: 3,
    blurb:
      "Qué tarjeta conviene dónde: descuentos en combustible, shoppings, devolución de IVA y telepeaje, comercio por comercio.",
  },
  {
    id: "tt-finanzas-gaston",
    handle: "finanzasgaston",
    name: "Finanzas Gastón",
    country: "UY",
    kind: "creador",
    needsFilter: false,
    weight: 3,
    blurb:
      "Finanzas personales desde Uruguay: bancos, millas, dividendos y la devolución del FONASA, en clips de un minuto. Tiene canal de YouTube en esta misma página.",
  },
  {
    id: "tt-gestionline",
    handle: "gestionline_oficial",
    name: "Gestionline",
    country: "UY",
    kind: "medio",
    needsFilter: true,
    weight: 2,
    blurb:
      "Avisos de pagos y trámites del BPS y el MIDES: asignaciones, tarjetas de cobro y programas sociales. Publica también promociones de comercios, que no listamos.",
  },
  {
    id: "tt-sos-laboral",
    handle: "s.o.s.laboraluruguay",
    name: "S.O.S. Laboral",
    country: "UY",
    kind: "creador",
    needsFilter: true,
    weight: 2,
    blurb:
      "Derechos del trabajador explicados por un estudio laboral: aguinaldo, salario vacacional, despido y renuncia.",
  },
  {
    id: "tt-telenoche",
    handle: "telenocheuy",
    name: "Telenoche",
    country: "UY",
    kind: "medio",
    needsFilter: true,
    weight: 2,
    blurb:
      "El informativo de Canal 4: de lo que publica dejamos sólo lo que toca el bolsillo, como el IMESI o las compras en el exterior.",
  },
  {
    id: "tt-el-observador",
    handle: "observadoruy",
    name: "El Observador",
    country: "UY",
    kind: "medio",
    needsFilter: true,
    weight: 2,
    blurb:
      "El diario de economía y negocios: dejamos los clips de finanzas personales, consumo y transporte.",
  },
  {
    id: "tt-radio-carve",
    handle: "radiocarve",
    name: "Radio Carve",
    country: "UY",
    kind: "medio",
    needsFilter: true,
    weight: 2,
    blurb:
      "Las columnas de economía de la radio, como la de Nicolás Lussich: ventas de autos, actividad y competitividad.",
  },
]);
