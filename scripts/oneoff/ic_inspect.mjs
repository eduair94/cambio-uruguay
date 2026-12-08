// Inspección puntual: ¿el teléfono de InfoCasas viaja en __NEXT_DATA__ y con o sin sesión?
// Uso: node scripts/oneoff/ic_inspect.mjs <url> [--anon]
import fs from "node:fs";
const url = process.argv[2];
const anon = process.argv.includes("--anon");
const jar = JSON.parse(fs.readFileSync("/root/cambio-uruguay/infocasas-cookies.json", "utf8"));
const cookie = jar.map(c => `${c.name}=${c.value}`).join("; ");
const headers = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/117.0.0.0 Safari/537.36" };
if (!anon) headers.cookie = cookie;
const res = await fetch(url, { headers });
const html = await res.text();
console.log("status", res.status, "bytes", html.length);
const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
if (!m) {
  console.log("sin __NEXT_DATA__");
  process.exit(0);
}
const data = JSON.parse(m[1]);
const props = data.props?.pageProps ?? {};
console.log("pageProps:", Object.keys(props).join(","));
const json = JSON.stringify(props);
for (const re of [/"owner":\{[^}]*\}/, /"subsidiaries":\[[^\]]{0,900}/, /"phone":"[^"]*"/g, /"whatsapp_phone":"[^"]*"/g, /"masked_phone":"[^"]*"/g, /"has_whatsapp":\w+/g]) {
  const found = json.match(re);
  console.log("\n", String(re), "→", found ? found.slice(0, 6) : "nada");
}
