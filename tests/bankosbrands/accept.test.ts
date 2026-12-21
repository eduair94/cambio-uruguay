import { describe, expect, it } from "vitest";
import { brandPrompt, instagramHandle, judgeReply, parseAnswer, SUMMARY_MAX, DESCRIPTION_MAX } from "../../classes/bankosbrands/accept";
import { capText, cleanProse, labelMatchesBrand, mentionsBrand } from "../../classes/bankosbrands/text";
import type { BrandCandidate } from "../../classes/bankosbrands/types";

const brand = (name: string, extra: Partial<BrandCandidate> = {}): BrandCandidate => ({
  brandId: "b1",
  name,
  categories: ["Gastronomía"],
  keywords: ["hamburguesas"],
  locations: 12,
  departments: ["Montevideo"],
  bankosInstagram: null,
  ...extra,
});

/** Una respuesta de Gemini con las fuentes ya resueltas, como la arma askGrounded. */
const reply = (answer: unknown, sources: Array<{ title: string; url: string }>) => ({
  text: typeof answer === "string" ? answer : "```json\n" + JSON.stringify(answer) + "\n```",
  sourceUris: sources.map((s) => s.url),
  chunks: sources.map((s) => ({ web: { title: s.title, uri: "https://vertexaisearch.cloud.google.com/x" } })),
  resolvedByChunk: sources.map((s) => s.url),
});

const good = {
  found: true,
  summary: "Hamburguesería con locales en Montevideo; hamburguesas, papas y milkshakes.",
  description: "Cadena uruguaya de hamburguesas. Tiene locales en Pocitos y Carrasco.",
  tags: ["Hamburguesas", "comida rápida", "hamburguesas"],
  website: "https://www.lapasiva.com.uy/menu",
  instagram: "https://www.instagram.com/lapasivauy/",
  confidence: "high",
};

describe("parseAnswer", () => {
  it("reads JSON inside code fences and surrounding prose", () => {
    expect(parseAnswer('Acá va:\n```json\n{"found": false, "confidence": "high"}\n```')?.found).toBe(false);
  });

  it("returns null for anything that is not a JSON object with a boolean found", () => {
    expect(parseAnswer("no encontré nada")).toBeNull();
    expect(parseAnswer("{found: true, summary: 'x'}")).toBeNull();
    expect(parseAnswer('{"found": "yes"}')).toBeNull();
    expect(parseAnswer('{"found": true, "summary": "x"')).toBeNull();
    expect(parseAnswer("")).toBeNull();
  });

  it("defaults an unknown confidence to low and drops non-string tags", () => {
    const parsed = parseAnswer('{"found": true, "summary": "x", "tags": ["a", 3, null], "confidence": "sure"}');
    expect(parsed?.confidence).toBe("low");
    expect(parsed?.tags).toEqual(["a"]);
  });
});

