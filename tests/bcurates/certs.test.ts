import { X509Certificate } from "node:crypto";
import tls from "node:tls";

import { afterEach, describe, expect, it, vi } from "vitest";

const soapMock = vi.hoisted(() => ({ createClientAsync: vi.fn() }));
vi.mock("soap", () => soapMock);

import { fetchCotizaciones } from "../../classes/bcu_soap";
import { BCU_CERT_CHAIN, CERTUM_GLOBAL_SERVICES_INTERMEDIATE } from "../../classes/bcurates/certs";

/**
 * The BCU serves its leaf certificate without the intermediate, so we bundle it. It expires, and
 * this test turns that future surprise into a build failure with 60 days of warning.
 */
const WARN_DAYS = 60;

const certs = (pem: string): X509Certificate[] =>
  (pem.match(/-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g) ?? []).map((c) => new X509Certificate(c));

afterEach(() => vi.clearAllMocks());

describe("bundled BCU intermediate certificate", () => {
  const [intermediate, ...rest] = certs(BCU_CERT_CHAIN);

  it("is the one that signs *.bcu.gub.uy since 2026-12-30", () => {
    expect(rest).toHaveLength(0);
    expect(intermediate.subject).toMatch(/CN=Certum OV TLS G2 R39 CA/);
  });

  it("is signed by a root Node already trusts", () => {
    const root = tls.rootCertificates.map((pem) => new X509Certificate(pem)).find((c) => intermediate.checkIssued(c));
    expect(root?.subject).toMatch(/CN=Certum Trusted Root CA/);
    expect(intermediate.verify(root!.publicKey)).toBe(true);
  });

  it("has not expired, and warns well before it does", () => {
    const daysLeft = Math.floor((new Date(intermediate.validTo).getTime() - Date.now()) / 86_400_000);
    expect(daysLeft, `vence en ${daysLeft} días: ver classes/bcurates/certs.ts`).toBeGreaterThan(WARN_DAYS);
  });

  it("keeps the older Certum intermediate that uruguayemprendedor.uy needs", () => {
    const [older] = certs(CERTUM_GLOBAL_SERVICES_INTERMEDIATE);
    expect(older.subject).toMatch(/CN=Certum Global Services CA SHA2/);
  });
});

describe("BCU SOAP client", () => {
  it("reads the service through the agent that carries the intermediate", async () => {
    const ExecuteAsync = vi.fn().mockResolvedValue([{ Salida: { respuestastatus: { status: 1 } } }]);
    soapMock.createClientAsync.mockResolvedValue({ ExecuteAsync });

    await fetchCotizaciones(new Date(), new Date());

    const options = soapMock.createClientAsync.mock.calls[0]![1];
    expect(options.request.defaults.httpsAgent.options.ca).toContain(BCU_CERT_CHAIN);
  });
});
