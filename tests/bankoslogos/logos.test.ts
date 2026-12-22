import { describe, expect, it } from "vitest";
import { buildLogoInputs, inputsKey } from "../../classes/bankoslogos/candidates";
import { acceptLogo, imageSize, isAnonymousInstagramPicture, isPlatformCopy, isPlatformImage } from "../../classes/bankoslogos/image";
import {
  BREAKER_FAILURES,
  createInstagramClient,
  gatedInstagram,
  handleOf,
  hitMatchesBrand,
  InstagramUnavailable,
  looseCandidates,
  MAX_PAUSES,
  profileSaysUruguay,
  READ_GAP_MS,
  type InstagramClient,
  type InstagramProfile,
} from "../../classes/bankoslogos/instagram";
import { judgePrompt } from "../../classes/bankoslogos/judge";
import { initResvg, Resvg } from "../../classes/media/resvg";
import { artworkBox, backdropFor, squareLogo, SQUARE_EDGE, svgSize } from "../../classes/bankoslogos/raster";
import { bucketFolder, domainMatchesBrand, guessedSites, resolveBySearch, resolveKnown, type ResolveDeps } from "../../classes/bankoslogos/resolve";
import { dueRank, nextRecord, pickDue, reframeStored, runLogos } from "../../classes/bankoslogos/run";
import { LOGO_METHOD, type BrandLogoRecord, type LogoInput } from "../../classes/bankoslogos/types";
import { decodeWebp } from "../../classes/media/webp";

/** WebP de 96×96: un cuadrado blanco sobre transparente, uno sin nada y uno opaco. */
const WHITE_WEBP = Buffer.from("UklGRjAAAABXRUJQVlA4TCQAAAAvX8AXEA8w//M///Mf8FDUtg1U/qDPEaj2iuj/BGCt1P0W4wQ=", "base64");
const BLANK_WEBP = Buffer.from("UklGRiAAAABXRUJQVlA4TBQAAAAvX8AXEAcQEREGICH83y9F9D/1Aw==", "base64");
const OPAQUE_WEBP = Buffer.from("UklGRi4AAABXRUJQVlA4TCIAAAAvX8AXAA+w/0/+3//5jwcQDVjM/0dLGkmJ6P8EeKvIT1Uf", "base64");

/** Un PNG con la cabecera de `width`×`height`, rellenado hasta un tamaño creíble. */
function png(width: number, height: number, pad = 600): Buffer {
  const head = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(head, 0);
  head.writeUInt32BE(13, 8);
  head.write("IHDR", 12, "latin1");
  head.writeUInt32BE(width, 16);
  head.writeUInt32BE(height, 20);
  return Buffer.concat([head, Buffer.alloc(pad)]);
}

/** Un JPEG con APP0 y un SOF0 de `width`×`height`. */
function jpeg(width: number, height: number): Buffer {
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x10, ...Buffer.from("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  const sof = Buffer.alloc(19);
  sof.writeUInt16BE(0xffc0, 0);
  sof.writeUInt16BE(17, 2);
  sof[4] = 8;
  sof.writeUInt16BE(height, 5);
  sof.writeUInt16BE(width, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.alloc(600)]);
}

const ANONYMOUS =
  "https://scontent-lga3-3.cdninstagram.com/v/t51.89012-19/573323465_n.png?stp=dst-jpg_s150x150_tt6&_nc_cat=1&ig_cache_key=YW5vbnltb3VzX3Byb2ZpbGVfcGlj.3-ccb7-5&ccb=7-5";
const REAL_PIC =
  "https://scontent-lga3-3.cdninstagram.com/v/t51.2885-19/44482880_n.jpg?stp=dst-jpg_s150x150_tt6&ig_cache_key=GEDBpgJs_zOubYsBAAAAAAChM4kPbkULAAAB1501500j-ccb7-5";

describe("qué imagen sirve de logo", () => {
  it("lee el tamaño de la cabecera de PNG y JPEG sin decodificar", () => {
    expect(imageSize(png(320, 320))).toEqual({ width: 320, height: 320 });
    expect(imageSize(jpeg(1080, 1080))).toEqual({ width: 1080, height: 1080 });
  });

  it("rechaza lo chico, lo apaisado y lo que no es imagen", () => {
    expect(acceptLogo(png(180, 180))).toMatchObject({ ok: true, ext: "png" });
    expect(acceptLogo(png(32, 32))).toMatchObject({ ok: false, reason: "chica" });
    expect(acceptLogo(png(1200, 300))).toMatchObject({ ok: false, reason: "franja" });
    expect(acceptLogo(Buffer.concat([Buffer.from("<html>"), Buffer.alloc(800)]))).toMatchObject({ ok: false, reason: "formato" });
  });

  it("reconoce la silueta gris de Instagram por su clave de caché", () => {
    expect(isAnonymousInstagramPicture(ANONYMOUS)).toBe(true);
    expect(isAnonymousInstagramPicture(REAL_PIC)).toBe(false);
  });
});

