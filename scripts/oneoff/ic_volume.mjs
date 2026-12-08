// Volumen: ¿cuántos teléfonos revela InfoCasas con la sesión antes de trabarse?
// Uso: node scripts/oneoff/ic_volume.mjs <n>   (escribe .scratch/data/ic-volume.json)
import fs from "node:fs";
import puppeteer from "puppeteer";
import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

const N = Number(process.argv[2] || 20);
const CHROME = "/usr/bin/google-chrome-stable";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/117.0.0.0 Safari/537.36";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = raw => {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("00598")) d = d.slice(2);
  if (d.startsWith("598")) d = d.slice(3);
  if (d.startsWith("0")) d = d.slice(1);
  return /^(?:9[1-9]\d{6}|[24]\d{7})$/.test(d) ? `+598${d}` : null;
};
const jar = JSON.parse(fs.readFileSync("/root/cambio-uruguay/infocasas-cookies.json", "utf8"));
const cookie = jar.map(c => `${c.name}=${c.value}`).join("; ");

const conn = mongoose.createConnection(process.env.APP_MONGO_URI, { maxPoolSize: 3 });
await conn.asPromise();
const docs = await conn.db.collection("rentallistings")
  .find({ "offers.source": "infocasas" }, { projection: { _id: 0, offers: 1 } })
  .sort({ lastSeen: -1 }).limit(N * 4).toArray();
await conn.close();
const urls = [];
for (const d of docs) for (const o of d.offers || []) if (o.source === "infocasas" && o.url) urls.push(o.url);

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
await page.setCookie(...jar.filter(c => /infocasas\.com\.uy$/i.test(c.domain) && c.name && c.value).map(c => ({
  name: c.name, value: c.value, domain: c.domain, path: c.path || "/", secure: c.secure !== false, httpOnly: !!c.httpOnly,
  sameSite: c.sameSite === "no_restriction" ? "None" : c.sameSite === "strict" ? "Strict" : "Lax",
})));

const rows = [];
for (const [i, url] of urls.slice(0, N).entries()) {
  let clickNumber = null;
  page.removeAllListeners("request");
  page.on("request", r => { const u = r.url(); if (/wa\.me\//.test(u)) clickNumber = norm(u.replace(/^.*wa\.me\//, "").replace(/\?.*$/, "")); });
  let outcome = "empty", text = "";
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await sleep(1500);
    const clicked = await page.evaluate(() => {
      const el = [...document.querySelectorAll("button, a")].find(e => /^llamar$/i.test((e.textContent || "").trim()));
      if (!el) return false;
      el.click();
      return true;
    }).catch(() => false);
    if (!clicked) outcome = "no-button";
    await sleep(1800);
    text = await page.evaluate(() => document.body.innerText.slice(-500)).catch(() => "");
    const m = text.match(/llam[aá] ahora[\s\S]{0,120}?(\+?598[\d\s]{6,15}|\b09\d[\d\s]{5,12})/i);
    const number = norm(m?.[1]);
    if (number) outcome = "ok";
    else if (!clickNumber) {
      // sin número por el botón: probar WhatsApp (navega a wa.me)
      await page.evaluate(() => {
        const el = [...document.querySelectorAll("button, a")].find(e => /^whatsapp$/i.test((e.textContent || "").trim()));
        el?.click();
      }).catch(() => {});
      await sleep(2000);
      if (clickNumber) outcome = "wa";
    }
    rows.push({ id: url.split("/").pop(), outcome, number: number || clickNumber, text: text.replace(/\s+/g, " ").slice(-160) });
  } catch (e) {
    rows.push({ id: url.split("/").pop(), outcome: "error", note: String(e.message).slice(0, 90) });
  }
  console.log(`${i + 1}/${Math.min(N, urls.length)} ${rows.at(-1).id} ${rows.at(-1).outcome} ${rows.at(-1).number || rows.at(-1).note || ""}`);
  await sleep(2000);
}
await browser.close();
const count = {};
for (const r of rows) count[r.outcome] = (count[r.outcome] || 0) + 1;
fs.mkdirSync("/root/cambio-uruguay/.scratch/data", { recursive: true });
fs.writeFileSync("/root/cambio-uruguay/.scratch/data/ic-volume.json", JSON.stringify({ at: new Date().toISOString(), proxy: entry, count, rows }, null, 2));
console.log("RESUMEN", JSON.stringify({ count, numbers: rows.filter(r => r.number).length }));