describe("judgeReply", () => {
  const sources = [
    { title: "lapasiva.com.uy", url: "https://www.lapasiva.com.uy/" },
    { title: "instagram.com", url: "https://www.instagram.com/lapasivauy/" },
  ];

  it("accepts a found, sourced answer that names the brand", () => {
    const verdict = judgeReply(brand("La Pasiva"), reply(good, sources));
    expect(verdict.status).toBe("ok");
    expect(verdict.summary).toBe(good.summary);
    expect(verdict.tags).toEqual(["hamburguesas", "comida rápida"]);
    expect(verdict.website).toBe("https://lapasiva.com.uy/");
    expect(verdict.websiteDomainMatches).toBe(true);
    expect(verdict.instagram).toBe("https://www.instagram.com/lapasivauy/");
    expect(verdict.sources.length).toBe(2);
  });

  it("empty grounding sources → not_found, even with a confident answer", () => {
    const verdict = judgeReply(brand("La Pasiva"), reply(good, []));
    expect(verdict.status).toBe("not_found");
    expect(verdict.summary).toBeNull();
  });

  it("found=false or low confidence → not_found", () => {
    expect(judgeReply(brand("La Pasiva"), reply({ ...good, found: false }, sources)).status).toBe("not_found");
    expect(judgeReply(brand("La Pasiva"), reply({ ...good, confidence: "low" }, sources)).status).toBe("not_found");
  });

  it("an unparseable reply is an error, not a summary", () => {
    const verdict = judgeReply(brand("La Pasiva"), reply("La Pasiva es una hamburguesería.", sources));
    expect(verdict.status).toBe("error");
    expect(verdict.summary).toBeNull();
  });

  it("rejects when neither the sources nor the answer name the brand", () => {
    const other = { ...good, summary: "Hamburguesería con locales en Montevideo.", description: "Cadena de comida rápida." };
    const verdict = judgeReply(brand("Kinko"), reply(other, [{ title: "tripadvisor.com", url: "https://www.tripadvisor.com/x" }]));
    expect(verdict.status).toBe("not_found");
  });

  it("accepts when only a source URL names the brand (accents stripped)", () => {
    const answer = { ...good, summary: "Panadería y confitería de barrio con productos caseros.", description: null, website: null, instagram: null };
    const verdict = judgeReply(brand("Panadería Ñandú"), reply(answer, [{ title: "guia.com.uy", url: "https://guia.com.uy/panaderia-nandu" }]));
    expect(verdict.status).toBe("ok");
  });

  it("drops a website that is not among the sources, or is a social/marketplace host", () => {
    const notCited = judgeReply(brand("La Pasiva"), reply({ ...good, website: "https://lapasiva.uy" }, sources));
    expect(notCited.website).toBeNull();
    const social = judgeReply(
      brand("La Pasiva"),
      reply({ ...good, website: "https://www.instagram.com/lapasivauy/" }, sources)
    );
    expect(social.website).toBeNull();
  });

  it("drops an Instagram that is a post, not cited, or another account", () => {
    expect(judgeReply(brand("La Pasiva"), reply({ ...good, instagram: "https://www.instagram.com/p/abc123/" }, sources)).instagram).toBeNull();
    expect(judgeReply(brand("La Pasiva"), reply({ ...good, instagram: "https://www.instagram.com/lapasiva.oficial/" }, sources)).instagram).toBeNull();
    const influencer = [...sources, { title: "instagram.com", url: "https://www.instagram.com/comidasmvd/" }];
    expect(judgeReply(brand("La Pasiva"), reply({ ...good, instagram: "https://www.instagram.com/comidasmvd/" }, influencer)).instagram).toBeNull();
  });

  it("caps the summary and description lengths", () => {
    const long = {
      ...good,
      summary: "Hamburguesería uruguaya La Pasiva, " + "con muchos locales y productos variados ".repeat(10),
      description: "La Pasiva es una cadena. " + "Ofrece hamburguesas y panchos en muchos barrios de la ciudad. ".repeat(20),
    };
    const verdict = judgeReply(brand("La Pasiva"), reply(long, sources));
    expect(verdict.status).toBe("ok");
    expect(verdict.summary!.length).toBeLessThanOrEqual(SUMMARY_MAX);
    expect(verdict.description!.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  });

  it("never keeps a sentence with a phone number", () => {
    const withPhone = { ...good, description: "Cadena de hamburguesas. Pedidos al 2600 1234. Abre todos los días." };
    const verdict = judgeReply(brand("La Pasiva"), reply(withPhone, sources));
    expect(verdict.description).not.toMatch(/2600/);
    expect(verdict.description).toContain("Abre todos los días.");
  });
});

describe("text helpers", () => {
  it("mentionsBrand matches whole names, compact domains and all distinctive words", () => {
    expect(mentionsBrand("Bienvenidos a LA PASIVA", "La Pasiva")).toBe(true);
    expect(mentionsBrand("https://lapasiva.com.uy/", "La Pasiva")).toBe(true);
    expect(mentionsBrand("pasivamente", "Pasiva")).toBe(false);
    expect(mentionsBrand("El Tío Rico", "Tio Rico")).toBe(true);
    expect(mentionsBrand("", "X")).toBe(false);
  });

  it("labelMatchesBrand ignores generic words", () => {
    expect(labelMatchesBrand("farmashop", "Farmashop")).toBe(true);
    expect(labelMatchesBrand("farmaciasuy", "Farmacia Pigalle")).toBe(false);
    expect(labelMatchesBrand("pigalle", "Farmacia Pigalle")).toBe(true);
  });

  it("capText never exceeds the cap", () => {
    for (const max of [20, 60, 140]) {
      expect(capText("palabra ".repeat(80), max).length).toBeLessThanOrEqual(max);
    }
    expect(capText("Corto.", 140)).toBe("Corto.");
  });

  it("cleanProse removes citation markers and markdown", () => {
    expect(cleanProse("**Heladería** artesanal [1][2].")).toBe("Heladería artesanal.");
  });

  it("cleanProse leaves no double period after a citation", () => {
    // La forma que llegaba de la búsqueda: el punto, la cita y otro punto.
    expect(cleanProse("Vende hamburguesas y postres. [1]. Tiene delivery. [2].")).toBe(
      "Vende hamburguesas y postres. Tiene delivery.",
    );
    expect(cleanProse("Ambiente acogedor..")).toBe("Ambiente acogedor.");
    expect(cleanProse("Y mucho más...")).toBe("Y mucho más...");
  });

  it("instagramHandle only reads profile URLs", () => {
    expect(instagramHandle("https://instagram.com/Foo.Bar/")).toBe("foo.bar");
    expect(instagramHandle("https://www.instagram.com/reel/xyz/")).toBeNull();
    expect(instagramHandle("@foo")).toBeNull();
  });

  it("the prompt tells the model not to invent", () => {
    const prompt = brandPrompt(brand("La Pasiva"));
    expect(prompt).toContain("found=false");
    expect(prompt).toContain("La Pasiva");
    expect(prompt).toContain("Montevideo");
  });
});