// La búsqueda real de «ola poke» del 21/12/2026 (recortada): una sola es la uruguaya.
const OLA_POKE_HITS = [
  { username: "ola_poke", fullName: "Ola Poke 🌴 Palma de Mallorca", isPrivate: false },
  { username: "olapoke.uy", fullName: "Ola Poke", isPrivate: false },
  { username: "olapoke.py", fullName: "OLA POKE 🤙🏻", isPrivate: false },
  { username: "olapokertour", fullName: "Ola Poker Tour", isPrivate: false },
  { username: "olapoke.cl", fullName: "Ola Poke", isPrivate: false },
  { username: "olaloapoke", fullName: "Ola Loa Poke", isPrivate: false },
  { username: "olapoke.hh", fullName: "Ola Poké Hamburg", isPrivate: false },
];

const profile = (over: Partial<InstagramProfile>): InstagramProfile => ({
  username: "x",
  fullName: "",
  biography: "",
  externalUrl: null,
  isPrivate: false,
  followerCount: 100,
  countryCode: null,
  picture: REAL_PIC,
  ...over,
});

describe("una cuenta de Instagram encontrada por nombre", () => {
  it("el nombre tiene que coincidir entero: «Ola Poker Tour» y «Ola Loa Poke» no son Ola Poke", () => {
    expect(hitMatchesBrand({ username: "olapoke.uy", fullName: "Ola Poke" }, "Ola Poke")).toBe(true);
    expect(hitMatchesBrand({ username: "olapokertour", fullName: "Ola Poker Tour" }, "Ola Poke")).toBe(false);
    expect(hitMatchesBrand({ username: "olaloapoke", fullName: "Ola Loa Poke" }, "Ola Poke")).toBe(false);
    expect(hitMatchesBrand({ username: "bar", fullName: "Bar" }, "Bar")).toBe(false); // nombre muy corto
  });

  it("de los parecidos se leen a lo sumo tres, el uruguayo primero", () => {
    const picked = looseCandidates(OLA_POKE_HITS, "Ola Poke");
    expect(picked).toHaveLength(3);
    expect(picked[0]!.username).toBe("olapoke.uy");
    expect(picked.map((h) => h.username)).not.toContain("olaloapoke");
  });

  it("acepta como parecida la que agrega el rubro o el país al nombre, no la que sólo comparte una palabra", () => {
    const hits = [
      { username: "kroseruy", fullName: "Kroser Ferretería", isPrivate: false },
      { username: "benoit_audifonos.uy", fullName: "Benoit Audífonos", isPrivate: false },
      { username: "ferreteria.centro", fullName: "Ferretería Centro", isPrivate: false },
      { username: "kroser_privada", fullName: "Kroser", isPrivate: true },
    ];
    expect(looseCandidates(hits, "Kroser").map((h) => h.username)).toEqual(["kroseruy"]);
    expect(looseCandidates(hits, "Benoit Audífonos").map((h) => h.username)).toEqual(["benoit_audifonos.uy"]);
  });

  it("Uruguay en la dirección, la biografía, el teléfono o el dominio del enlace; «Colonia» o «Florida» solas no", () => {
    expect(profileSaysUruguay(profile({ countryCode: "UY" }))).toBe(true);
    expect(profileSaysUruguay(profile({ biography: "Pocitos · Punta Carretas" }))).toBe(true);
    expect(profileSaysUruguay(profile({ biography: "Pedidos +598 99 123 456" }))).toBe(true);
    expect(profileSaysUruguay(profile({ externalUrl: "https://tienda.com.uy/" }))).toBe(true);
    expect(profileSaysUruguay(profile({ biography: "Colonia, Florida" }))).toBe(false);
  });

  it("acepta @usuario, usuario y la URL del perfil; no un post", () => {
    expect(handleOf("@OlaPoke.UY")).toBe("olapoke.uy");
    expect(handleOf("https://www.instagram.com/olapoke.uy/")).toBe("olapoke.uy");
    expect(handleOf("https://www.instagram.com/p/")).toBeNull();
    expect(handleOf("hola mundo")).toBeNull();
  });
});

