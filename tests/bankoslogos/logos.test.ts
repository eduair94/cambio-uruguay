import { describe, expect, it } from "vitest";
import { buildLogoInputs, inputsKey } from "../../classes/bankoslogos/candidates";
import { acceptLogo, imageSize, isAnonymousInstagramPicture } from "../../classes/bankoslogos/image";
import {
  handleOf,
  hitMatchesBrand,
  pickUruguayan,
  profileSaysUruguay,
  searchCandidates,
  type InstagramClient,
  type InstagramProfile,
} from "../../classes/bankoslogos/instagram";
import { bucketFolder, domainMatchesBrand, resolveLogo, type ResolveDeps } from "../../classes/bankoslogos/resolve";
import { dueRank, nextRecord, pickDue, runLogos } from "../../classes/bankoslogos/run";
import type { BrandLogoRecord, LogoInput } from "../../classes/bankoslogos/types";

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

  it("de los homónimos se leen a lo sumo tres, el «.uy» primero", () => {
    const picked = searchCandidates(OLA_POKE_HITS, "Ola Poke");
    expect(picked).toHaveLength(3);
    expect(picked[0]!.username).toBe("olapoke.uy");
  });

  it("sólo vale la que dice Uruguay; sin ninguna, no hay logo", () => {
    const uy = profile({ username: "olapoke.uy", fullName: "Ola Poke", biography: "Bowls 🌺" });
    const cl = profile({ username: "olapoke.cl", fullName: "Ola Poke", biography: "Santiago, Chile", followerCount: 9000 });
    expect(pickUruguayan([cl, uy])?.username).toBe("olapoke.uy");
    expect(pickUruguayan([cl])).toBeNull();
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
  ...over,
});

function deps(over: Partial<ResolveDeps> & { bytes?: Record<string, Buffer> } = {}): ResolveDeps & { puts: string[] } {
  const puts: string[] = [];
  return {
    instagram: null,
    instagramBudget: { left: 10 },
    allowSearch: false,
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
    const result = await resolveLogo(input({ instagram: ["olapoke.uy"], tenguiLogo: "https://x.dev/l.png" }), d);
    expect(result).toMatchObject({ status: "ok", source: "instagram", sourceUrl: "https://www.instagram.com/olapoke.uy/" });
    expect(result.url).toMatch(/^https:\/\/fotos\.cambio-uruguay\.com\/logos\/olapoke\/[0-9a-f]{16}\.jpg$/);
    expect(d.puts).toHaveLength(1);
  });

  it("sin foto en Instagram pasa al sitio, y del sitio al logo de Tengui", async () => {
    const ig = igClient({ "olapoke.uy": profile({ username: "olapoke.uy", picture: ANONYMOUS }) });
    const site = { website: "https://olapoke.com.uy/", logos: ["https://olapoke.com.uy/apple-touch-icon.png"] };
    const withSite = await resolveLogo(
      input({ instagram: ["olapoke.uy"], websites: ["https://olapoke.com.uy/"] }),
      deps({ instagram: ig, readSite: async () => site, bytes: { "https://olapoke.com.uy/apple-touch-icon.png": png(180, 180) } })
    );
    expect(withSite).toMatchObject({ status: "ok", source: "website" });

    const onlyTengui = await resolveLogo(
      input({ websites: ["https://olapoke.com.uy/"], tenguiLogo: "https://x.dev/l.png" }),
      deps({ readSite: async () => ({ ...site, logos: [] }), bytes: { "https://x.dev/l.png": png(256, 256) } })
    );
    expect(onlyTengui).toMatchObject({ status: "ok", source: "tengui", instagramSkipped: false });
  });

  it("sin clave de Instagram usa el sitio y deja anotado que falta probar Instagram", async () => {
    const result = await resolveLogo(input({ instagram: ["olapoke.uy"], tenguiLogo: "https://x.dev/l.png" }), deps({ bytes: { "https://x.dev/l.png": png(256, 256) } }));
    expect(result).toMatchObject({ status: "ok", source: "tengui", instagramSkipped: true });
  });

  it("busca por nombre al final, y sólo se queda con la cuenta uruguaya", async () => {
    const ig = igClient(
      {
        "olapoke.uy": profile({ username: "olapoke.uy", fullName: "Ola Poke", biography: "Montevideo 🌺", picture: REAL_PIC }),
        "olapoke.py": profile({ username: "olapoke.py", fullName: "OLA POKE", biography: "Asunción" }),
      },
      OLA_POKE_HITS
    );
    const d = deps({ instagram: ig, allowSearch: true, bytes: { [REAL_PIC]: jpeg(640, 640) } });
    const result = await resolveLogo(input(), d);
    expect(result).toMatchObject({ status: "ok", source: "instagram", sourceUrl: "https://www.instagram.com/olapoke.uy/", searched: true });
    expect(ig.calls[0]).toBe("search:Ola Poke");
  });

  it("si ninguna dice Uruguay, sin logo; con la API caída, «error» para reintentar", async () => {
    const ig = igClient({ "olapoke.cl": profile({ username: "olapoke.cl", fullName: "Ola Poke", biography: "Chile" }) }, OLA_POKE_HITS);
    expect(await resolveLogo(input(), deps({ instagram: ig, allowSearch: true }))).toMatchObject({ status: "none", url: null });
    const down: InstagramClient = {
      profile: async () => {
        throw new Error("igapi /api/user/info 503");
      },
      search: async () => [],
    };
    expect(await resolveLogo(input({ instagram: ["olapoke.uy"] }), deps({ instagram: down }))).toMatchObject({ status: "error", instagramSkipped: true });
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
    const kept = nextRecord(input(), { status: "error", url: null, source: null, sourceUrl: null, instagramSkipped: true, searched: false, notes: [] }, record({}), NOW);
    expect(kept).toMatchObject({ status: "ok", url: record({}).url, failures: 1 });
  });

  it("las de más locales primero dentro de la misma urgencia, con tope por corrida", () => {
    const a = input({ brandId: "a", locations: 1 });
    const b = input({ brandId: "b", locations: 9 });
    expect(pickDue([b, a], new Map(), NOW, true, 1).map((i) => i.brandId)).toEqual(["b"]);
  });

  it("la corrida guarda cada marca y respeta el cupo de Instagram", async () => {
    const ig = igClient({});
    const saved: BrandLogoRecord[] = [];
    const summary = await runLogos({
      inputs: [input({ brandId: "a", instagram: ["a1"] }), input({ brandId: "b", instagram: ["b1"] }), input({ brandId: "c", instagram: ["c1"] })],
      records: new Map(),
      deps: { instagram: ig, fetchBytes: async () => null, readSite: async () => null, put: async () => {} },
      save: async (r) => {
        saved.push(r);
      },
      caps: { instagramCalls: 2, searches: 0 },
      now: () => NOW,
    });
    expect(saved).toHaveLength(3);
    expect(summary.instagramCalls).toBe(2);
    expect(saved[2]).toMatchObject({ status: "none", instagramSkipped: true });
  });
});
