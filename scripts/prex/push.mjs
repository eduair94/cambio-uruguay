// Empuja a la API las cotizaciones de Prex leídas desde la sesión móvil.
//
// Corre en el minipc de la casa (IP uruguaya) porque Prex bloquea los países
// donde están los proxies del VPS: el VPS ya no habla con Prex (PREX_PUSH=1) y
// este script es el único que lo hace. No ejecuta transferencias.
//
// Uso: node push.mjs            (Task Scheduler `PrexPush`, cada 30 minutos)
//      node push.mjs pausa [min] (deja libre la cuenta para el celular; 60 por defecto)
//      node push.mjs seguir      (levanta la pausa)
// Variables en prex-casa.env junto al script:
//   PREX_LOGIN_USER, PREX_LOGIN_PASSWORD  credenciales
//   PUSH_URL                              https://api.cambio-uruguay.com/rates/prex
//   API_ADMIN_TOKEN                       token de admin de la API
//   PREX_EMAIL_CODE_URL                   lector del buzón (fallback de autorización)
//   PREX_PHONE_GRACE_MIN                  pausa tras un login del celular (60)
//
// La cuenta es la del dueño, que también usa la app en el celular. Un login del
// celular revoca el refresh_token de este script; hasta el 2/12/2026 el script
// contestaba con un login propio en la corrida siguiente (5 min después), y ese
// login sacaba al celular: la app no se podía usar. Ahora un refresh rechazado
// se lee como "el dueño entró desde el celular" y el script no vuelve a iniciar
// sesión hasta que pasa la pausa. Un corte de red o un 5xx tampoco dispara un
// login: sólo se saltea la corrida.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const ENV_FILE = path.join(DIR, "prex-casa.env");
const TOKEN_FILE = path.join(DIR, "tokens.json");
const STATE_FILE = path.join(DIR, "state.json");
const LOG_FILE = path.join(DIR, "push.log");

for (const line of fs.existsSync(ENV_FILE) ? fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/) : []) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) process.env[m[1]] ??= m[2].replace(/^['"]|['"]$/g, "");
}

const GRACE_MIN = Number(process.env.PREX_PHONE_GRACE_MIN) > 0 ? Number(process.env.PREX_PHONE_GRACE_MIN) : 60;

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) || {};
  } catch {
    return {};
  }
}

function pauseFor(minutes, reason) {
  const until = new Date(Date.now() + minutes * 60_000).toISOString();
  fs.writeFileSync(STATE_FILE, JSON.stringify({ pausedUntil: until, reason }));
  return until;
}

const API_UY = "https://app-api.prexcard.com";
const API_AR = "https://api.prexcard.com.ar";
const DEVICE = "dd600187f3582fa7";
const UA = "Dalvik/2.1.0 (Linux; U; Android 11; M2102J20SG Build/RKQ1.200826.002)";
// Claves AES de las respuestas, horneadas en el APK (KEYS_AR_PROD / KEYS_PROD).
const AES_AR = "d8fb637570cc0e85e07441b4ec99d0abc51b90c0f5df2b1e15556e87f2382b0e7d63cf5d6a51a219e376b111bc65a61a62ca0acc9a99fada7b92c6c7349f80414180e40ee3b0dc096e1e5366fc9d627ac7820bd5fe7700b1fb6ab3e3235dab92a9a3503baf126a45bc2b867ebea9973500a944efb009455024f7db8f3ed33be9a58c0a331ee419e563c12c28841a06912fde67d2fdf9c0ba86cc06ed2f8150f197659bb4ebb647726b6d260f0c88d2781ae66d09e16a93268d21c3c67ca0cf971ad8e6c81103dcb5895aba13b00af1a21eaa625c140fdd5d45d13899e5e69acf67c34392a76d9771031ae8ed32518972eadcb9b431b6fd700cb4ada3315f356d";
const AES_UY = "bb136e3e5c930a82a86cf81dec3531bb2cb5eee742847c3237a5c0ee7f52b0ad0a6b6552a9a90ac9c077e5d37f0005b7e974010422b52d6af035b08ffc3ad2640a46a98f9d8a56679b44813ccf352af8e9e69400e53ffbe26d85f590f73b88c46adaaa219cdccd502d98bc1b106750d6d38e807ffe6a38cbd9f80a492c7da7fc9753df972f99d22b730d0001591afbf167d40eb2d7fb160b0ffa18aecfa3d1dca8e3c34729a4ec6622ee6242844190444ed5a967f41f08c1251af7bb30f7b4be1e276819162094b61873faed119aaf823042cc171db484d5504161e0fcd1d8c85bd758f5deffe5b6cf1c63f88429ce5ad127e55d7f4c66424c5ad611c09210e2";

