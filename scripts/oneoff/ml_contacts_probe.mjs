// Probe: ¿aguanta Mercado Libre 30 lecturas de teléfono con la sesión del dueño?
// Corre en el VPS (necesita ml-cookies.json, proxy y Chrome). NO escribe en Mongo.
// Uso: node scripts/oneoff/ml_contacts_probe.mjs [--n=30] [--gap=2000] [--noproxy]
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer";
import dotenv from "dotenv";

dotenv.config();

const args = new Map(
  process.argv.slice(2).map(a => {
    const [k, v = "true"] = a.replace(/^--/, "").split("=");
    return [k, v];
  })
);
const N = Number(args.get("n") || 30);
const GAP = Number(args.get("gap") || 2000);
const USE_PROXY = !args.has("noproxy");
const ROOT = "/root/cambio-uruguay";
const OUT = path.join(ROOT, ".scratch/data/ml-probe.json");
// El VPS es CentOS 7 (glibc 2.17): los Chrome de puppeteer no arrancan. Va el Chrome 117 del sistema.
const CHROME = process.env.ML_PROBE_CHROME || "/usr/bin/google-chrome-stable";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36";

const cookies = JSON.parse(fs.readFileSync(path.join(ROOT, "ml-cookies.json"), "utf8")).map(c => ({
  name: c.name,
  value: c.value,
  domain: c.domain,
  path: c.path || "/",
  secure: !!c.secure,
  httpOnly: !!c.httpOnly,
  sameSite: c.sameSite === "no_restriction" ? "None" : c.sameSite === "strict" ? "Strict" : "Lax",
}));

