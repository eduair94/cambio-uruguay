// ¿El whatsapp_phone del JSON coincide con lo que revela el clic? Mide y decide si hace falta navegador.
// Uso: node scripts/oneoff/ic_compare.mjs <n>
import fs from "node:fs";
import puppeteer from "puppeteer";
import dotenv from "dotenv";
dotenv.config();

const N = Number(process.argv[2] || 6);
const CHROME = "/usr/bin/google-chrome-stable";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/117.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const jar = JSON.parse(fs.readFileSync("/root/cambio-uruguay/infocasas-cookies.json", "utf8"));
const cookie = jar.map(c => `${c.name}=${c.value}`).join("; ");

const norm = raw => {
  if (!raw) return null;
  let d = String(raw).replace(/\D/g, "");
  if (d.startsWith("00598")) d = d.slice(2);
  if (d.startsWith("598")) d = d.slice(3);
  if (d.startsWith("0")) d = d.slice(1);
  return /^(?:9[1-9]\d{6}|[24]\d{7})$/.test(d) ? `+598${d}` : null;
};

import mongoose from "mongoose";
const conn = mongoose.createConnection(process.env.APP_MONGO_URI, { maxPoolSize: 3 });
await conn.asPromise();
const docs = await conn.db.collection("rentallistings")
  .find({ "offers.source": "infocasas" }, { projection: { _id: 0, offers: 1 } }).limit(N * 3).toArray();
await conn.close();
const targets = [];
for (const d of docs) for (const o of d.offers || []) if (o.source === "infocasas" && o.url) targets.push(o.url);
const urls = targets.slice(0, N);

const [user, ...rest] = String(process.env.AUTOS_PROXY_AUTH || "").split(":");
const dec = s => { try { return decodeURIComponent(s); } catch { return s; } };
const entry = String(process.env.AUTOS_PROXY_LIST || "").split(",")[0].trim();

const browser = await puppeteer.launch({
  headless: "new", executablePath: CHROME,
  args: [`--user-agent=${UA}`, "--no-sandbox", "--disable-dev-shm-usage", "--no-zygote", "--disable-gpu", "--lang=es-UY", "--disable-blink-features=AutomationControlled", ...(entry ? [`--proxy-server=http://${entry}`] : [])],
});
const page = await browser.newPage();
await page.setUserAgent(UA);
if (user) await page.authenticate({ username: dec(user), password: dec(rest.join(":")) });
await page.setCookie(...jar.filter(c => /infocasas\.com\.uy$/i.test(c.domain)).map(c => ({
  name: c.name, value: c.value, domain: c.domain, path: c.path || "/", secure: c.secure !== false, httpOnly: !!c.httpOnly,
  sameSite: c.sameSite === "no_restriction" ? "None" : c.sameSite === "strict" ? "Strict" : "Lax",
})));

for (const [i, url] of urls.entries()) {
  const id = url.split("/").pop();
  let jsonPhone = null, jsonHasWa = null;
  try {
    const res = await fetch(url, { headers: { cookie, "user-agent": UA } });
    const html = await res.text();
    const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    const props = m ? JSON.parse(m[1]).props?.pageProps ?? {} : {};
    const owner = JSON.stringify(props).match(/"owner":\{[^}]*\}/);
    if (owner) {
      jsonPhone = norm((owner[0].match(/"whatsapp_phone":"([^"]*)"/) || [])[1]);
      jsonHasWa = /"has_whatsapp":true/.test(owner[0]);
    }
  } catch (e) { jsonPhone = "ERR"; }

  let click = null;
  page.removeAllListeners("request");
  page.on("request", r => { const u = r.url(); if (/wa\.me\//.test(u)) click = norm(u.replace(/^.*wa\.me\//, "").replace(/\?.*$/, "")); });
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 40000 });
    await sleep(1800);
    await page.evaluate(() => {
      const el = [...document.querySelectorAll("button, a")].find(e => /^whatsapp$/i.test((e.textContent || "").trim()));
      el?.click();
    }).catch(() => {});
    await sleep(2500);
  } catch (e) { click = "ERR"; }
  console.log(`${i + 1}/${urls.length} ${id} json=${jsonPhone} hasWa=${jsonHasWa} click=${click} ${jsonPhone === click ? "IGUAL" : "DISTINTO"}`);
}
await browser.close();
