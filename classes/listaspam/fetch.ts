/**
 * Reader for listaspam.com with two transports and an automatic clearance refresh.
 *
 * `browser` (default): one navigation in the Chrome that solved the challenge. It
 * is the only transport that survives a server, because the cookie is tied to the
 * client that earned it (see `browser.ts`), and it is ~3 s per number.
 * `curl`: cheap requests carrying the jar, valid when the client's TLS matches the
 * solver's — true on the machine that solved it. `LISTASPAM_TRANSPORT=curl`, and
 * `LISTASPAM_PROXY` for a hop (the traffic must leave from the jar's address).
 *
 * Either way the jar is refreshed once on a challenge sheet and the caller gets
 * `ListaspamBlockedError` on a second one, never a challenge parsed as data.
 */
import { execFile } from "node:child_process";
import { readPage, solveInBrowser } from "./browser";
import {
  ClearanceJar,
  clearanceFile,
  cookieHeader,
  jarIsFresh,
  loadJar,
} from "./clearance";
import { looksLikeChallenge, normalizePhone, parseNumberPage } from "./parse";
import { ListaspamBlockedError, ListaspamReport } from "./types";

const REQUEST_TIMEOUT_MS = 30_000;
const THROTTLE_MS = 1_500;

type Transport = "browser" | "curl";

export function transport(): Transport {
  return process.env.LISTASPAM_TRANSPORT === "curl" ? "curl" : "browser";
}

const HEADERS: Record<string, string> = {
  "Accept-Language": "es-UY,es;q=0.9,en;q=0.8",
  "Upgrade-Insecure-Requests": "1",
};

/**
 * Client hints have to agree with the User-Agent down to the build number, or
 * Cloudflare reads the request as a spoofed browser and re-challenges it.
 */
function hintsFor(userAgent: string): Record<string, string> {
  const major = userAgent.match(/Chrome\/(\d+)/)?.[1];
  if (!major) return {};
  return {
    "Sec-CH-UA": `"Chromium";v="${major}", "Google Chrome";v="${major}", "Not?A_Brand";v="99"`,
    "Sec-CH-UA-Mobile": "?0",
    "Sec-CH-UA-Platform": '"Windows"',
  };
}

export function reportUrl(raw: string): string {
  return `https://www.listaspam.com/busca.php?Telefono=${normalizePhone(raw)}`;
}

interface Outcome {
  html: string;
  challenged: boolean;
}

/** Plain request carrying the jar; `null` when there is no fresh jar to use. */
async function viaCurl(url: string): Promise<Outcome | null> {
  const jar = await loadJar();
  if (!jar || !(await jarIsFresh(jar))) return null;

  const headers: Record<string, string> = {
    ...HEADERS,
    ...hintsFor(jar.userAgent),
    Cookie: cookieHeader(jar),
    Referer: "https://www.listaspam.com/",
  };
  const args = [
    "-sS",
    "-L",
    "--compressed",
    "-m",
    String(REQUEST_TIMEOUT_MS / 1000),
    "-A",
    jar.userAgent,
    "-w",
    "%{http_code}",
  ];
  if (process.env.LISTASPAM_PROXY) args.push("-x", process.env.LISTASPAM_PROXY);
  for (const [name, value] of Object.entries(headers))
    args.push("-H", `${name}: ${value}`);
  args.push(url);

  return new Promise((resolve, reject) => {
    execFile(
      "curl",
      args,
      { maxBuffer: 8 * 1024 * 1024, timeout: REQUEST_TIMEOUT_MS + 5_000 },
      (error, stdout) => {
        if (error && !stdout) return reject(error);
        const status = Number(stdout.slice(-3));
        const html = stdout.slice(0, -3);
        resolve({
          html,
          challenged: status === 403 || looksLikeChallenge(html),
        });
      },
    );
  });
}

async function request(url: string): Promise<Outcome> {
  if (transport() === "curl") {
    const outcome = await viaCurl(url);
    if (outcome) return outcome;
  }
  const html = await readPage(url);
  return html === null
    ? { html: "", challenged: true }
    : { html, challenged: false };
}

/**
 * Fetch and parse one number. Throws `ListaspamBlockedError` when the challenge
 * cannot be beaten; every other failure surfaces as a normal error.
 */
export async function fetchNumber(raw: string): Promise<ListaspamReport> {
  const phone = normalizePhone(raw);
  if (phone.length < 6) throw new Error(`número demasiado corto: "${raw}"`);
  const url = reportUrl(phone);

  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) await solveInBrowser();
    const { html, challenged } = await request(url);
    if (challenged) continue;
    const parsed = parseNumberPage(html, phone);
    if (parsed) return parsed;
    throw new ListaspamBlockedError(
      `respuesta inesperada de ${url} (${html.length} bytes)`,
    );
  }
  throw new ListaspamBlockedError();
}

/** Sequentially fetch with the site's politeness gap; `onDone` sees each result. */
export async function fetchNumbers(
  numbers: string[],
  onDone: (result: ListaspamReport | Error, phone: string) => void,
  options: { throttleMs?: number } = {},
): Promise<void> {
  const gap = options.throttleMs ?? THROTTLE_MS;
  for (const [index, number] of numbers.entries()) {
    if (index > 0 && gap > 0)
      await new Promise((resolve) => setTimeout(resolve, gap));
    try {
      onDone(await fetchNumber(number), number);
    } catch (error) {
      onDone(error as Error, number);
      if (error instanceof ListaspamBlockedError) return;
    }
  }
}

export { clearanceFile };
export type { ClearanceJar };
