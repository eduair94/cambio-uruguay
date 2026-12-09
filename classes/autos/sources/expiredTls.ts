// A fetch for a source whose TLS certificate EXPIRED and was not renewed — and nothing else.
//
// Dueño Directo's vehicle host let its Let's Encrypt certificate lapse on 2026-11-20 and kept serving
// it; every run since read nothing. Turning validation off would also accept a certificate for another
// name, a self-signed one or a broken chain, i.e. anyone in the middle. This accepts exactly one
// failure: the chain verifies to a trusted root and the certificate names the host, but its date is
// past — and only for a grace window, because an expired key nobody revokes grows riskier by the week.
//
// The check runs on a socket we open ourselves, BEFORE http writes a byte on it: a verdict taken in a
// 'secureConnect' listener of a normal request would come after Node already flushed the request.
import https from "node:https";
import tls from "node:tls";
import type { Fetched } from "./common";

export const EXPIRED_TLS_GRACE_DAYS = 120;
const MAX_BODY_BYTES = 8 * 1024 * 1024;
const HOST_GAP_MS = 1_200;
const DAY_MS = 86_400_000;

export interface TlsFacts {
  authorized: boolean;
  authorizationError: string | null;
  host: string;
  /** Leaf certificate as `getPeerCertificate()` returns it (only `valid_to` and the names are read). */
  cert: tls.PeerCertificate;
  now: Date;
  graceDays?: number;
}

/** null = acceptable; otherwise why not (a reason with no host name: run notes are published). */
export function expiredTlsVerdict(facts: TlsFacts): string | null {
  if (facts.authorized) return null;
  if (facts.authorizationError !== "CERT_HAS_EXPIRED") return `certificado inválido ${facts.authorizationError ?? "sin código"}`;
  if (tls.checkServerIdentity(facts.host, facts.cert)) return "certificado de otro nombre";
  const validTo = Date.parse(facts.cert.valid_to);
  if (!Number.isFinite(validTo)) return "certificado sin fecha de vencimiento";
  const graceDays = facts.graceDays ?? EXPIRED_TLS_GRACE_DAYS;
  if (facts.now.getTime() - validTo > graceDays * DAY_MS) return `certificado vencido hace más de ${graceDays} días`;
  return null;
}

/** Leaf expiry of the host's certificate, as the verified socket saw it, for the run note. */
export interface ExpiredFetched extends Fetched<string> {
  certExpiredAt: string | null;
}

const lastHit = new Map<string, number>();

export async function fetchTextAllowingExpiredTls(
  url: string,
  options: { timeoutMs?: number; headers?: Record<string, string>; graceDays?: number } = {},
): Promise<ExpiredFetched> {
  const target = new URL(url);
  const host = target.hostname;
  const gap = Date.now() - (lastHit.get(host) ?? 0);
  if (gap < HOST_GAP_MS) await new Promise(resolve => setTimeout(resolve, HOST_GAP_MS - gap));
  lastHit.set(host, Date.now());
  const timeoutMs = options.timeoutMs ?? 30_000;
  let certExpiredAt: string | null = null;

  return new Promise<ExpiredFetched>(resolve => {
    let settled = false;
    const done = (body: string | null, failure: string | null): void => {
      if (settled) return;
      settled = true;
      resolve({ body, failure, certExpiredAt });
    };
    const request = https.request(
      {
        protocol: "https:",
        hostname: host,
        port: target.port || 443,
        path: `${target.pathname}${target.search}`,
        method: "GET",
        headers: { accept: "text/html,*/*;q=0.8", "accept-language": "es-UY,es;q=0.9", ...(options.headers ?? {}) },
        // No `agent`: Node only calls a request's own createConnection when none is set (false included).
        timeout: timeoutMs,
        createConnection: (_opts: unknown, oncreate: (error: Error | null, socket?: tls.TLSSocket) => void) => {
          const socket = tls.connect({ host, port: Number(target.port || 443), servername: host, rejectUnauthorized: false });
          socket.once("error", error => oncreate(error));
          socket.once("secureConnect", () => {
            const cert = socket.getPeerCertificate();
            const verdict = expiredTlsVerdict({
              authorized: socket.authorized,
              authorizationError: socket.authorizationError ? String(socket.authorizationError) : null,
              host, cert, now: new Date(), graceDays: options.graceDays,
            });
            if (verdict) {
              socket.destroy();
              const error = Object.assign(new Error(verdict), { verdict });
              oncreate(error);
              return;
            }
            if (!socket.authorized && cert?.valid_to) certExpiredAt = new Date(Date.parse(cert.valid_to)).toISOString();
            oncreate(null, socket);
          });
          return undefined;
        },
      } as https.RequestOptions,
      response => {
        const status = response.statusCode ?? 0;
        if (status < 200 || status >= 300) {
          response.resume();
          done(null, `HTTP ${status}`);
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BODY_BYTES) {
            request.destroy();
            done(null, "cuerpo demasiado grande");
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => done(Buffer.concat(chunks).toString("utf8"), null));
        response.on("error", () => done(null, "cuerpo ilegible"));
      },
    );
    request.on("timeout", () => {
      request.destroy();
      done(null, `tiempo agotado (${timeoutMs} ms)`);
    });
    request.on("error", (error: Error & { verdict?: string; code?: string }) => {
      done(null, error.verdict ?? (error.code ? `error de red ${error.code}` : "error de red"));
    });
    request.end();
  });
}
