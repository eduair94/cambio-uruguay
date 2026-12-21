import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { readOfficialSite, readSiteMeta, robotsAllows, type Fetcher } from "../../classes/bankosbrands/site";
import { BankosBrandInfoModel } from "../../classes/models/BankosBrandInfo";

const HOME = `<!doctype html><html><head>
<title>La Pasiva | Hamburguesas</title>
<meta property="og:site_name" content="La Pasiva">
<meta property="og:image" content="/img/og.jpg">
<meta name="twitter:image" content="http://insecure.example/x.jpg">
<meta property="og:description" content="Hamburguesas desde 1986. Llamanos al 2600 1234.">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[
  {"@type":"WebSite","name":"La Pasiva"},
  {"@type":"Restaurant","name":"La Pasiva","image":["https://cdn.lapasiva.com.uy/a.jpg",{"url":"https://cdn.lapasiva.com.uy/b.jpg"}],
   "telephone":"+598 2600 1234","description":"Cadena de hamburguesas de Montevideo.",
   "address":{"@type":"PostalAddress","streetAddress":"Av. Brasil 2500","addressLocality":"Montevideo","addressCountry":"UY"},
   "sameAs":["https://www.instagram.com/lapasivauy/","https://facebook.com/lapasiva"]}
]}</script>
</head><body><a href="https://www.instagram.com/lapasivauy/">IG</a></body></html>`;

describe("robotsAllows", () => {
  it("honours the longest matching rule for our agent, then *", () => {
    expect(robotsAllows("User-agent: *\nDisallow: /", "/")).toBe(false);
    expect(robotsAllows("User-agent: *\nDisallow: /admin", "/")).toBe(true);
    expect(robotsAllows("User-agent: *\nDisallow: /\n\nUser-agent: CambioUruguayBot\nAllow: /", "/")).toBe(true);
    expect(robotsAllows("User-agent: *\nDisallow:", "/")).toBe(true);
    expect(robotsAllows("", "/")).toBe(true);
  });
});

describe("readSiteMeta", () => {
  it("collects https images from JSON-LD and og tags, the address, and never the phone", () => {
    const meta = readSiteMeta(HOME, "https://lapasiva.com.uy/");
    expect(meta.images).toEqual([
      "https://cdn.lapasiva.com.uy/a.jpg",
      "https://cdn.lapasiva.com.uy/b.jpg",
      "https://lapasiva.com.uy/img/og.jpg",
    ]);
    expect(meta.address).toBe("Av. Brasil 2500, Montevideo");
    expect(meta.description).toBe("Cadena de hamburguesas de Montevideo.");
    expect(JSON.stringify(meta)).not.toMatch(/2600/);
    expect(meta.instagram).toEqual(["lapasivauy"]);
  });

  it("logo candidates: JSON-LD logo first, then the biggest declared icon; no SVG, no small favicon", () => {
    const html = `<head>
<link rel="icon" href="/favicon-32.png" sizes="32x32">
<link rel="icon" type="image/png" href="/icon-192.png" sizes="192x192">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="icon" href="/logo.svg" sizes="any">
<script type="application/ld+json">{"@type":"Store","name":"X","logo":{"url":"https://cdn.x.com.uy/logo.png"}}</script>
</head>`;
    expect(readSiteMeta(html, "https://x.com.uy/").logos).toEqual([
      "https://cdn.x.com.uy/logo.png",
      "https://x.com.uy/icon-192.png",
      "https://x.com.uy/apple-touch-icon.png",
    ]);
    expect(readSiteMeta(HOME, "https://lapasiva.com.uy/").logos).toEqual([]);
  });

  it("drops an address from another country", () => {
    const html = `<script type="application/ld+json">{"@type":"Store","name":"X","address":{"streetAddress":"Calle 1","addressCountry":"AR"}}</script>`;
    expect(readSiteMeta(html, "https://x.com/").address).toBeNull();
  });
});

describe("readOfficialSite", () => {
  const fetcherFor = (pages: Record<string, { status: number; body: string; finalUrl?: string }>): Fetcher => async (url) => {
    const page = pages[url];
    if (!page) return { status: 404, body: "", finalUrl: url, contentType: "text/html" };
    return { status: page.status, body: page.body, finalUrl: page.finalUrl ?? url, contentType: "text/html; charset=utf-8" };
  };

  it("reads images with attribution when robots allows and the title names the brand", async () => {
    const site = await readOfficialSite("https://lapasiva.com.uy/", "La Pasiva", false, fetcherFor({ "https://lapasiva.com.uy/": { status: 200, body: HOME } }));
    expect(site?.website).toBe("https://lapasiva.com.uy/");
    expect(site?.images.length).toBe(3);
    expect(site?.images[0]).toEqual({ url: "https://cdn.lapasiva.com.uy/a.jpg", sourceUrl: "https://lapasiva.com.uy/", sourceName: "La Pasiva" });
    expect(site?.instagram).toBe("https://www.instagram.com/lapasivauy/");
  });

  it("skips a site whose robots.txt disallows us", async () => {
    const site = await readOfficialSite(
      "https://lapasiva.com.uy/",
      "La Pasiva",
      true,
      fetcherFor({ "https://lapasiva.com.uy/robots.txt": { status: 200, body: "User-agent: *\nDisallow: /" }, "https://lapasiva.com.uy/": { status: 200, body: HOME } })
    );
    expect(site).toBeNull();
  });

  it("drops website and images when neither domain nor title match the brand", async () => {
    const site = await readOfficialSite("https://example.com.uy/", "Kinko", false, fetcherFor({ "https://example.com.uy/": { status: 200, body: HOME } }));
    expect(site).toBeNull();
  });

  it("drops a home page that redirects to another domain", async () => {
    const site = await readOfficialSite(
      "https://lapasiva.com.uy/",
      "La Pasiva",
      true,
      fetcherFor({ "https://lapasiva.com.uy/": { status: 200, body: HOME, finalUrl: "https://www.instagram.com/lapasivauy/" } })
    );
    expect(site).toBeNull();
  });
});

describe("bankosbrandinfos schema parity", () => {
  const appSrc = fs.readFileSync(path.join(__dirname, "..", "..", "app", "server", "models", "BankosBrandInfo.ts"), "utf8");
  const body = /new Schema(?:<[^>]+>)?\(\s*\{([\s\S]*?)\n  \},/.exec(appSrc)?.[1] ?? "";
  const appFields = [...body.matchAll(/^\s{4}(\w+):/gm)].map((m) => m[1]!);

  it("declares exactly the app's top-level fields and the same collection", () => {
    expect(Object.keys(BankosBrandInfoModel.schema.obj).sort()).toEqual(appFields.sort());
    expect(BankosBrandInfoModel.collection.name).toBe("bankosbrandinfos");
    expect(appSrc).toContain("'bankosbrandinfos'");
  });
});