function proxyConfig() {
  if (!USE_PROXY) return null;
  const list = String(process.env.AUTOS_PROXY_LIST || "").split(",").map(s => s.trim()).filter(Boolean);
  const fixed = String(process.env.AUTOS_PROXY_URL || "").trim();
  const entry = list[0] || fixed.replace(/^https?:\/\//, "");
  if (!entry) return null;
  const [user, ...rest] = String(process.env.AUTOS_PROXY_AUTH || "").split(":");
  return { server: `http://${entry}`, username: user || undefined, password: rest.join(":") || undefined, label: entry };
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function listPermalinks(count) {
  const base = "http://127.0.0.1:9656/mercadolibre/search";
  const seen = new Set();
  const out = [];
  for (const [i, seller] of ["private_seller", ""].entries()) {
    for (let offset = 0; offset < 200 && out.length < count; offset += 20) {
      const qs = new URLSearchParams({
        country: "UY",
        q: "auto",
        category: "MLU1744",
        ITEM_CONDITION: "2230581",
        raw: "true",
        limit: "20",
        offset: String(offset + i * 20),
        ...(seller ? { seller_type: seller } : {}),
      });
      const j = await fetch(`${base}?${qs}`, { signal: AbortSignal.timeout(25000) }).then(r => r.json()).catch(() => null);
      for (const c of j?.components || []) {
        const params = c?.polycard?.metadata?.url_params;
        if (!params) continue;
        const link = new URLSearchParams(params.replace(/^\?/, "")).get("permalink");
        const id = c?.polycard?.metadata?.id;
        if (!link || !id || seen.has(id)) continue;
        seen.add(id);
        out.push({ id, link });
        if (out.length >= count) break;
      }
    }
  }
  return out;
}

async function main() {
  const proxy = proxyConfig();
  const targets = await listPermalinks(N);
  if (!targets.length) throw new Error("sin avisos: el puente no respondió");

  const dir = args.get("profile") || "/root/.ml-probe-profile";
  fs.mkdirSync(dir, { recursive: true });
  const browser = await puppeteer.launch({
    headless: "new",
    executablePath: CHROME,
    userDataDir: dir,
    defaultViewport: { width: 1366, height: 900 },
    args: [
      `--user-agent=${UA}`,
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--no-zygote",
      "--disable-gpu",
      "--lang=es-UY",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-blink-features=AutomationControlled",
      ...(proxy ? [`--proxy-server=${proxy.server}`] : []),
    ],
  });

  const rows = [];
  try {
    let page = await browser.newPage();
    await page.setUserAgent(UA);
    await page.setExtraHTTPHeaders({ "accept-language": "es-UY,es;q=0.9" });
    if (proxy?.username) {
      await page.authenticate({ username: proxy.username, password: proxy.password || "" });
    }
    await page.setCookie(...cookies);

    for (const [index, target] of targets.entries()) {
      if (page.isClosed()) {
        page = await browser.newPage();
        await page.setUserAgent(UA);
        await page.setExtraHTTPHeaders({ "accept-language": "es-UY,es;q=0.9" });
        if (proxy?.username) await page.authenticate({ username: proxy.username, password: proxy.password || "" });
        await page.setCookie(...cookies);
      }
      const started = Date.now();
      const row = { id: target.id, outcome: "error", ms: 0, wallMs: 0, login: null, target: null, note: null };
      const captured = [];
      const onResponse = async res => {
        if (!/contact-info\/whatsapp/.test(res.url())) return;
        const body = await res.text().catch(() => "");
        captured.push({ status: res.status(), body });
      };
      page.on("response", onResponse);
      try {
        await page.goto(target.link, { waitUntil: "domcontentloaded", timeout: 45000 });
        if (/captcha\/wall/.test(page.url())) {
          const wallStart = Date.now();
          row.outcome = "wall";
          for (let i = 0; i < 24; i++) {
            await sleep(500);
            if (!/captcha\/wall/.test(page.url())) break;
          }
          row.wallMs = Date.now() - wallStart;
          if (/captcha\/wall/.test(page.url())) {
            row.outcome = "wall-stuck";
            throw new Error("muro no se abrió");
          }
        }
        await sleep(1200);
        const info = await page.evaluate(() => {
          const html = document.documentElement.innerHTML;
          return {
            guest: /"isGuest":true/.test(html),
            hasWa: [...document.querySelectorAll("button")].some(b => /whatsapp/i.test(b.textContent || "")),
            hasPhone: [...document.querySelectorAll("a.ui-pdp-media__action")].some(a => /tel[eé]fono/i.test(a.textContent || "")),
          };
        });
        row.login = info.guest ? "anon" : "logged";
        if (info.guest) row.outcome = "logged-out";

        if (info.hasWa) {
          await page.evaluate(() => {
            const b = [...document.querySelectorAll("button")].find(e => /whatsapp/i.test(e.textContent || ""));
            b?.click();
          });
          for (let i = 0; i < 20 && !captured.length; i++) await sleep(250);
          const hit = captured.find(c => c.status === 200);
          const json = hit ? (() => { try { return JSON.parse(hit.body); } catch { return null; } })() : null;
          if (json?.success && json?.whatsapp?.target) {
            row.outcome = row.outcome === "wall" ? "wall+ok" : "ok";
            row.target = json.whatsapp.target.replace(/\?.*/, "").replace(/^https?:\/\/[^/]+\//, "");
          } else {
            row.outcome = row.outcome === "wall" ? "wall+empty" : "empty";
            row.note = json ? JSON.stringify(json).slice(0, 120) : `sin respuesta (${captured.length})`;
          }
        } else if (info.hasPhone) {
          row.outcome = row.outcome === "wall" ? "wall+phone-modal" : "phone-modal";
        } else {
          row.outcome = row.outcome === "wall" ? "wall+no-button" : "no-button";
        }
      } catch (error) {
        row.note = String(error?.message || error).slice(0, 160);
        if (row.outcome === "error") row.outcome = "error";
      } finally {
        page.off("response", onResponse);
        for (const extra of await browser.pages()) if (extra !== page) await extra.close().catch(() => {});
        row.ms = Date.now() - started;
        rows.push(row);
        console.log(`${index + 1}/${targets.length} ${row.id} ${row.outcome} ${row.ms}ms${row.note ? " " + row.note : ""}`);
      }
      await sleep(GAP);
    }
  } finally {
    await browser.close();
  }

  const count = {};
  for (const r of rows) count[r.outcome] = (count[r.outcome] || 0) + 1;
  const summary = {
    at: new Date().toISOString(),
    proxy: proxy?.label || "ninguno",
    n: rows.length,
    count,
    avgMs: Math.round(rows.reduce((a, r) => a + r.ms, 0) / rows.length),
    numbers: rows.filter(r => r.target).length,
    rows,
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(summary, null, 2));
  console.log("\nRESUMEN", JSON.stringify({ proxy: summary.proxy, n: summary.n, count, avgMs: summary.avgMs, numbers: summary.numbers }));
}

main().catch(e => {
  console.error("FALLO", e?.message || e);
  process.exit(1);
});