describe("lo que se sabe de cada marca", () => {
  it("une Bankos, la ficha verificada y Tengui bajo el id del catálogo, la verificada primero", () => {
    const inputs = buildLogoInputs({
      bankosBrands: { olapoke: { name: "Ola Poke", instagram: "@olapoke_old" }, otra: { name: "Otra" } },
      brandLocations: { olapoke: ["a", "b"], otra: ["c"] },
      brandInfos: [{ brandId: "olapoke", instagram: "https://www.instagram.com/olapoke.uy/", website: "https://olapoke.com.uy/" }],
      kinguiBrands: [
        { id: "k1", bankosBrandId: "olapoke", name: "Ola Poke", logoUrl: "https://x.workers.dev/logos/a.jpg", website: "https://www.instagram.com/olapoke.uy", points: [1, 2, 3] },
        { id: "k2", name: "Sólo Tengui", website: "https://solotengui.uy/", points: [] },
      ],
    });
    const ola = inputs.find((i) => i.brandId === "olapoke")!;
    expect(ola.instagram).toEqual(["olapoke.uy", "olapoke_old"]);
    // Un «sitio» que es Instagram no es el sitio oficial.
    expect(ola.websites).toEqual(["https://olapoke.com.uy/"]);
    expect(ola.tenguiLogo).toBe("https://x.workers.dev/logos/a.jpg");
    expect(ola.locations).toBe(3);
    expect(inputs[0]!.brandId).toBe("olapoke");
    expect(inputs.find((i) => i.brandId === "k2")?.websites).toEqual(["https://solotengui.uy/"]);
  });

  it("una carpeta del bucket por marca, sin caracteres raros; el dominio que nombra a la marca alcanza", () => {
    expect(bucketFolder("Pet+Shop/01")).toBe("pet_shop_01");
    expect(domainMatchesBrand("https://www.olapoke.com.uy/", "Ola Poke")).toBe(true);
    expect(domainMatchesBrand("https://tiendaonline.com/", "Ola Poke")).toBe(false);
  });
});

const input = (over: Partial<LogoInput> = {}): LogoInput => ({
  brandId: "olapoke",
  name: "Ola Poke",
  instagram: [],
  websites: [],
  tenguiLogo: null,
  locations: 2,
  category: "Restaurantes",
  about: "",
  places: [],
  ...over,
});

function deps(over: Partial<ResolveDeps> & { bytes?: Record<string, Buffer> } = {}): ResolveDeps & { puts: string[] } {
  const puts: string[] = [];
  return {
    instagram: null,
    judge: async () => 0,
    fetchBytes: async (url) => over.bytes?.[url] ?? null,
    readSite: async () => null,
    put: async (name) => {
      puts.push(name);
    },
    ...over,
    puts,
  };
}

const igClient = (profiles: Record<string, InstagramProfile | null>, hits: typeof OLA_POKE_HITS = []): InstagramClient & { calls: string[] } => {
  const calls: string[] = [];
  return {
    calls,
    profile: async (username) => {
      calls.push(`profile:${username}`);
      return profiles[username] ?? null;
    },
    search: async (q) => {
      calls.push(`search:${q}`);
      return hits;
    },
  };
};

