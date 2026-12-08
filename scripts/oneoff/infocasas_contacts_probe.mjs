// Probe: qué hace InfoCasas con la sesión iniciada al tocar Llamar / Whatsapp.
// Corre en el VPS (Chrome del sistema, proxy de autos, cookies en infocasas-cookies.json).
// Uso: node scripts/oneoff/infocasas_contacts_probe.mjs <url> [...]
import fs from "node:fs";
import puppeteer from "puppeteer";
import dotenv from "dotenv";

dotenv.config();

const CHROME = process.env.IC_PROBE_CHROME || "/usr/bin/google-chrome-stable";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36";
const ROOT = "/root/cambio-uruguay";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const dec = s => { try { return decodeURIComponent(s); } catch { return s; } };
const urls = process.argv.slice(2);
if (!urls.length) throw new Error("pasá al menos una URL");

const cookies = JSON.parse(fs.readFileSync(`${ROOT}/infocasas-cookies.json`, "utf8"))
  .filter(c => /infocasas\.com\.uy$/i.test(c.domain) && c.name && c.value)
  .map(c => ({
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path || "/",
    secure: c.secure !== false,
    httpOnly: !!c.httpOnly,
    sameSite: c.sameSite === "no_restriction" ? "None" : c.sameSite === "strict" ? "Strict" : "Lax",
  }));

const entry = String(process.env.AUTOS_PROXY_LIST || "").split(",")[0].trim();
const [user, ...rest] = String(process.env.AUTOS_PROXY_AUTH || "").split(":");
const proxy = entry ? `http://${entry}` : "";

const browser = await puppeteer.launch({
  headless: "new",
  executablePath: CHROME,
  args: [
    `--user-agent=${UA}`,
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--no-zygote",
    "--disable-gpu",
    "--lang=es-UY",
    "--disable-blink-features=AutomationControlled",
    ...(proxy ? [`--proxy-server=${proxy}`] : []),
  ],
});

try {
  const page = await browser.newPage();
  await page.setUserAgent(UA);
  await page.setExtraHTTPHeaders({ "accept-language": "es-UY,es-ES;q=0.9" });
  if (user) await page.authenticate({ username: dec(user), password: dec(rest.join(":")) });
  if (!process.argv.includes("--anon")) await page.setCookie(...cookies);

  const hits = [];
  page.on("request", r => {
    const u = r.url();
    if (/contact|telefon|phone|whatsapp|wa\.me|llamar|lead/i.test(u)) hits.push({ m: r.method(), u, body: r.postData()?.slice(0, 300) });
  });
  page.on("response", async r => {
    const u = r.url();
    if (!/contact|telefon|phone|whatsapp|llamar|lead/i.test(u)) return;
    let t = "";
    try {
      t = (await r.text()).slice(0, 600);
    } catch {}
    hits.push({ status: r.status(), u, body: t.replace(/\s+/g, " ") });
  });

  for (const url of urls) {
    hits.length = 0;
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await sleep(2500);
    const state = await page.evaluate(() => {
      const text = document.body.innerText;
      return {
        loginHint: /Ingresar|Iniciar sesi[oó]n/i.test(text) ? "anon" : "logged?",
        buttons: [...document.querySelectorAll("button, a")].map(e => (e.textContent || "").trim()).filter(t => /llamar|whatsapp|contactar|ver tel/i.test(t)).slice(0, 8),
        contactCard: !!document.querySelector("[class*=contact], [data-testid*=contact]"),
      };
    });
    console.log("\n==", url, JSON.stringify(state));

    for (const label of ["Llamar", "Whatsapp"]) {
      const found = await page.evaluate(l => {
        const el = [...document.querySelectorAll("button, a")].find(e => new RegExp(`^${l}$`, "i").test((e.textContent || "").trim()));
        if (!el) return false;
        el.click();
        return true;
      }, label);
      if (!found) {
        console.log(` [${label}] no hay botón`);
        continue;
      }
      await sleep(2500);
      const after = await page.evaluate(() => document.body.innerText.slice(-700).replace(/\s+/g, " ")).catch(e => "EVAL " + e.message.slice(0, 40));
      console.log(` [${label}] hits=${hits.length} tail=${String(after).slice(-260)}`);
      for (const hit of hits) console.log("   ", JSON.stringify(hit).slice(0, 500));
      hits.length = 0;
    }
    for (const hit of hits) console.log("   ", JSON.stringify(hit).slice(0, 600));
  }
} finally {
  await browser.close();
}
