// Las reglas editoriales de /apps-hechas-en-uruguay, aplicadas AL ESCRIBIR. Hasta el 1/12/2026 las
// vigilaba un test sobre el array de app/utils/appsHechasEnUruguay.ts; con la base como fuente única
// (`hechasenuyapps`), un documento que no las cumple no se escribe: el script de carga y el job llaman
// a validateAppUy y abortan ante el primer error. Módulo puro: sin Mongo, sin red.
import {
  APPS_UY_CATEGORIES,
  APPS_UY_GENRES,
  APPS_UY_ORIGINS,
  APPS_UY_PLATFORMS,
  APPS_UY_PRICE_KINDS,
  type AppUyInput,
} from "./types";

/**
 * Los estudios de videojuegos, con la fuente donde se presentan y las fichas de sus juegos. Son marcas: un
 * estudio que firma con el nombre de una persona no va acá y su ficha no dice quién la publica.
 */
const STUDIOS: readonly { publisher: string; games: readonly string[] }[] = [
  { publisher: "Ironhide Game Studio, según su web", games: ["kingdom-rush", "kingdom-rush-frontiers", "kingdom-rush-origins", "kingdom-rush-vengeance", "kingdom-rush-5-alliance", "kingdom-rush-6-genesis", "legends-of-kingdom-rush", "iron-marines", "iron-marines-invasion", "kingdom-rush-battles"] },
  { publisher: "Pomelo Games, según su web", games: ["outlanders", "outlanders-vr", "rogue-waves", "bullet-boy", "once-upon-a-tower", "mars-mars", "islas-gridi"] },
  { publisher: "Batoví Games Studio, según su web", games: ["pixel-cup-soccer", "charrua-soccer"] },
  { publisher: "Curse Box Studios, según su web", games: ["bleeding-border", "eyes-over-us"] },
  { publisher: "Great Oak Games, según su web", games: ["anglers-lake"] },
  { publisher: "PixelChisel, según su web", games: ["levelfighters"] },
  { publisher: "Hipocampo, según su web", games: ["pegote", "down-the-darkest-pit"] },
  { publisher: "Coki Studio, según su ficha de Steam", games: ["war-of-the-damned"] },
  { publisher: "Bun Band Games, según su ficha de Steam", games: ["primos-hermanos"] },
  { publisher: "Luminara Game Studio, según su ficha de Steam", games: ["fading-luna"] },
  { publisher: "Isoca Games, según su ficha de Steam", games: ["lootlite", "wings-of-endless"] },
  { publisher: "Rubber Duck Games, según su ficha de Steam", games: ["evil-wizard", "kingdom-of-cards"] },
  { publisher: "Studio Pathos, según su ficha de Steam", games: ["the-death-night-show"] },
  { publisher: "Trágico Media, según su web", games: ["tourist-trap"] },
  { publisher: "Pixel Core Games, según su ficha de Steam", games: ["ship-miner"] },
  { publisher: "Sarnayer, según su ficha de Steam", games: ["dying-breed"] },
  { publisher: "TukoGames, según su ficha de Steam", games: ["try-to-catch-me"] },
  { publisher: "Totem Games, según su ficha de Google Play", games: ["moyva"] },
  { publisher: "Tacuabé Games, según su página en itch.io", games: ["necromancers-ruins"] },
  { publisher: "WishTree Games, según su ficha de Steam", games: ["never-wood-enough"] },
  { publisher: "ResilientLogic Games, según su ficha de Steam", games: ["the-beekeeper", "drift-ruta-espacial"] },
  { publisher: "Crisalu Games, según su ficha de Steam", games: ["goblin-cleanup"] },
  { publisher: "Ultraton Studios, según su web", games: ["roomballs"] },
  { publisher: "MnD, según su ficha de Steam", games: ["loopfang", "dream-survival"] },
  { publisher: "Supracorpus, según su ficha de Steam", games: ["what-you-didnt-see"] },
  { publisher: "Serbal Dev, según su ficha de Steam", games: ["retruco"] },
  { publisher: "Dragon Dropper, según su web", games: ["beast-dungeon", "into-the-inferno"] },
  { publisher: "Gauchito Game Labs, según su ficha de Google Play", games: ["lunar-base-corp"] },
  { publisher: "Blackhawk Studios, según su web", games: ["global-command"] },
  { publisher: "Magestican Studios, según su web", games: ["te-vi"] },
];

