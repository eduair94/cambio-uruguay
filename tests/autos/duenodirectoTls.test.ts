// El job lee por internet, así que el certificado es lo único que dice que la página es del sitio. Acá
// contesta un servidor TLS de verdad que nadie autorizó: su certificado nombra al host, lo firma él
// mismo y ya venció. Ninguna de esas páginas puede entrar al directorio.
import { generateKeyPairSync, sign, type KeyObject } from "node:crypto";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import tls from "node:tls";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCarDictionary } from "../../classes/autos/catalog/dictionary";
import { DUENODIRECTO_BASE, harvestDuenoDirecto } from "../../classes/autos/sources/duenodirecto";

const HOST = new URL(DUENODIRECTO_BASE).hostname;
const DAY_MS = 86_400_000;

const der = (tag: number, ...parts: Buffer[]): Buffer => {
  const body = Buffer.concat(parts);
  const length = body.length < 128
    ? Buffer.from([body.length])
    : Buffer.from([0x82, body.length >> 8, body.length & 0xff]);
  return Buffer.concat([Buffer.from([tag]), length, body]);
};
const oid = (hex: string): Buffer => der(0x06, Buffer.from(hex, "hex"));
const time = (at: number): Buffer =>
  der(0x18, Buffer.from(new Date(at).toISOString().replace(/[-:T]/g, "").replace(/\.\d+Z$/, "Z")));

/** An X.509 v3 certificate for `host`, signed by its own key, with the given validity. */
function selfSigned(host: string, keys: { publicKey: KeyObject; privateKey: KeyObject }, from: number, to: number): string {
  const ecdsaSha256 = der(0x30, oid("2a8648ce3d040302"));
  const name = der(0x30, der(0x31, der(0x30, oid("550403"), der(0x0c, Buffer.from("prueba")))));
  const altName = der(0x30, oid("551d11"), der(0x04, der(0x30, der(0x82, Buffer.from(host)))));
  const body = der(
    0x30,
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, Buffer.from([1])),
    ecdsaSha256,
    name,
    der(0x30, time(from), time(to)),
    name,
    keys.publicKey.export({ type: "spki", format: "der" }),
    der(0xa3, der(0x30, altName)),
  );
  const signature = der(0x03, Buffer.from([0]), sign("sha256", body, keys.privateKey));
  const base64 = der(0x30, body, ecdsaSha256, signature).toString("base64").match(/.{1,64}/g)!.join("\n");
  return `-----BEGIN CERTIFICATE-----\n${base64}\n-----END CERTIFICATE-----\n`;
}

const fixture = (name: string) => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
const context = {
  observedAt: "2026-09-17T12:00:00.000Z",
  maxYear: 2027,
  dictionary: buildCarDictionary([{ source: "mercadolibre", brandId: "59993", brand: "Peugeot", modelId: "60051", model: "308" }], []),
};

/** Sends every TLS connection of the process to a local server with this certificate. */
async function impersonate(validFrom: number, validTo: number) {
  const keys = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const requests: string[] = [];
  const server = tls.createServer(
    { key: keys.privateKey.export({ type: "pkcs8", format: "pem" }), cert: selfSigned(HOST, keys, validFrom, validTo) },
    socket => {
      socket.on("error", () => undefined);
      socket.once("data", data => {
        const target = String(data).split(" ")[1]!;
        requests.push(target);
        const html = fixture(target.includes("?page=") ? "duenodirecto-list.html" : "duenodirecto-pdp.html");
        socket.end(`HTTP/1.1 200 OK\r\ncontent-type: text/html\r\ncontent-length: ${Buffer.byteLength(html)}\r\nconnection: close\r\n\r\n${html}`);
      });
    },
  );
  server.on("tlsClientError", () => undefined);
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const connect = tls.connect as (options: tls.ConnectionOptions, ...rest: unknown[]) => tls.TLSSocket;
  const spy = vi.spyOn(tls, "connect").mockImplementation(((options: tls.ConnectionOptions, ...rest: unknown[]) =>
    connect.call(tls, { ...options, host: "127.0.0.1", port }, ...rest)) as never);
  return { requests, spy, close: () => new Promise(resolve => server.close(resolve)) };
}

afterEach(() => vi.restoreAllMocks());

describe("Dueño Directo detrás de un certificado que no verifica", () => {
  it.each([
    ["autofirmado y vencido hace 11 días", -90, -11],
    ["autofirmado y vigente", -1, 90],
  ])("no lee nada de un servidor %s", async (_name, from, to) => {
    const fake = await impersonate(Date.now() + from * DAY_MS, Date.now() + to * DAY_MS);
    try {
      const result = await harvestDuenoDirecto(context, { maxPages: 1 });
      expect(fake.spy).toHaveBeenCalled();
      expect(fake.requests).toEqual([]);
      expect(result).toMatchObject({ ok: false, listings: [] });
      expect(result.note).toMatch(/^listado sin respuesta: error de red /);
    } finally {
      await fake.close();
    }
  }, 30_000);
});
