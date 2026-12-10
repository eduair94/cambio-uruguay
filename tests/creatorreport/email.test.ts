import { describe, expect, it } from "vitest";
import { composeCreatorEmail, firstName } from "../../classes/creatorreport/email";
import { monthWindow } from "../../classes/creatorreport/month";
import type { CreatorMonthStats } from "../../classes/creatorreport/reports";
import { catalog } from "./fixtures";

const c = catalog();
const creator = c.creators[0];
const videos = c.videos.filter((v) => v.creatorId === "javier");

function stats(over: Partial<CreatorMonthStats> = {}): CreatorMonthStats {
  return {
    creatorId: "javier",
    window: monthWindow("2027-01")!,
    pages: [
      { path: "/inversiones-uruguay", viewsUy: 1234, videoIds: ["3pr3cvroY6s", "he3SyAROyxU"] },
      { path: "/tarjetas-de-debito-uruguay", viewsUy: 1, videoIds: ["3pr3cvroY6s"] },
    ],
    pageViewsUy: 1235,
    homeViewsUy: 5000,
    plays: { measured: true, partialSince: null, total: 9, byVideo: [{ videoId: "3pr3cvroY6s", title: "¿Débito o Crédito?", plays: 9 }] },
    clicks: { total: 4, byKind: [{ kind: "subscribe", count: 3 }, { kind: "channel", count: 1 }], kindsSince: null },
    ...over,
  };
}

describe("el correo del informe", () => {
  it("saluda por el nombre de pila", () => {
    expect(firstName("Javier Gutiérrez | El Lado Humano del Dinero")).toBe("Javier");
  });

  it("lleva el mes, los números tal cual y dónde están los videos", () => {
    const { subject, text, html } = composeCreatorEmail({ creator, videos, stats: stats() });
    expect(subject).toBe("Lo que Cambio Uruguay le mandó a tu canal en enero de 2027");
    expect(text).toContain("Hola, Javier.");
    expect(text).toContain("gracias");
    expect(text).toContain("Reproducciones en el sitio: 9");
    expect(text).toContain("Clics hacia YouTube: 4");
    expect(text).toContain("Vistas de las páginas con tus videos (desde Uruguay): 1.235");
    expect(text).toContain("Vistas de la portada (desde Uruguay): 5.000");
    expect(text).toContain("/inversiones-uruguay · 1.234 vistas");
    expect(text).toContain("/tarjetas-de-debito-uruguay · 1 vista");
    expect(text).toContain("«¿Prex o Gletir?»");
    expect(text).toContain("Botón «Suscribirme al canal»");
    expect(text).toContain("https://cambio-uruguay.com/inversiones-uruguay");
    expect(text).toContain("noreferrer");
    expect(text).toContain("Fuentes de tráfico");
    expect(text).toMatch(/publicás un video/);
    expect(html).toContain('lang="es"');
    expect(html).toContain("1.234");
  });

  it("lo que no se midió dice que no se midió, nunca un cero", () => {
    const { text } = composeCreatorEmail({
      creator,
      videos,
      stats: stats({
        window: monthWindow("2026-11")!,
        plays: { measured: false, partialSince: null, total: 0, byVideo: [] },
        clicks: { total: null, byKind: [], kindsSince: null },
        homeViewsUy: null,
      }),
    });
    expect(text).toContain("Reproducciones en el sitio: sin medir este mes");
    expect(text).toContain("Clics hacia YouTube: sin medir este mes");
    expect(text).toContain("desde el 10 de diciembre de 2026");
    expect(text).not.toContain("portada");
  });

  it("escapa los títulos en el HTML", () => {
    const { html } = composeCreatorEmail({
      creator,
      videos: [{ ...videos[0], title: "<b>hola</b>" }],
      stats: stats({ plays: { measured: true, partialSince: null, total: 1, byVideo: [{ videoId: "3pr3cvroY6s", title: "<b>hola</b>", plays: 1 }] } }),
    });
    expect(html).not.toContain("<b>hola</b>");
    expect(html).toContain("&lt;b&gt;hola&lt;/b&gt;");
  });
});