/** Quién puede aparecer como "lo publica": marcas u organizaciones que el propio proyecto declara. */
export const APPS_UY_PUBLISHERS_ALLOWED: Readonly<Record<string, string>> = Object.freeze({
  "your-starry-map": "YourStarryMap, según sus términos",
  "python-social-auth": "la organización Python Social Auth, en GitHub",
  "mapa-en-clave": "Mateína, según su web",
  tulicencia: "ELEM, según su web",
  chorizo: "Lunarkoi, según sus términos",
  "host-factura": "Host Admin SAS, según sus términos",
  cargaya: "FinzApp, según su web",
  jobit: "WeFaber, según su web",
  winterotools: "Teroware, según su web",
  "cmd-licita": "CMD Tech, según sus términos",
  "cmd-insight": "CMD Tech, según sus términos",
  sistole: "CMD Tech, según su web",
  "arma-tu-parlamento": "Voto cantado, según su web",
  "speed-test-uruguay": "Nibiru, según su web",
  bymar: "BYMAR SAS, según sus términos",
  ...Object.fromEntries(STUDIOS.flatMap(({ publisher, games }) => games.map(slug => [slug, publisher]))),
});

/** Los únicos dueños de GitHub enlazables: organizaciones, nunca un perfil personal. */
export const APPS_UY_GITHUB_ALLOWED: readonly string[] = Object.freeze(["python-social-auth"]);

const TRACKING = /[?&](?:utm_[a-z]+|ref|referral|aff|fbclid|gclid)=/i;
const REDDIT_HANDLE = /(?:^|[^\dA-Z])u\/[\w-]+|reddit\.com\/(?:user|u)\//i;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Las comunidades uruguayas de Reddit donde quien hace una app la presentó: se nombra el sub, nunca a la persona. */
const URUGUAYAN_SUBS = [
  "CharruaDevs", "uruguay", "monte_video", "Uruguay_nomas", "Burises", "AskUruguayan", "AutosUy", "LegalUruguay", "UruguayMarketplace", "Uruguay_Mujeres",
  "gameoveruy", "UruGamers", "startupsUruguay", "CharruaTech", "CharruaDevsJr", "CharruaManagersIT", "PiquesUy", "UruguayFinanzas", "UruguayInversiones",
  "UruguayCrypto", "CryptoUruguay", "UruguaySinFiltro", "Uruguayosenelexterior", "ArtistasdeUruguay", "urufind", "puntadelesteuruguay", "recetasuruguay",
  "InteriorUruguay", "roluy",
] as const;
const URUGUAYAN_SUB = new RegExp(`r/(?:${URUGUAYAN_SUBS.join("|")})(?!\\w)`);
const ARRIVED_BY = new RegExp(`${URUGUAYAN_SUB.source}|invitación de esta página|aceptó sumarla cuando le escribimos`);
const CLAIMS_MADE_HERE = /la hacen uruguayos|hech[oa] en uruguay|es uruguay[oa]/i;
/** «By Nombre Apellido» / «Por Nombre Apellido» / «Desarrollado por …»: la firma de una persona. */
const PERSON_BYLINE = /\b(?:by|por|desarrollad[oa] por|creado por|hecho por)\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+/;

function urlProblems(field: string, url: string | undefined): string[] {
  if (url === undefined) return [];
  const out: string[] = [];
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return [`${field}: URL inválida`];
  }
  if (parsed.protocol !== "https:") out.push(`${field}: tiene que ser https`);
  if (TRACKING.test(url)) out.push(`${field}: lleva parámetros de seguimiento`);
  if (parsed.hostname === "github.com") {
    const owner = parsed.pathname.split("/")[1] ?? "";
    if (!APPS_UY_GITHUB_ALLOWED.includes(owner)) out.push(`${field}: GitHub de un perfil no permitido (${owner})`);
  }
  if (/reddit\.com\/(?:user|u)\//i.test(url)) out.push(`${field}: perfil de Reddit`);
  return out;
}