describe("el logo de una marca", () => {
  it("el Instagram conocido gana; se copia al bucket propio y no se enlaza", async () => {
    const ig = igClient({ "olapoke.uy": profile({ username: "olapoke.uy", picture: REAL_PIC }) });
    const d = deps({ instagram: ig, bytes: { [REAL_PIC]: jpeg(320, 320), "https://x.dev/l.png": png(200, 200) } });
    const result = await resolveKnown(input({ instagram: ["olapoke.uy"], tenguiLogo: "https://x.dev/l.png" }), d);
    expect(result).toMatchObject({ status: "ok", source: "instagram", sourceUrl: "https://www.instagram.com/olapoke.uy/" });
    expect(result.url).toMatch(/^https:\/\/fotos\.cambio-uruguay\.com\/logos\/olapoke\/[0-9a-f]{16}\.jpg$/);
    expect(d.puts).toHaveLength(1);
  });

  it("sin foto en Instagram pasa al sitio, y del sitio al logo de Tengui", async () => {
    const ig = igClient({ "olapoke.uy": profile({ username: "olapoke.uy", picture: ANONYMOUS }) });
    const site = { website: "https://olapoke.com.uy/", logos: ["https://olapoke.com.uy/apple-touch-icon.png"] };
    const withSite = await resolveKnown(
      input({ instagram: ["olapoke.uy"], websites: ["https://olapoke.com.uy/"] }),
      deps({ instagram: ig, readSite: async () => site, bytes: { "https://olapoke.com.uy/apple-touch-icon.png": jpeg(180, 180) } })
    );
    expect(withSite).toMatchObject({ status: "ok", source: "website" });

    const onlyTengui = await resolveKnown(
      input({ websites: ["https://olapoke.com.uy/"], tenguiLogo: "https://x.dev/l.png" }),
      deps({ readSite: async () => ({ ...site, logos: [] }), bytes: { "https://x.dev/l.png": jpeg(256, 256) } })
    );
    expect(onlyTengui).toMatchObject({ status: "ok", source: "tengui", instagramSkipped: false });
  });

  it("sin clave de Instagram usa el sitio y deja anotado que falta probar Instagram", async () => {
    const result = await resolveKnown(input({ instagram: ["olapoke.uy"], tenguiLogo: "https://x.dev/l.png" }), deps({ bytes: { "https://x.dev/l.png": jpeg(256, 256) } }));
    expect(result).toMatchObject({ status: "ok", source: "tengui", instagramSkipped: true });
  });

  it("adivina el sitio por el nombre, y sólo lo usa si el juez reconoce al comercio", async () => {
    expect(guessedSites("Kroser")).toEqual(["https://www.kroser.com.uy/", "https://kroser.uy/"]);
    expect(guessedSites("Market")).toEqual([]);
    const read: string[] = [];
    const base = {
      readSite: async (website: string, _name: string, domainMatches: boolean) => {
        read.push(`${website} ${domainMatches}`);
        return website.includes(".com.uy") ? { website, title: "Kroser", logos: ["https://www.kroser.com.uy/logo.png"] } : null;
      },
      bytes: { "https://www.kroser.com.uy/logo.png": jpeg(200, 200) },
    };
    const mine = await resolveKnown(input({ name: "Kroser" }), deps(base));
    expect(mine).toMatchObject({ status: "ok", source: "website", sourceUrl: "https://www.kroser.com.uy/" });
    // El dominio salió del nombre: la portada tiene que nombrarla igual.
    expect(read[0]).toBe("https://www.kroser.com.uy/ false");
    expect(await resolveKnown(input({ name: "Kroser" }), deps({ ...base, judge: async () => null }))).toMatchObject({ status: "none" });
    expect(await resolveKnown(input({ name: "Kroser" }), deps({ ...base, judge: null }))).toMatchObject({ status: "none" });
  });

  it("un sitio sin logo que sirva presta el Instagram que enlaza", async () => {
    const ig = igClient({ "olapoke.uy": profile({ username: "olapoke.uy" }) });
    const result = await resolveKnown(
      input({ websites: ["https://olapoke.com.uy/"] }),
      deps({
        instagram: ig,
        readSite: async (website) => ({ website, logos: [], instagram: "https://www.instagram.com/olapoke.uy/" }),
        bytes: { [REAL_PIC]: jpeg(320, 320) },
      })
    );
    expect(result).toMatchObject({ status: "ok", source: "instagram" });
  });

  const search = async (d: ResolveDeps, over: Partial<LogoInput> = {}) => resolveBySearch(input(over), d, await resolveKnown(input(over), d));

  it("busca por nombre, lee sólo parecidas y le muestra al juez las que dicen Uruguay", async () => {
    const ig = igClient(
      {
        "olapoke.uy": profile({ username: "olapoke.uy", fullName: "Ola Poke", biography: "Montevideo 🌺", picture: REAL_PIC }),
        "olapoke.py": profile({ username: "olapoke.py", fullName: "OLA POKE", biography: "Asunción" }),
      },
      OLA_POKE_HITS
    );
    const shown: string[][] = [];
    const d = deps({
      instagram: ig,
      judge: async (_brand, candidates) => {
        shown.push(candidates.map((c) => c.id));
        return 0;
      },
      bytes: { [REAL_PIC]: jpeg(640, 640) },
    });
    expect(await search(d)).toMatchObject({ status: "ok", source: "instagram", sourceUrl: "https://www.instagram.com/olapoke.uy/" });
    expect(ig.calls[0]).toBe("search:Ola Poke");
    expect(shown).toEqual([["@olapoke.uy"]]);
  });

  it("si ninguna es el comercio prueba «<nombre> uruguay» sin releer perfiles, y queda sin logo", async () => {
    const ig = igClient({ "olapoke.uy": profile({ username: "olapoke.uy", biography: "Montevideo" }) }, OLA_POKE_HITS);
    expect(await search(deps({ instagram: ig, judge: async () => null }))).toMatchObject({ status: "none", url: null });
    expect(ig.calls.filter((c) => c.startsWith("search:"))).toEqual(["search:Ola Poke", "search:Ola Poke uruguay"]);
    expect(new Set(ig.calls).size).toBe(ig.calls.length);
  });

  it("con la API o el juez caídos, «error» para reintentar", async () => {
    const down: InstagramClient = {
      profile: async () => {
        throw new Error("igapi /api/user/info 503");
      },
      search: async () => [],
    };
    expect(await resolveKnown(input({ instagram: ["olapoke.uy"] }), deps({ instagram: down }))).toMatchObject({ status: "error", instagramSkipped: true });
    const ig = igClient({ "olapoke.uy": profile({ username: "olapoke.uy", biography: "Montevideo" }) }, OLA_POKE_HITS);
    const silent = deps({
      instagram: ig,
      judge: async () => {
        throw new Error("el juez no contestó");
      },
    });
    expect(await search(silent)).toMatchObject({ status: "error" });
  });

  it("al juez le llega el rubro y la dirección, para separar homónimos", () => {
    const prompt = judgePrompt(input({ name: "La Casona", places: ["Rivera 123, Salto"] }), [{ id: "@lacasona.uy", name: "La Casona", text: "Parrilla en Salto" }]);
    expect(prompt).toContain("Rubro: Restaurantes");
    expect(prompt).toContain("Rivera 123, Salto");
    expect(prompt).toContain("1. @lacasona.uy");
  });
});

