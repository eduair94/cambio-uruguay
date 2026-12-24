/**
 * Plain-HTTP reader for listaspam.com with an automatic clearance refresh.
 *
 * The clearance is the expensive part (a real browser, once every ~20 minutes),
 * so the normal path is one cheap request carrying the jar from `clearance.ts`.
 * An expired or rejected jar is refreshed and the request retried once; a second
 * rejection means the challenge turned interactive and the caller gets
 * `ListaspamBlockedError` instead of a challenge sheet parsed as if it were data.
 */
import { execFile } from "node:child_process";
import {
  ClearanceJar,
  clearanceFile,
  cookieHeader,
  jarIsFresh,
  loadJar,
  solveClearance,
} from "./clearance";
import { looksLikeChallenge, normalizePhone, parseNumberPage } from "./parse";
import { ListaspamBlockedError, ListaspamReport } from "./types";

const REQUEST_TIMEOUT_MS = 25_000;
const THROTTLE_MS = 1_500;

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

interface FetchOutcome {
  status: number;
  html: string;
  challenged: boolean;
}

/**
 * Cloudflare reads the TLS fingerprint too: measured 2026-12-24, with a valid
 * `cf_clearance` in hand, curl gets the page (200) while Node's `fetch` (undici)
 * and `https` both get the captcha sheet (403) on the very same cookies. So the
 * request goes out through curl, which already has the house's TLS shape.
 */
function curlRequest(url: string, jar: ClearanceJar): Promise<FetchOutcome> {
  const headers = {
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
          status,
          html,
          challenged: status === 403 || looksLikeChallenge(html),
        });
      },
    );
  });
}

async function request(url: string): Promise<FetchOutcome> {
  const jar = await loadJar();
  const fresh = await jarIsFresh(jar);
  if (!jar || !fresh) return { status: 0, html: "", challenged: true };

  try {
    return await curlRequest(url, jar);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    // No curl on the box: the fallback is worse (it is what CF challenges) but it runs.
    const res = await fetch(url, {
      headers: {
        ...HEADERS,
        ...hintsFor(jar.userAgent),
        "User-Agent": jar.userAgent,
        Cookie: cookieHeader(jar),
        Referer: "https://www.listaspam.com/",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const html = await res.text();
    const challenged =
      res.headers.get("cf-mitigated") === "challenge" ||
      looksLikeChallenge(html);
    return { status: res.status, html, challenged };
  }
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
    if (attempt > 0) await solveClearance();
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
