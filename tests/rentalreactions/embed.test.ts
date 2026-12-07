import { describe, expect, it } from "vitest";
import { REACTION_CHANNELS, channelProblems } from "../../classes/rentalreactions/channels";
import { parseChannelEmbed, titleFromCaption } from "../../classes/rentalreactions/embed";

const page = (data: unknown): string =>
  `<html><script id="__FRONTITY_CONNECT_STATE__" type="application/json">${JSON.stringify({ source: { data: { "/embed/@bigchoripanesa": data } } })}</script></html>`;

describe("parseChannelEmbed", () => {
  it("reads id, caption, date from the id and the signed file", () => {
    const read = parseChannelEmbed(
      page({
        userInfo: { uniqueId: "bigchoripanesa", nickname: "Camilanesas" },
        videoList: [
          { id: "7714076339426331911", desc: "🏠 NUEVO SEGMENTO: ALQUILERES QUE SÍ | PARTE 1 ✨", playAddr: "https://v77.tiktokcdn.com/x/video.mp4?a=1" },
          { id: "7706693608862158101", desc: "Si ponemos todos $1 capaz llegamos 👀", playAddr: "javascript:alert(1)" },
          { id: "123", desc: "no es un id" },
          { id: "7712222094121094421", desc: "privado", privateItem: true },
        ],
      }),
      "bigchoripanesa",
    );
    expect(read.failure).toBeNull();
    expect(read.nickname).toBe("Camilanesas");
    expect(read.videos.map(video => video.id)).toEqual(["7714076339426331911", "7706693608862158101"]);
    expect(read.videos[0]).toMatchObject({
      url: "https://www.tiktok.com/@bigchoripanesa/video/7714076339426331911",
      playAddr: "https://v77.tiktokcdn.com/x/video.mp4?a=1",
    });
    expect(new Date(read.videos[0]!.createTime * 1000).toISOString().slice(0, 10)).toBe("2026-11-30");
    expect(read.videos[1]!.playAddr).toBeNull();
  });

  it("says why when there is nothing to read", () => {
    expect(parseChannelEmbed("<html></html>", "x").failure).toBe("sin estado en la página");
    expect(parseChannelEmbed(page({ pageName: "error" }), "bigchoripanesa").failure).toBe("la cuenta no existe");
  });
});

describe("titleFromCaption", () => {
  it("cuts the segment title at its part number, without emojis", () => {
    expect(
      titleFromCaption("🏠 SEGMENTO SUFRIMIENTO COLECTIVO: ALQUILERES EN MONTEVIDEO | PARTE 8 💀 Hoy sufrimos juntxs una vez más"),
    ).toBe("SEGMENTO SUFRIMIENTO COLECTIVO: ALQUILERES EN MONTEVIDEO | PARTE 8");
  });
  it("cuts at an emoji or the first sentence and never runs long", () => {
    expect(titleFromCaption("SEGMENTO SUFRIMIENTO COLECTIVO: versión alquileres 🏠 Hoy sufrimos juntxs. Mañana más.")).toBe(
      "SEGMENTO SUFRIMIENTO COLECTIVO: versión alquileres",
    );
    expect(titleFromCaption("SEGMENTO SUFRIMIENTO COLECTIVO: versión alquileres 2DA PARTE! 🏠 Hoy sufrimos")).toBe(
      "SEGMENTO SUFRIMIENTO COLECTIVO: versión alquileres 2DA PARTE!",
    );
    expect(titleFromCaption("Hoy vemos alquileres en Montevideo. Mañana más.")).toBe("Hoy vemos alquileres en Montevideo.");
    expect(titleFromCaption("a".repeat(300)).length).toBeLessThanOrEqual(110);
  });
});

describe("REACTION_CHANNELS", () => {
  it("is a registry with no problems", () => {
    expect(channelProblems()).toEqual([]);
  });
  it("picks only the rental segment of each channel", () => {
    const camila = REACTION_CHANNELS.find(channel => channel.id === "camilanesas")!;
    expect(camila.captionMatch.test("SEGMENTO SUFRIMIENTO COLECTIVO: ALQUILERES EN MONTEVIDEO | PARTE 8")).toBe(true);
    expect(camila.captionMatch.test("SEGMENTO SUFRIMIENTO COLECTIVO: versión alquileres")).toBe(true);
    expect(camila.captionMatch.test("Si ponemos todos $1 capaz llegamos")).toBe(false);
    const nick = REACTION_CHANNELS.find(channel => channel.id === "nickhunds")!;
    expect(nick.captionMatch.test("La sección más aclamada por la crítica. ALQUILERES DE MIERDA. #uruguay #Humor")).toBe(true);
    expect(nick.captionMatch.test("Volvemos con otro capítulo de \"VIVIR ES UN LUJO PERO NO PARA VOS\" #uruguay #Humor #alquiler")).toBe(true);
    expect(nick.captionMatch.test("cómo van a alquilar eso? dormís ahí y la llorona te pide que le reces")).toBe(true);
    expect(nick.captionMatch.test("dale, no podés ser mas sorora #amigas #fyp")).toBe(false);
  });
  it("flags broken entries", () => {
    expect(
      channelProblems([
        { ...REACTION_CHANNELS[0]!, id: "a" },
        { ...REACTION_CHANNELS[0]!, id: "dup", tiktok: "no válido" },
        { ...REACTION_CHANNELS[0]!, id: "dup" },
      ]),
    ).toEqual(["a: id inválido", "dup: usuario de TikTok inválido", "dup: id repetido"]);
  });
});