describe("la cola de Instagram", () => {
  it("nunca pasa de dos lecturas a la vez", async () => {
    let running = 0;
    let peak = 0;
    const gated = gatedInstagram(
      {
        profile: async () => {
          peak = Math.max(peak, ++running);
          await new Promise((resolve) => setTimeout(resolve, 1));
          running--;
          return null;
        },
        search: async () => [],
      },
      2,
      undefined,
      0
    );
    await Promise.all(Array.from({ length: 9 }, (_, i) => gated.profile(`u${i}`)));
    expect(peak).toBe(2);
    expect(gated.calls()).toBe(9);
  });

  it("espacia las lecturas, y con un 429 espera lo que pide la API y repite la misma, sin contarla como falla", async () => {
    const sleeps: number[] = [];
    let answers = 0;
    const fetcher = (async () =>
      ++answers === 1
        ? new Response("{}", { status: 429, headers: { "retry-after": "900" } })
        : new Response(JSON.stringify({ data: { username: "x" } }), { status: 200 })) as unknown as typeof fetch;
    const gated = gatedInstagram(createInstagramClient("k", fetcher), 2, async (ms) => void sleeps.push(ms));
    expect((await gated.profile("x"))!.username).toBe("x");
    expect(sleeps[0]).toBe(900_000);
    // La segunda lectura salió pegada a la primera (acá `sleep` no espera): pide casi toda la pausa.
    expect(sleeps[1]).toBeGreaterThan(READ_GAP_MS - 2_000);
    expect(sleeps[1]).toBeLessThanOrEqual(READ_GAP_MS);
    expect(gated.calls()).toBe(2);
  });

  it("tras varias fallas seguidas descansa; si sigue caída corta sin llamar, y eso no es una falla de la marca", async () => {
    let naps = 0;
    const gated = gatedInstagram(
      {
        profile: async () => {
          throw new Error("timeout");
        },
        search: async () => [],
      },
      2,
      async () => void naps++,
      0
    );
    const allowed = BREAKER_FAILURES * (MAX_PAUSES + 1);
    for (let i = 0; i < allowed; i++) await expect(gated.profile("x")).rejects.toThrow("timeout");
    await expect(gated.profile("x")).rejects.toBeInstanceOf(InstagramUnavailable);
    expect(gated.calls()).toBe(allowed);
    expect(naps).toBe(MAX_PAUSES);
    expect(await resolveKnown(input({ instagram: ["x"] }), deps({ instagram: gated }))).toMatchObject({ status: "none", instagramSkipped: true });
  });
});