function sentence(field: string, text: string | undefined, min: number, max: number): string[] {
  if (text === undefined) return [];
  const t = text.trim();
  const out: string[] = [];
  if (t.length < min || t.length > max) out.push(`${field}: largo ${t.length}, tiene que ir de ${min} a ${max}`);
  if (!t.endsWith(".")) out.push(`${field}: tiene que cerrar con punto`);
  return out;
}

function allTexts(input: AppUyInput): string[] {
  return [
    input.name,
    input.summary,
    input.tagline,
    input.audience,
    input.price ?? "",
    input.note ?? "",
    input.origin,
    ...input.features,
    ...input.howItWorks.flatMap(step => [step.title, step.text]),
    ...input.faq.flatMap(item => [item.q, item.a]),
  ];
}

/** Los errores de una ficha; vacío = se puede escribir. */
export function validateAppUy(input: AppUyInput): string[] {
  const out: string[] = [];

  if (!SLUG.test(input.slug)) out.push("slug: tiene que ser kebab-case en minúsculas");
  if (!["published", "draft", "hidden"].includes(input.status)) out.push("status: inválido");
  if (!input.name.trim()) out.push("name: vacío");
  if (!(APPS_UY_CATEGORIES as readonly string[]).includes(input.category)) out.push("category: inválida");
  if (!(APPS_UY_ORIGINS as readonly string[]).includes(input.uruguayBy)) out.push("uruguayBy: inválido");

  // Plataformas y fichas de tienda.
  if (input.platforms.length === 0) out.push("platforms: vacío");
  for (const p of input.platforms) {
    if (!(APPS_UY_PLATFORMS as readonly string[]).includes(p)) out.push(`platforms: ${p} no existe`);
  }
  if (input.android && !/^[A-Z]\w*(\.\w+)+$/i.test(input.android.id)) out.push("android: id inválido");
  if (input.ios && !/^\d{6,12}$/.test(input.ios.id)) out.push("ios: id inválido");
  if (input.steam && !/^\d{3,8}$/.test(input.steam.id)) out.push("steam: id inválido");
  if (input.steam && !input.platforms.some(p => p === "windows" || p === "mac" || p === "linux")) {
    out.push("steam: sin una plataforma de computadora");
  }
  if (Boolean(input.genre) !== (input.category === "juegos")) out.push("genre: lo lleva todo juego, y sólo un juego");
  if (input.genre && !(APPS_UY_GENRES as readonly string[]).includes(input.genre)) out.push("genre: inválido");
  if (Boolean(input.android) !== input.platforms.includes("android")) out.push("android: ficha y plataforma no coinciden");
  if (Boolean(input.ios) !== input.platforms.includes("ios")) out.push("ios: ficha y plataforma no coinciden");
  if (!input.url && !input.android && !input.ios && !input.steam) out.push("url: sin web propia ni ficha de tienda no se puede abrir");
  if (input.urlLabel && !input.url) out.push("urlLabel: sin url");

  // Enlaces.
  out.push(...urlProblems("url", input.url), ...urlProblems("docs", input.docs), ...urlProblems("originSource", input.originSource));

  // Textos.
  out.push(...sentence("summary", input.summary, 40, 260));
  if (input.tagline.trim().length < 8 || input.tagline.length > 90) out.push("tagline: largo fuera de 8–90");
  out.push(...sentence("audience", input.audience, 20, 200));
  out.push(...sentence("price", input.price, 3, 200));
  out.push(...sentence("note", input.note, 3, 240));

  if (input.howItWorks.length < 3 || input.howItWorks.length > 6) out.push("howItWorks: tienen que ser de 3 a 6 pasos");
  input.howItWorks.forEach((step, i) => {
    if (!step.title.trim() || step.title.length > 60) out.push(`howItWorks[${i}].title: vacío o de más de 60`);
    if (!step.text.trim() || step.text.length > 280) out.push(`howItWorks[${i}].text: vacío o de más de 280`);
  });
  if (input.features.length < 3 || input.features.length > 8) out.push("features: tienen que ser de 3 a 8");
  input.features.forEach((f, i) => {
    if (!f.trim() || f.length > 120) out.push(`features[${i}]: vacío o de más de 120`);
  });
  if (input.faq.length > 5) out.push("faq: más de 5");
  input.faq.forEach((item, i) => {
    if (!item.q.trim().endsWith("?")) out.push(`faq[${i}].q: tiene que ser una pregunta`);
    if (!item.a.trim()) out.push(`faq[${i}].a: vacía`);
  });

  // Precio sólo si el proyecto lo publica, y su tipo con él.
  if (Boolean(input.price) !== Boolean(input.priceKind)) out.push("price/priceKind: van juntos o no va ninguno");
  if (input.priceKind && !(APPS_UY_PRICE_KINDS as readonly string[]).includes(input.priceKind)) out.push("priceKind: inválido");

  // Quién lo publica: nunca una persona.
  if (input.publisher !== APPS_UY_PUBLISHERS_ALLOWED[input.slug]) {
    out.push("publisher: sólo una marca u organización de la lista blanca (APPS_UY_PUBLISHERS_ALLOWED)");
  }

  // Ni usuarios de Reddit ni firmas de personas.
  for (const text of allTexts(input)) {
    if (REDDIT_HANDLE.test(text)) out.push(`texto con un usuario de Reddit: «${text.slice(0, 60)}»`);
    if (PERSON_BYLINE.test(text)) out.push(`texto con el nombre de una persona: «${text.slice(0, 60)}»`);
  }

  // Lo de "hecho en Uruguay": la línea dice exactamente lo que permite su escalón.
  const origin = input.origin.trim();
  if (origin.length <= 10 || !origin.endsWith(".")) out.push("origin: frase corta o sin punto final");
  if (/\d/.test(origin)) out.push("origin: sin números (ni direcciones ni teléfonos)");
  switch (input.uruguayBy) {
    case "hecha-por-uruguayos":
      if (!/uruguayos/.test(origin)) out.push("origin: hecha-por-uruguayos tiene que citar «uruguayos»");
      break;
    case "domicilio-en-uruguay":
      if (!/Uruguay/.test(origin) || !/términos|ficha|Su web/.test(origin)) {
        out.push("origin: domicilio-en-uruguay tiene que decir Uruguay y dónde lo dice (términos, ficha o su web)");
      }
      break;
    case "camara-uruguaya":
      if (!/cámara uruguaya/i.test(origin) || !/CAVI/.test(origin) || !input.sources.some(s => /^https:\/\/cavi\.uy\//.test(s.url))) {
        out.push("origin: camara-uruguaya nombra a la cámara uruguaya (CAVI) y la lleva entre las fuentes");
      }
      break;
    case "para-uruguay":
      // «No dice quién» sería falso si el proyecto nombra a la marca que lo hace: ahí se dice la marca (publisher).
      if (
        !/de Uruguay/.test(origin) ||
        (!input.publisher && !/no dice quién/.test(origin)) ||
        CLAIMS_MADE_HERE.test(origin) ||
        !ARRIVED_BY.test(origin)
      ) {
        out.push(
          "origin: para-uruguay dice «de Uruguay», «no dice quién» (salvo con publisher) y por dónde llegó, sin afirmar que la hacen uruguayos",
        );
      }
      break;
    case "hilo":
      if (!/no dice de dónde es/.test(origin) || CLAIMS_MADE_HERE.test(origin) || !URUGUAYAN_SUB.test(origin)) {
        out.push("origin: hilo dice «no dice de dónde es» y nombra la comunidad uruguaya donde se presentó (r/CharruaDevs, r/uruguay…)");
      }
      break;
  }

  // Fuentes fechadas.
  if (!ISO_DAY.test(input.verifiedAt)) out.push("verifiedAt: no es YYYY-MM-DD");
  if (input.sources.length === 0) out.push("sources: hace falta al menos una fuente");
  input.sources.forEach((s, i) => {
    if (!ISO_DAY.test(s.readAt)) out.push(`sources[${i}].readAt: no es YYYY-MM-DD`);
    if (!s.label.trim()) out.push(`sources[${i}].label: vacío`);
    out.push(...urlProblems(`sources[${i}].url`, s.url));
  });

  return out;
}