const headers = (token) => ({
  "User-Agent": UA,
  "Content-Type": "application/json",
  Accept: "application/json",
  "Application-Id": "1",
  Authorization: `Bearer ${token || "TokenAPP011001010"}`,
  "Device-Platform": "Android",
  "Device-OS-Version": "11",
  "Device-Model": "M2102J20SG",
  "Device-Manufacturer": "Xiaomi",
  "Device-Serial-Number": "unknown",
  "Device-Uuid": DEVICE,
  "Device-Vendor-Id": DEVICE,
  "Device-App-Version": "10.78.01",
});

async function request(url, { method = "GET", token, body: payload, timeout = 40_000 } = {}) {
  const res = await fetch(url, {
    method,
    headers: headers(token),
    body: payload === undefined ? undefined : JSON.stringify(payload),
    signal: AbortSignal.timeout(timeout),
  });
  return res;
}

function hexToBytes(hex) {
  const out = Buffer.alloc(Math.floor(hex.length / 2));
  for (let i = 0; i < out.length; i++) {
    const v = parseInt(hex.substr(i * 2, 2), 16);
    out[i] = Number.isFinite(v) ? v : 0;
  }
  return out;
}

function decrypt(text, keyHex) {
  const clean = String(text).replace(/['"]+/g, "");
  const payload = JSON.parse(Buffer.from(clean.slice(0, -64), "base64").toString("utf8"));
  const iter = Number(payload.iterations) > 0 ? Number(payload.iterations) : 100;
  const key = crypto.pbkdf2Sync(keyHex, Buffer.from(payload.salt, "hex"), iter, 32, "sha512");
  const d = crypto.createDecipheriv("aes-256-cbc", key, hexToBytes(payload.iv));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(payload.ciphertext, "base64")), d.final()]).toString("utf8"));
}

async function body(res, keyHex, encrypted) {
  const text = await res.text();
  if (!text) return null;
  if (encrypted || res.headers.get("x-encrypted-content") === "1") return decrypt(text, keyHex);
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const credentials = () => ({
  document_type_id: 1,
  document_number: process.env.PREX_LOGIN_USER,
  password: process.env.PREX_LOGIN_PASSWORD,
});

async function login() {
  const base = process.env.PREX_EMAIL_CODE_URL;
  const before = base ? await fetch(base, { signal: AbortSignal.timeout(20_000) }).then((r) => r.json()).catch(() => null) : null;
  const since = before?.receivedAt ? Date.parse(before.receivedAt) : 0;

  const res = await request(`${API_UY}/login`, { method: "POST", body: credentials() });
  const data = await body(res, AES_UY, false);
  if (res.status >= 200 && res.status < 300 && data?.access_token) return data;

  // 409: el dispositivo necesita el mail. Se lee el buzón por el link y se
  // abre desde acá, que es la misma IP del login.
  if (res.status === 409 && base) {
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const mail = await fetch(base, { signal: AbortSignal.timeout(20_000) }).then((r) => r.json()).catch(() => null);
      if (!mail?.receivedAt || Date.parse(mail.receivedAt) <= since) continue;
      const link = /autorizar_login/.test(mail.link || "") ? mail.link : `https://www.prexcard.com/autorizar_login?token=${mail.code}`;
      await fetch(link, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(30_000) }).catch(() => null);
      const again = await request(`${API_UY}/login`, { method: "POST", body: credentials() });
      const ok = await body(again, AES_UY, false);
      if (again.status >= 200 && again.status < 300 && ok?.access_token) return ok;
    }
  }
  return null;
}