describe("un logo apaisado, vectorial o transparente", () => {
  const wide = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100"><rect width="300" height="60" fill="#c00"/></svg>');

  it("queda en un cuadrado PNG", async () => {
    expect(svgSize(wide.toString())).toEqual({ width: 300, height: 100 });
    const square = (await squareLogo(wide))!;
    expect(imageSize(square)).toEqual({ width: SQUARE_EDGE, height: SQUARE_EDGE });
  });

  it("un logo blanco sobre transparente va sobre tinta; uno oscuro, sobre blanco", () => {
    const px = (rgba: number[], n: number) => Array.from({ length: n }, () => rgba).flat();
    expect(backdropFor(Uint8Array.from([...px([255, 255, 255, 255], 5), ...px([0, 0, 0, 0], 5)]))).toMatchObject({ background: "#0f2350", transparent: true });
    expect(backdropFor(Uint8Array.from([...px([20, 20, 20, 255], 5), ...px([0, 0, 0, 0], 5)]))).toMatchObject({ background: "#ffffff", transparent: true });
    expect(backdropFor(Uint8Array.from(px([0, 0, 0, 0], 10))).blank).toBe(true);
  });

  it("una foto cuadrada se copia tal cual y un banner no se usa", async () => {
    expect(await squareLogo(jpeg(320, 320))).toBeNull();
    expect(await squareLogo(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 100"><rect width="900" height="100"/></svg>'))).toBeNull();
  });
  it("un SVG con letras sin trazar se dibujaría sin ellas: no sirve", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40"/><text x="20" y="50">Vela</text></svg>';
    await expect(squareLogo(Buffer.from(svg))).rejects.toThrow(/texto sin trazar/);
  });

  it("un WebP blanco sobre transparente va sobre tinta; vacío no sirve; opaco y cuadrado queda como vino", async () => {
    const square = (await squareLogo(WHITE_WEBP))!;
    expect(imageSize(square)).toEqual({ width: SQUARE_EDGE, height: SQUARE_EDGE });
    await initResvg();
    const pixels = new Resvg(
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="256" height="256"><image width="256" height="256" xlink:href="data:image/png;base64,${square.toString("base64")}"/></svg>`
    ).render().pixels;
    const at = (x: number, y: number) => [...pixels.subarray((y * 256 + x) * 4, (y * 256 + x) * 4 + 4)];
    expect(at(2, 2)).toEqual([0x0f, 0x23, 0x50, 255]);
    expect(at(128, 128)).toEqual([255, 255, 255, 255]);
    await expect(squareLogo(BLANK_WEBP)).rejects.toThrow("imagen vacía");
    expect(await squareLogo(OPAQUE_WEBP)).toBeNull();
    expect(await decodeWebp(WHITE_WEBP.subarray(0, 30))).toBeNull();
  });

  it("recorta el margen propio, ignora una línea de borde y no toca una foto", () => {
    const size = 100;
    const paint = (color: (x: number, y: number) => number[]) =>
      Uint8Array.from(Array.from({ length: size * size }, (_, i) => color(i % size, Math.floor(i / size))).flat());
    const logo = (x: number, y: number) => x >= 40 && x < 60 && y >= 45 && y < 55;
    const [ink, paper, grey, none] = [[10, 10, 10, 255], [250, 250, 250, 255], [200, 200, 200, 255], [0, 0, 0, 0]];
    const box = { x: 40, y: 45, width: 20, height: 10 };
    expect(artworkBox(paint((x, y) => (logo(x, y) ? ink : none)), size, size)).toEqual({ ...box, margin: null });
    const edge = (x: number, y: number) => x === 0 || y === 0 || x === size - 1 || y === size - 1;
    expect(artworkBox(paint((x, y) => (logo(x, y) ? ink : edge(x, y) ? grey : paper)), size, size)).toEqual({ ...box, margin: "#fafafa" });
    expect(artworkBox(paint((x, y) => [x * 2, y * 2, 0, 255]), size, size)).toBeNull();
  });

  it("el relleno de una plataforma no es el logo del comercio", () => {
    expect(isPlatformImage("https://x.com/cdn/assets/no-image-2048-a2addb12.gif?v=1", png(200, 200))).toBe(true);
    expect(isPlatformImage("https://x.com/files/mango-logo.svg", png(200, 200))).toBe(false);
    // Una copia ya guardada se reconoce por su nombre, que es el sha1 del contenido.
    expect(isPlatformCopy("https://fotos.cambio-uruguay.com/logos/nissi/63d21fce41cb8ee3.png")).toBe(true);
    expect(isPlatformCopy("https://fotos.cambio-uruguay.com/logos/mango/af874acd2e958fd5.png")).toBe(false);
    expect(isPlatformCopy(null)).toBe(false);
  });

  it("un ícono diminuto no se agranda: lo rechaza acceptLogo por su tamaño real", async () => {
    expect(await squareLogo(png(32, 32))).toBeNull();
  });
});

const NOW = new Date("2026-12-21T12:00:00Z");
const DAY = 86_400_000;
const record = (over: Partial<BrandLogoRecord>): BrandLogoRecord => ({
  brandId: "olapoke",
  name: "Ola Poke",
  status: "ok",
  url: "https://fotos.cambio-uruguay.com/logos/olapoke/a.jpg",
  source: "instagram",
  sourceUrl: null,
  inputs: inputsKey(input()),
  instagramSkipped: false,
  method: LOGO_METHOD,
  failures: 0,
  checkedAt: new Date(NOW.getTime() - DAY),
  ...over,
});

describe("cuándo se vuelve a buscar", () => {
  it("nunca vista antes que todo; un Instagram nuevo la adelanta; un logo bueno espera 90 días", () => {
    expect(dueRank(undefined, input(), NOW, true)).toBe(0);
    expect(dueRank(record({}), input({ instagram: ["nuevo"] }), NOW, true)).toBe(1);
    expect(dueRank(record({}), input(), NOW, true)).toBeNull();
    expect(dueRank(record({ checkedAt: new Date(NOW.getTime() - 91 * DAY) }), input(), NOW, true)).toBe(3);
  });

  it("con la clave de Instagram, vuelve a la marca que salió con el logo del sitio por no tenerla", () => {
    const fromSite = record({ source: "website", instagramSkipped: true, inputs: inputsKey(input({ instagram: ["olapoke.uy"] })) });
    expect(dueRank(fromSite, input({ instagram: ["olapoke.uy"] }), NOW, true)).toBe(2);
    expect(dueRank(fromSite, input({ instagram: ["olapoke.uy"] }), NOW, false)).toBeNull();
  });

  it("una falla espera 1, 3 y 14 días; y no borra el logo bueno que había", () => {
    expect(dueRank(record({ status: "error", failures: 1, checkedAt: new Date(NOW.getTime() - 2 * DAY) }), input(), NOW, true)).toBe(2);
    expect(dueRank(record({ status: "error", failures: 2, checkedAt: new Date(NOW.getTime() - 2 * DAY) }), input(), NOW, true)).toBeNull();
    const kept = nextRecord(input(), { status: "error", url: null, source: null, sourceUrl: null, instagramSkipped: true, notes: [] }, record({}), NOW);
    expect(kept).toMatchObject({ status: "ok", url: record({}).url, failures: 1 });
  });

  it("lo mirado con una búsqueda vieja vuelve una vez, menos la foto de Instagram ya encontrada", () => {
    expect(dueRank(record({ method: 1, status: "none", source: null }), input(), NOW, true)).toBe(1);
    expect(dueRank(record({ method: undefined, source: "tengui" }), input(), NOW, true)).toBe(3);
    expect(dueRank(record({ method: 1 }), input(), NOW, true)).toBeNull();
    const none = { status: "none", url: null, source: null, sourceUrl: null, instagramSkipped: false, notes: [] } as const;
    expect(nextRecord(input(), { ...none, notes: [] }, record({ method: 1, source: "tengui" }), NOW)).toMatchObject({ status: "ok", method: LOGO_METHOD });
  });

  it("las de más locales primero dentro de la misma urgencia, y sin tope van todas", () => {
    const a = input({ brandId: "a", locations: 1 });
    const b = input({ brandId: "b", locations: 9 });
    expect(pickDue([b, a], new Map(), NOW, true, 1).map((i) => i.brandId)).toEqual(["b"]);
    expect(pickDue([b, a], new Map(), NOW, true)).toHaveLength(2);
  });

  it("la corrida guarda primero lo que se resuelve sin buscar y después el resto, todas", async () => {
    const saved: BrandLogoRecord[] = [];
    const summary = await runLogos({
      inputs: [input({ brandId: "sin-nada", name: "Zeta Uno" }), input({ brandId: "tengui", tenguiLogo: "https://x.dev/l.jpg" })],
      records: new Map(),
      deps: deps({ instagram: igClient({}), bytes: { "https://x.dev/l.jpg": jpeg(200, 200) } }),
      save: async (r) => {
        saved.push(r);
      },
      now: () => NOW,
    });
    // «sin-nada» se anota como pendiente apenas falta sólo buscarla: un corte no repite la primera pasada.
    expect(saved.map((r) => `${r.brandId}:${!!r.pendingSearch}`).sort()).toEqual(["sin-nada:false", "sin-nada:true", "tengui:false"]);
    expect(saved.at(-1)).toMatchObject({ brandId: "sin-nada", pendingSearch: false });
    expect(summary).toMatchObject({ due: 2, checked: 2, ok: 1, none: 1, searched: 1 });
  });

  it("una marca que quedó por buscar va directo a la búsqueda, sin releer su sitio", async () => {
    const one = input({ brandId: "p", name: "Zeta Dos" });
    const pending = record({ brandId: "p", status: "none", source: null, url: null, inputs: inputsKey(one), pendingSearch: true });
    expect(dueRank(pending, one, NOW, true)).toBe(2);
    expect(dueRank(pending, one, NOW, false)).toBeNull();
    const ig = igClient({});
    let sites = 0;
    await runLogos({
      inputs: [one],
      records: new Map([["p", pending]]),
      deps: deps({ instagram: ig, readSite: async () => (sites++, null) }),
      save: async () => {},
      now: () => NOW,
    });
    expect(sites).toBe(0);
    expect(ig.calls[0]).toBe("search:Zeta Dos");
  });

  it("los WebP guardados se reencuadran una vez desde la copia propia, y el vacío vuelve a la cola", async () => {
    const base = "https://fotos.cambio-uruguay.com/logos/";
    const webp = (brandId: string) => record({ brandId, source: "tengui", url: `${base}${brandId}/a.webp` });
    const records = new Map(["blanco", "vacio", "opaco", "caido"].map((id) => [id, webp(id)]));
    records.set("jpg", record({ brandId: "jpg" }));
    const stored = deps({
      bytes: { [`${base}blanco/a.webp`]: WHITE_WEBP, [`${base}vacio/a.webp`]: BLANK_WEBP, [`${base}opaco/a.webp`]: OPAQUE_WEBP },
    });
    const saved: string[] = [];
    const run = () => reframeStored(records, stored, async (r) => void saved.push(r.brandId));
    expect(await run()).toEqual({ reviewed: 3, reframed: 1, blank: 1, failed: 1 });
    expect(records.get("blanco")!.url).toMatch(/\/logos\/blanco\/[0-9a-f]{16}\.png$/);
    expect(records.get("opaco")).toMatchObject({ url: `${base}opaco/a.webp`, framed: true });
    expect(dueRank(records.get("vacio"), input({ brandId: "vacio" }), NOW, true)).toBe(1);
    // La segunda vez sólo queda la que no se pudo bajar.
    expect(await run()).toEqual({ reviewed: 0, reframed: 0, blank: 0, failed: 1 });
    expect(saved).toHaveLength(3);
  });

  it("un relleno de plataforma guardado vuelve a la cola aunque ya estuviera encuadrado", async () => {
    const url = "https://fotos.cambio-uruguay.com/logos/nissi/63d21fce41cb8ee3.png";
    const brand = input({ brandId: "nissi" });
    const good = nextRecord(brand, { status: "ok", url, source: "website", sourceUrl: "https://nissi.uy/", instagramSkipped: false, notes: [] }, undefined, NOW);
    const records = new Map([["nissi", good]]);
    expect(dueRank(good, brand, NOW, true)).toBeNull();
    expect(await reframeStored(records, deps({ bytes: { [url]: png(200, 200) } }), async () => {})).toMatchObject({ blank: 1, failed: 0 });
    expect(records.get("nissi")).toMatchObject({ status: "none", url: null });
    expect(dueRank(records.get("nissi"), brand, NOW, true)).toBe(1);
  });

  it("una marca que revienta queda en error y no corta la corrida; varias seguidas, sí", async () => {
    const brands = Array.from({ length: 8 }, (_, i) => input({ brandId: `m${i}`, tenguiLogo: `https://x.dev/${i}.jpg` }));
    const bytes = Object.fromEntries(brands.map((_, i) => [`https://x.dev/${i}.jpg`, jpeg(200, 200)]));
    const run = (put: (name: string) => Promise<void>) => {
      const saved = new Map<string, BrandLogoRecord>();
      return runLogos({
        inputs: brands,
        records: new Map(),
        deps: { ...deps({ bytes }), put },
        save: async (r) => void saved.set(r.brandId, r),
        now: () => NOW,
      }).then((summary) => ({ summary, saved }));
    };
    let calls = 0;
    const { summary, saved } = await run(async () => {
      if (++calls === 2) throw new Error("b2 upload: auth_token_limit");
    });
    expect(summary).toMatchObject({ checked: 8, ok: 7, error: 1 });
    expect([...saved.values()].filter((r) => r.status === "error")).toHaveLength(1);
    // B2 caído: seguir sólo marcaría en error a todas las que faltan.
    await expect(
      run(async () => {
        throw new Error("b2 caído");
      })
    ).rejects.toThrow("b2 caído");
  });
});