// Devuelve { token } o { skip: motivo }. Sólo hace login cuando no hay refresh
// guardado: un refresh rechazado deja la cuenta al celular (pausa) y borra el
// refresh, así el login llega recién en la primera corrida después de la pausa.
async function token() {
  const saved = fs.existsSync(TOKEN_FILE) ? JSON.parse(fs.readFileSync(TOKEN_FILE, "utf8")) : null;
  if (saved?.refresh) {
    let r;
    try {
      r = await request(`${API_UY}/access-tokens`, { method: "POST", body: { refresh_token: saved.refresh } });
    } catch (e) {
      return { skip: `refresh sin respuesta (${e.message}); sin login esta vez` };
    }
    const d = await body(r, AES_UY, false).catch(() => null);
    if (r.status >= 200 && r.status < 300 && d?.access_token) {
      fs.writeFileSync(TOKEN_FILE, JSON.stringify({ refresh: d.refresh_token ?? saved.refresh }));
      return { token: d.access_token };
    }
    if (r.status >= 500 || r.status === 429) return { skip: `refresh ${r.status}; sin login esta vez` };
    fs.writeFileSync(TOKEN_FILE, JSON.stringify({}));
    const until = pauseFor(GRACE_MIN, `refresh ${r.status}`);
    return { skip: `refresh ${r.status}: sesión revocada (¿login del celular?); sin login hasta ${until}` };
  }
  const d = await login();
  if (d) fs.writeFileSync(TOKEN_FILE, JSON.stringify({ refresh: d.refresh_token }));
  return d?.access_token ? { token: d.access_token } : { skip: "sin sesión (login/autorización falló)" };
}

async function main() {
  const at = new Date().toISOString();
  const log = (m) => fs.appendFileSync(LOG_FILE, `[${at}] ${m}\n`);

  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "pausa") {
    const min = Number(arg) > 0 ? Number(arg) : GRACE_MIN;
    const until = pauseFor(min, "manual");
    console.log(`pausa hasta ${until}`);
    return log(`pausa manual hasta ${until}`);
  }
  if (cmd === "seguir") {
    fs.rmSync(STATE_FILE, { force: true });
    console.log("pausa levantada");
    return log("pausa levantada");
  }

  const state = readState();
  if (state.pausedUntil && Date.parse(state.pausedUntil) > Date.now()) {
    return log(`en pausa hasta ${state.pausedUntil} (${state.reason || "?"})`);
  }

  const session = await token();
  if (!session.token) return log(session.skip);
  const t = session.token;

  const home = await request(`${API_UY}/home`, { token: t });
  const user = await body(home, AES_UY, false);
  if (home.status !== 200 || !user?.account_number) return log(`home ${home.status}`);

  const info = await request(`${API_UY}/international-account-info?movements-info=1`, { token: t });
  const ar = await body(info, AES_UY, false);
  if (info.status !== 200 || !ar?.user_id || !ar?.token) return log(`info ${info.status}`);

  const qs = new URLSearchParams({ country: "uy", product: "prex", receiver_account: user.account_number });
  const quotes = await request(`${API_AR}/v1/users/${ar.user_id}/exchange-quotes?${qs}`, { token: ar.token });
  const q = await body(quotes, AES_AR, true);
  if (quotes.status !== 200 || !q?.quotes) return log(`quotes ${quotes.status}`);

  const pix = await request(`${API_UY}/pix/exchange-rate`, { token: t });
  const p = await body(pix, AES_UY, false);
  if (pix.status !== 200 || !p?.deposit) return log(`pix ${pix.status}`);

  const uy = q.quotes.uy_usd;
  const ars = q.quotes.ar_usd;
  const payload = {
    usd: { buy: Number(uy?.buy), sell: Number(uy?.sell) },
    ars: { buy: Number(uy?.buy) / Number(ars?.sell), sell: Number(uy?.sell) / Number(ars?.buy) },
    brl: { buy: Number(p.withdrawal?.BRL_to_UYU), sell: Number(p.deposit?.BRL_to_UYU) },
  };
  for (const [code, pair] of Object.entries(payload)) {
    if (!(Number.isFinite(pair.buy) && Number.isFinite(pair.sell) && pair.buy > 0 && pair.sell > 0)) {
      return log(`${code} inválido: ${JSON.stringify(pair)}`);
    }
  }

  const push = await fetch(process.env.PUSH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Admin-Token": process.env.API_ADMIN_TOKEN },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30_000),
  });
  const answer = await push.text();
  log(`push ${push.status} ${JSON.stringify(payload)} ${answer}`);
  if (!push.ok) process.exitCode = 1;
}

main().catch((e) => {
  fs.appendFileSync(LOG_FILE, `[${new Date().toISOString()}] ${e.message}\n`);
  process.exitCode = 1;
});
